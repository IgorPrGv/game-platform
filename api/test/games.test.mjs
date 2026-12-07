import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { mongo } from 'mongoose';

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
      const existing = await register('other_dev', false);
      await request('/auth/dev', { method: 'POST', status: 401 });
      await request('/me/games', { cookie: existing.cookie, status: 403 });
      const stranger = await request('/auth/dev', { method: 'POST', cookie: existing.cookie });
      assert.deepEqual(stranger.roles, ['player', 'dev']);
      assert.ok(stranger.cookie);
      assert.equal((await request('/me/games', { cookie: stranger.cookie })).total, 0);
      const repeated = await request('/auth/dev', { method: 'POST', cookie: stranger.cookie });
      assert.deepEqual(repeated.roles, ['player', 'dev']);
      assert.deepEqual((await request('/auth/me', { cookie: repeated.cookie })).roles, [
        'player',
        'dev',
      ]);

      await request('/users/does_not_exist', { status: 404 });
      await request('/me', {
        method: 'PATCH',
        cookie: player.cookie,
        body: { displayName: 'Game Player', bio: 'Jogador local' },
      });
      const { cookie: _cookie, ...profile } = await request('/users/game_player');
      assert.deepEqual(profile, {
        username: 'game_player',
        displayName: 'Game Player',
        bio: 'Jogador local',
      });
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
      assert.deepEqual((await request('/users/game_dev')).games, []);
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
      const devProfile = await request('/users/game_dev');
      assert.deepEqual(
        devProfile.games.map(({ id }) => id),
        [game.id],
      );
      assert.equal(devProfile.email, undefined);
      assert.equal(devProfile.roles, undefined);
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

      const owned = await request(route, { cookie: dev.cookie });
      assert.equal(owned.coverMedia.id, cover.mediaId);
      assert.equal(owned.coverMedia.status, 'ready');
      assert.deepEqual(
        owned.imageMedia.map(({ id, status, reason }) => ({ id, status, reason })),
        [
          { id: image.mediaId, status: 'ready', reason: undefined },
          { id: rejected.mediaId, status: 'rejected', reason: 'invalid_image' },
        ],
      );
      assert.equal(detail.imageMedia, undefined);

      const edit = { title: 'Star Quest II', genre: 'rpg' };
      await request(route, { method: 'PATCH', body: edit, cookie: stranger.cookie, status: 403 });
      await request(route, {
        method: 'PATCH',
        body: { title: 'ab' },
        cookie: dev.cookie,
        status: 400,
      });
      const edited = await request(route, { method: 'PATCH', body: edit, cookie: dev.cookie });
      assert.equal(edited.title, 'Star Quest II');
      assert.equal(edited.genre, 'rpg');
      assert.equal(edited.description, input.description);

      await request(`${route}/versions`, { cookie: stranger.cookie, status: 403 });
      const second = await request(`${route}/versions`, {
        method: 'POST',
        body: { label: 'v2', filename: 'next.zip', sizeBytes: 10 },
        cookie: dev.cookie,
        status: 201,
      });
      // `request` espalha o JSON num objeto; a lista volta com as posições como chaves.
      const { cookie: _, ...rows } = await request(`${route}/versions`, { cookie: dev.cookie });
      const history = Object.values(rows);
      assert.deepEqual(
        history.map(({ id, status }) => ({ id, status })),
        [
          { id: second.versionId, status: 'pending' },
          { id: version.versionId, status: 'ready' },
        ],
      );

      const imageRoute = (mediaId) => `${route}/images/${mediaId}`;
      async function remove(path, cookie, status = 204) {
        const response = await fetch(base + path, {
          method: 'DELETE',
          headers: { 'X-Origin-Secret': 't18-test-origin', ...(cookie && { Cookie: cookie }) },
        });
        assert.equal(response.status, status, await response.text());
        return response;
      }
      await remove(imageRoute(rejected.mediaId), stranger.cookie, 403);
      await remove(imageRoute(cover.mediaId), dev.cookie, 404);
      await remove(imageRoute(rejected.mediaId), dev.cookie);
      await remove(imageRoute(rejected.mediaId), dev.cookie, 404);
      const fixed = await request(route, { cookie: dev.cookie });
      assert.equal(fixed.status, 'published');
      assert.equal(fixed.imageMedia.length, 1);
      assert.equal(
        await connection.db
          .collection('media')
          .countDocuments({ _id: new mongo.ObjectId(rejected.mediaId) }),
        0,
      );

      await remove(route, stranger.cookie, 403);
      await remove(route, dev.cookie);
      uploadedKey = undefined;
      await request(route, { cookie: dev.cookie, status: 404 });
      assert.equal((await request('/games')).total, 0);
      assert.equal(
        (await request(download, { method: 'POST', cookie: player.cookie, status: 404 })).code,
        'game_not_available',
      );
      const entry = await connection.db
        .collection('library')
        .findOne({ itemKey: `game:${game.id}` });
      assert.equal(entry.unavailable, true);
      const library = await request('/library?kind=game', { cookie: player.cookie });
      assert.equal(library.items[0].title, input.title);
      assert.equal(library.items[0].unavailable, true);
      for (let attempt = 0; attempt < 2; attempt++) {
        await remove(gameEntry, player.cookie);
      }
      assert.equal((await request('/library?kind=game', { cookie: player.cookie })).total, 0);
      assert.equal(
        await connection.db
          .collection('media')
          .countDocuments({ refId: new mongo.ObjectId(game.id) }),
        0,
      );
      await assert.rejects(
        s3.send(new HeadObjectCommand({ Bucket: bucket, Key: version.upload.fields.key })),
      );

      const { GameFiles } = await import('../dist/modules/games/infrastructure/game-files.js');
      const disposable = await request('/games', {
        method: 'POST',
        body: { ...input, title: 'Account deletion fixture' },
        cookie: dev.cookie,
        status: 201,
      });
      const disposableVersion = await request(`/games/${disposable.id}/versions`, {
        method: 'POST',
        body: versionBody,
        cookie: dev.cookie,
        status: 201,
      });
      uploadedKey = disposableVersion.upload.fields.key;
      await s3.send(new PutObjectCommand({ Bucket: bucket, Key: uploadedKey, Body: build }));
      const devId = new mongo.ObjectId(dev.id);
      const playerId = new mongo.ObjectId(player.id);
      const parentId = new mongo.ObjectId();
      const itemKey = 'offer:200';
      const { db } = connection;
      await db.collection('comments').insertMany([
        { _id: parentId, itemKey, authorId: devId, text: 'Private text', deleted: false },
        { parentId, itemKey, authorId: playerId, text: 'Other player reply', deleted: false },
      ]);
      await db.collection('reactions').insertOne({ userId: devId, itemKey, value: 'like' });
      await db.collection('comment_likes').insertOne({ userId: devId, commentId: parentId });

      const files = app.get(GameFiles);
      const purge = files.purge.bind(files);
      files.purge = async () => {
        throw new Error('Temporary storage failure');
      };
      await remove('/me', undefined, 401);
      await remove('/me', dev.cookie, 500);
      await request('/auth/me', { cookie: dev.cookie, status: 401 });
      await request('/users/game_dev', { status: 404 });
      assert.equal(await db.collection('games').countDocuments({ devId }), 1);
      files.purge = purge;

      const deletion = await remove('/me', dev.cookie);
      assert.match(
        deletion.headers.get('set-cookie'),
        /^session=; Path=\/api; Expires=Thu, 01 Jan 1970/,
      );
      await remove('/me', dev.cookie);
      await request('/auth/me', { cookie: dev.cookie, status: 401 });
      await request('/library', { cookie: dev.cookie, status: 401 });
      assert.equal(await db.collection('users').countDocuments({ _id: devId }), 0);
      assert.equal(await db.collection('games').countDocuments({ devId }), 0);
      assert.equal(await db.collection('reactions').countDocuments({ userId: devId }), 0);
      assert.equal(await db.collection('comment_likes').countDocuments({ userId: devId }), 0);
      const tombstone = await db.collection('comments').findOne({ _id: parentId });
      assert.deepEqual(
        [tombstone.authorId, tombstone.deleted, tombstone.text],
        [undefined, true, ''],
      );
      assert.equal(
        (await db.collection('comments').findOne({ parentId, authorId: playerId })).text,
        'Other player reply',
      );
      await assert.rejects(s3.send(new HeadObjectCommand({ Bucket: bucket, Key: uploadedKey })));
      uploadedKey = undefined;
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
