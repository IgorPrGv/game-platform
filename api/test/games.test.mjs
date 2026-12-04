import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';

test(
  'T18a publishes games after cover and build approval and gates downloads',
  {
    skip: process.env.TEST_GAMES_COMPOSE !== 'true',
  },
  async () => {
    const mongoUrl = new URL(process.env.MONGO_URL);
    assert.match(mongoUrl.hostname, /^(?:127\.0\.0\.1|localhost|\[::1\])$/);
    mongoUrl.pathname = `/t18_${randomUUID().replaceAll('-', '')}`;
    const endpoint = 'http://127.0.0.1:8333';
    const bucket = 'app-data';
    const credentials = { accessKeyId: 'local', secretAccessKey: 'local' };
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGO_URL: mongoUrl.href,
      JWT_SECRET: 't18-test-signing-key-not-for-production',
      ORIGIN_SECRET: 't18-test-origin',
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: 'local',
      AWS_SECRET_ACCESS_KEY: 'local',
      S3_BUCKET: bucket,
      S3_ENDPOINT: endpoint,
      S3_FORCE_PATH_STYLE: 'true',
      MEDIA_WORKER_ENABLED: 'false',
    });
    delete process.env.AWS_SESSION_TOKEN;
    delete process.env.AWS_PROFILE;
    const { createApp } = await import('../dist/create-app.js');
    const { MongoConnection } = await import('../dist/shared/mongo/mongo.module.js');
    const { OffersService } = await import('../dist/modules/offers/application/offers.service.js');
    const { DomainError } = await import('../dist/shared/errors/domain-error.js');
    const { MediaService } = await import('../dist/modules/media/application/media.service.js');
    const app = await createApp({ logging: false });
    const s3 = new S3Client({ region: 'us-east-1', endpoint, credentials, forcePathStyle: true });
    let connection;
    let uploadedKey;
    try {
      await app.listen(0, '127.0.0.1');
      connection = await app.get(MongoConnection).getConnection();
      const base = `${await app.getUrl()}/api/v1`;
      async function request(path, { method = 'GET', cookie, body, status = 200 } = {}) {
        const response = await fetch(base + path, {
          method,
          headers: {
            'X-Origin-Secret': 't18-test-origin',
            'Content-Type': 'application/json',
            ...(cookie && { Cookie: cookie }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const json = response.status === 204 ? {} : await response.json();
        assert.equal(response.status, status, JSON.stringify(json));
        return { ...json, cookie: response.headers.get('set-cookie')?.split(';')[0] };
      }
      async function register(username, asDev) {
        return request('/auth/register', {
          method: 'POST',
          status: 201,
          body: { username, email: `${username}@example.com`, password: 'testing-game', asDev },
        });
      }
      const dev = await register('game_dev', true);
      const player = await register('game_player', false);
      const stranger = await register('other_dev', true);
      const input = { title: 'Star [Quest]', genre: 'action', description: 'Test game' };
      await request('/games', { method: 'POST', body: input, cookie: player.cookie, status: 403 });
      const game = await request('/games', {
        method: 'POST',
        body: input,
        cookie: dev.cookie,
        status: 201,
      });
      const route = `/games/${game.id}`;
      assert.equal(game.status, 'pending');
      await request(route, { status: 404 });
      assert.equal((await request(route, { cookie: dev.cookie })).status, 'pending');
      assert.equal((await request('/me/games', { cookie: dev.cookie })).total, 1);

      const build = Buffer.from('t18-build-fixture');
      const versionBody = { label: 'v1', filename: 'my game.zip', sizeBytes: build.length };
      await request(`${route}/versions`, {
        method: 'POST',
        body: versionBody,
        cookie: stranger.cookie,
        status: 403,
      });
      const version = await request(`${route}/versions`, {
        method: 'POST',
        body: versionBody,
        cookie: dev.cookie,
        status: 201,
      });
      const complete = `${route}/versions/${version.versionId}/complete`;
      await request(complete, { method: 'POST', cookie: dev.cookie, status: 409 });

      const form = new FormData();
      for (const [name, value] of Object.entries(version.upload.fields)) form.append(name, value);
      form.append(
        'file',
        new Blob([build], { type: 'application/octet-stream' }),
        versionBody.filename,
      );
      uploadedKey = version.upload.fields.key;
      const response = await fetch(version.upload.url, { method: 'POST', body: form });
      assert.ok(response.ok, await response.text());
      assert.equal(
        (await request(complete, { method: 'POST', cookie: dev.cookie })).status,
        'ready',
      );
      assert.equal(
        (await request(complete, { method: 'POST', cookie: dev.cookie })).status,
        'ready',
      );
      assert.equal((await request('/games')).total, 0);

      async function uploadTicket(purpose) {
        return request('/media/uploads', {
          method: 'POST',
          cookie: dev.cookie,
          status: 201,
          body: { purpose, gameId: game.id, contentType: 'image/png', sizeBytes: 32 },
        });
      }
      async function ready(ticket, purpose) {
        const prefix = `media/${purpose}/${ticket.mediaId}`;
        await app.get(MediaService).applyMessage(
          JSON.stringify({
            schemaVersion: 1,
            mediaId: ticket.mediaId,
            purpose,
            outcome: 'ready',
            reason: null,
            key: `${prefix}.png`,
            thumbKey: `${prefix}_thumb.jpg`,
            width: 32,
            height: 32,
            processedAt: new Date().toISOString(),
          }),
        );
      }
      const cover = await uploadTicket('game-cover');
      await ready(cover, 'game-cover');
      const catalog = await request('/games?q=%5BQuest&genre=action');
      assert.equal(catalog.total, 1);
      assert.equal(catalog.items[0].id, game.id);
      const detail = await request(route);
      assert.equal(detail.status, undefined);
      assert.equal(detail.currentVersion.id, version.versionId);
      const image = await uploadTicket('game-image');
      await request(route, { status: 404 });
      await ready(image, 'game-image');
      assert.equal((await request(route)).imageUrls.length, 1);

      const download = `${route}/download`;
      assert.equal(
        (await request(download, { method: 'POST', cookie: player.cookie, status: 403 })).code,
        'not_in_library',
      );
      const gameEntry = `/library/items/game:${game.id}`;
      const put = (path, status, expected = 200) =>
        request(path, { method: 'PUT', cookie: player.cookie, body: { status }, status: expected });
      const pair = await Promise.all([put(gameEntry, 'owned'), put(gameEntry, 'owned')]);
      assert.equal(pair[0].addedAt, pair[1].addedAt);
      assert.equal((await request('/library?kind=game', { cookie: player.cookie })).total, 1);
      assert.equal((await request('/library', { cookie: stranger.cookie })).total, 0);
      assert.equal((await put(gameEntry, 'playing')).status, 'playing');
      await request('/library', { status: 401 });

      let offerAvailable = true;
      app.get(OffersService).get = async () => {
        if (!offerAvailable) throw new DomainError('NotFound');
        return { title: 'Example sale', thumbUrl: 'https://example.com/thumb.jpg' };
      };
      const offerEntry = '/library/items/offer:123';
      assert.equal((await put(offerEntry, 'wishlist')).title, 'Example sale');
      offerAvailable = false;
      assert.equal((await put(offerEntry, 'owned')).unavailable, false);
      assert.equal(
        (await request('/library?kind=offer&status=owned', { cookie: player.cookie })).total,
        1,
      );
      await put('/library/items/offer:456', 'owned', 404);

      const ticket = await request(download, { method: 'POST', cookie: player.cookie });
      const file = await fetch(ticket.url);
      assert.ok(file.ok);
      assert.match(file.headers.get('content-disposition'), /^attachment/i);
      assert.deepEqual(Buffer.from(await file.arrayBuffer()), build);
      assert.equal((await request(route)).downloadCount, 1);

      const rejected = await uploadTicket('game-image');
      await app.get(MediaService).applyMessage(
        JSON.stringify({
          schemaVersion: 1,
          mediaId: rejected.mediaId,
          purpose: 'game-image',
          outcome: 'rejected',
          reason: 'invalid_image',
          processedAt: new Date().toISOString(),
        }),
      );
      assert.equal((await request(route, { cookie: dev.cookie })).rejectReason, 'invalid_image');
      await request(route, { status: 404 });
      await connection.db.collection('games').deleteOne({ title: input.title });
      const library = await request('/library?kind=game', { cookie: player.cookie });
      assert.equal(library.items[0].title, input.title);
      assert.equal(library.items[0].unavailable, true);
      for (let attempt = 0; attempt < 2; attempt++) {
        await request(gameEntry, { method: 'DELETE', cookie: player.cookie, status: 204 });
      }
      assert.equal((await request('/library?kind=game', { cookie: player.cookie })).total, 0);
    } finally {
      try {
        if (connection) await connection.dropDatabase();
        if (uploadedKey)
          await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: uploadedKey }));
      } finally {
        s3.destroy();
        await app.close();
      }
    }
  },
);
