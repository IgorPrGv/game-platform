import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  CreateQueueCommand,
  DeleteQueueCommand,
  SendMessageCommand,
  SQSClient,
} from '@aws-sdk/client-sqs';

const integration = process.env.TEST_MEDIA_COMPOSE === 'true';

test(
  'media upload, Lambda result, owner-only lookup and avatar selection',
  { skip: !integration },
  async () => {
    const db = new URL(process.env.MONGO_URL);
    assert.match(db.hostname, /^(?:127\.0\.0\.1|localhost|\[::1\])$/);
    db.pathname = `/t16_${randomUUID().replaceAll('-', '')}`;
    const s3Endpoint = 'http://127.0.0.1:8333';
    const sqsEndpoint = 'http://127.0.0.1:9324';
    const bucket = 'app-data';
    const credentials = { accessKeyId: 'local', secretAccessKey: 'local' };
    const aws = { credentials, region: 'us-east-1' };
    const s3 = new S3Client({ ...aws, endpoint: s3Endpoint, forcePathStyle: true });
    const sqs = new SQSClient({ ...aws, endpoint: sqsEndpoint });
    const { QueueUrl } = await sqs.send(
      new CreateQueueCommand({ QueueName: `media-t16-${randomUUID()}` }),
    );
    const queueUrl = new URL(new URL(QueueUrl).pathname, sqsEndpoint).href;
    const cleanup = new Set();
    let app;
    let connection;
    try {
      Object.assign(process.env, {
        NODE_ENV: 'test',
        JWT_SECRET: 't16-test-signing-key-not-for-production',
        ORIGIN_SECRET: 't16-test-origin',
        MONGO_URL: db.href,
        AWS_REGION: aws.region,
        AWS_ACCESS_KEY_ID: 'local',
        AWS_SECRET_ACCESS_KEY: 'local',
        S3_BUCKET: bucket,
        S3_ENDPOINT: s3Endpoint,
        S3_FORCE_PATH_STYLE: 'true',
        SQS_ENDPOINT: sqsEndpoint,
        SQS_QUEUE_URL: queueUrl,
        MEDIA_WORKER_ENABLED: 'true',
      });
      delete process.env.AWS_SESSION_TOKEN;
      delete process.env.AWS_PROFILE;
      const { createApp } = await import('../dist/create-app.js');
      const { MongoConnection } = await import('../dist/shared/mongo/mongo.module.js');
      const { MediaService } = await import('../dist/modules/media/application/media.service.js');
      const { handler } = await import('../../functions/media-processing/dist/index.cjs');
      app = await createApp({ logging: false });
      await app.listen(0, '127.0.0.1');
      const base = `${await app.getUrl()}/api/v1`;
      async function request(path, { method = 'GET', body, cookie, status = 200 } = {}) {
        const res = await fetch(base + path, {
          method,
          headers: {
            'X-Origin-Secret': 't16-test-origin',
            'Content-Type': 'application/json',
            ...(cookie && { Cookie: cookie }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = await res.json();
        assert.equal(res.status, status, JSON.stringify(data));
        return { data, cookie: res.headers.get('set-cookie')?.split(';')[0] };
      }
      async function register(username) {
        return request('/auth/register', {
          method: 'POST',
          status: 201,
          body: { username, email: `${username}@example.com`, password: 'testing-media' },
        });
      }
      const { cookie } = await register('owner');
      connection = await app.get(MongoConnection).getConnection();
      const stranger = await register('stranger');
      const png = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAO0lEQVRIiWMQMgmjKWIYtcBkNIjCRlOR0GhGCxstKoRGS1OT0QpHaLTKNBltVYSNNrxMRpuOYYO6dQ0A2bpwH5PW1UQAAAAASUVORK5CYII=',
        'base64',
      );
      const body = { purpose: 'avatar', contentType: 'image/png', sizeBytes: png.length };
      await request('/media/uploads', { method: 'POST', body, status: 401 });
      await request('/media/uploads', {
        method: 'POST',
        cookie,
        body: { ...body, purpose: 'game-cover', gameId: 'x' },
        status: 403,
      });
      const { data: ticket } = await request('/media/uploads', {
        method: 'POST',
        cookie,
        status: 201,
        body,
      });
      const key = `quarantine/avatar/${ticket.mediaId}`;
      const prefix = `media/avatar/${ticket.mediaId}`;
      for (const object of [
        key,
        `${prefix}.png`,
        `${prefix}_thumb.jpg`,
        `quarantine/results/avatar/${ticket.mediaId}.json`,
      ])
        cleanup.add(object);
      const conditions = JSON.parse(
        Buffer.from(ticket.upload.fields.Policy ?? ticket.upload.fields.policy, 'base64'),
      ).conditions;
      assert.ok(
        conditions.some(
          (condition) =>
            Array.isArray(condition) &&
            condition[0] === 'content-length-range' &&
            condition[2] === 5_242_880,
        ),
      );
      assert.equal(ticket.upload.fields.key, key);
      assert.equal((await request(`/media/${ticket.mediaId}`, { cookie })).data.status, 'pending');
      await request(`/media/${ticket.mediaId}`, { cookie: stranger.cookie, status: 404 });
      await request('/me', {
        method: 'PATCH',
        cookie,
        body: { avatarMediaId: ticket.mediaId },
        status: 409,
      });

      const form = new FormData();
      for (const [name, value] of Object.entries(ticket.upload.fields)) form.append(name, value);
      form.append('file', new Blob([png], { type: 'image/png' }), 'avatar.png');
      const uploaded = await fetch(ticket.upload.url, { method: 'POST', body: form });
      assert.ok(uploaded.ok, await uploaded.text());
      const event = {
        Records: [
          { eventName: 'ObjectCreated:Post', s3: { bucket: { name: bucket }, object: { key } } },
        ],
      };
      assert.equal((await handler(event)).ready, 1);
      let media;
      for (let attempt = 0; attempt < 40; attempt++) {
        media = (await request(`/media/${ticket.mediaId}`, { cookie })).data;
        if (media.status === 'ready') break;
        await delay(100);
      }
      assert.equal(media.status, 'ready');
      assert.ok((await fetch(media.url)).ok);
      assert.ok((await fetch(media.thumbUrl)).ok);
      const { data: profile } = await request('/me', {
        method: 'PATCH',
        cookie,
        body: { avatarMediaId: ticket.mediaId },
      });
      assert.ok(profile.avatarUrl);
      assert.ok((await request('/auth/me', { cookie })).data.avatarUrl);
      assert.equal(
        (await request('/me', { method: 'PATCH', cookie, body: { avatarMediaId: null } })).data
          .avatarUrl,
        undefined,
      );

      connection = await app.get(MongoConnection).getConnection();
      const collection = connection.db.collection('media');
      const record = await collection.findOne({ key: `${prefix}.png` });
      await sqs.send(
        new SendMessageCommand({
          QueueUrl: queueUrl,
          MessageBody: JSON.stringify({
            schemaVersion: 1,
            mediaId: ticket.mediaId,
            purpose: 'avatar',
            outcome: 'rejected',
            reason: 'flagged',
            processedAt: new Date().toISOString(),
          }),
        }),
      );
      const stale = await request('/media/uploads', { method: 'POST', cookie, status: 201, body });
      await collection.updateOne(
        { ownerId: record.ownerId, status: 'pending' },
        { $set: { createdAt: new Date(Date.now() - 16 * 60_000) } },
      );
      await app.get(MediaService).expirePending();
      const expired = await request(`/media/${stale.data.mediaId}`, { cookie });
      assert.deepEqual([expired.data.status, expired.data.reason], ['rejected', 'unavailable']);
      assert.equal((await request(`/media/${ticket.mediaId}`, { cookie })).data.status, 'ready');
    } finally {
      if (connection) await connection.dropDatabase();
      if (app) await app.close();
      await sqs.send(new DeleteQueueCommand({ QueueUrl: queueUrl }));
      for (const Key of cleanup) await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key }));
      sqs.destroy();
      s3.destroy();
    }
  },
);
