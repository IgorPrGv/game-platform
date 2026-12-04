import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { mongo } from 'mongoose';

test(
  'reactions are unique per account and summaries respect item visibility',
  {
    skip: process.env.TEST_REACTIONS_COMPOSE !== 'true',
  },
  async () => {
    const url = new URL(process.env.MONGO_URL);
    assert.match(url.hostname, /^(?:127\.0\.0\.1|localhost|\[::1\])$/);
    url.pathname = `/t20_${randomUUID().replaceAll('-', '')}`;
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGO_URL: url.href,
      JWT_SECRET: 't20-test-signing-key-not-for-production',
      ORIGIN_SECRET: 't20-test-origin',
      MEDIA_WORKER_ENABLED: 'false',
    });
    const { createApp } = await import('../dist/create-app.js');
    const { MongoConnection } = await import('../dist/shared/mongo/mongo.module.js');
    const { OffersService } = await import('../dist/modules/offers/application/offers.service.js');
    const { DomainError } = await import('../dist/shared/errors/domain-error.js');
    const app = await createApp({ logging: false });
    let connection;
    try {
      await app.listen(0, '127.0.0.1');
      connection = await app.get(MongoConnection).getConnection();
      const db = connection.db;
      const base = `${await app.getUrl()}/api/v1`;
      async function request(path, { method = 'GET', body, cookie, status = 200 } = {}) {
        const res = await fetch(base + path, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'X-Origin-Secret': 't20-test-origin',
            ...(cookie && { Cookie: cookie }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const result = await res.json();
        assert.equal(res.status, status, JSON.stringify(result));
        return { result, cookie: res.headers.get('set-cookie')?.split(';')[0] };
      }
      function register(username) {
        return request('/auth/register', {
          method: 'POST',
          status: 201,
          body: { username, email: `${username}@example.com`, password: 'reaction-pass-123' },
        });
      }
      const alice = await register('alice');
      const bob = await register('bobby');
      const id = new mongo.ObjectId();
      const gameKey = `game:${id}`;
      await db.collection('games').insertOne({ _id: id, status: 'published' });
      await db
        .collection('comments')
        .insertMany([{ itemKey: gameKey }, { itemKey: gameKey, deleted: true }]);
      const item = `/items/${gameKey}`;
      const put = (cookie, value, status = 200) =>
        request(`${item}/reaction`, { method: 'PUT', cookie, body: { value }, status });

      assert.deepEqual((await request(`${item}/summary`)).result, {
        itemKey: gameKey,
        likes: 0,
        dislikes: 0,
        commentCount: 1,
      });
      await put(undefined, 'like', 401);
      await put(alice.cookie, 'invalid', 400);
      await Promise.all([put(alice.cookie, 'like'), put(alice.cookie, 'like')]);
      assert.equal(await db.collection('reactions').countDocuments({ itemKey: gameKey }), 1);
      await put(bob.cookie, 'like');
      const { result: changed } = await put(alice.cookie, 'dislike');
      assert.deepEqual(changed, {
        itemKey: gameKey,
        likes: 1,
        dislikes: 1,
        commentCount: 1,
        myReaction: 'dislike',
        inLibrary: false,
      });
      for (let attempt = 0; attempt < 2; attempt++) {
        const { result } = await request(`${item}/reaction`, {
          method: 'DELETE',
          cookie: alice.cookie,
        });
        assert.deepEqual([result.likes, result.dislikes, result.myReaction], [1, 0, undefined]);
      }
      await db.collection('games').updateOne({ _id: id }, { $set: { status: 'pending' } });
      await request(`${item}/summary`, { cookie: alice.cookie, status: 404 });

      let available = true;
      app.get(OffersService).get = async () => {
        if (!available) throw new DomainError('NotFound');
      };
      const offer = '/items/offer:123';
      await request(`${offer}/summary`);
      available = false;
      await request(`${offer}/summary`, { status: 404 });
      await db.collection('library').insertOne({
        itemKey: 'offer:123',
        userId: new mongo.ObjectId(alice.result.id),
        unavailable: false,
      });
      const { result: saved } = await request(`${offer}/reaction`, {
        method: 'PUT',
        cookie: alice.cookie,
        body: { value: 'like' },
      });
      assert.deepEqual([saved.inLibrary, saved.myReaction, saved.likes], [true, 'like', 1]);
      await request(`${offer}/summary`, { cookie: bob.cookie, status: 404 });
    } finally {
      try {
        if (connection) await connection.dropDatabase();
      } finally {
        await app.close();
      }
    }
  },
);
