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
        const result = res.status === 204 ? undefined : await res.json();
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
      await db.collection('comments').insertMany([
        { itemKey: gameKey, parentId: new mongo.ObjectId() },
        { itemKey: gameKey, parentId: new mongo.ObjectId(), deleted: true },
      ]);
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
      const comments = `${item}/comments`;
      const createComment = (text, cookie, status = 201) =>
        request(comments, { method: 'POST', body: { text }, cookie, status });
      await createComment('Anonymous comment', undefined, 401);
      await createComment('  ', alice.cookie, 400);
      const { result: first } = await createComment('First comment', alice.cookie);
      const { result: latest } = await createComment('Latest comment', alice.cookie);
      const firstRoute = `/comments/${first.id}`;
      const latestRoute = `/comments/${latest.id}`;
      assert.equal((await request(`${comments}?pageSize=1`)).result.items[0].id, latest.id);
      assert.equal(first.author.username, 'alice');
      await request(firstRoute, {
        method: 'PATCH',
        body: { text: 'Other user' },
        cookie: bob.cookie,
        status: 403,
      });
      const { result: edited } = await request(firstRoute, {
        method: 'PATCH',
        body: { text: 'Edited' },
        cookie: alice.cookie,
      });
      assert.equal(edited.text, 'Edited');
      await request(latestRoute, { method: 'DELETE', cookie: bob.cookie, status: 403 });
      await request(latestRoute, { method: 'DELETE', cookie: alice.cookie, status: 204 });
      assert.equal(
        await db.collection('comments').countDocuments({ _id: new mongo.ObjectId(latest.id) }),
        0,
      );

      const replies = `${firstRoute}/replies`;
      const reply = (path, text, cookie, status = 201) =>
        request(path, { method: 'POST', body: { text }, cookie, status });
      await reply(replies, 'Anonymous', undefined, 401);
      const { result: firstReply } = await reply(replies, 'First reply', bob.cookie);
      const { result: secondReply } = await reply(replies, 'Second reply', alice.cookie);
      assert.equal(firstReply.parentId, first.id);
      assert.equal((await request(`${replies}?pageSize=1`)).result.items[0].id, firstReply.id);
      assert.equal(
        (await request(`${replies}?pageSize=1&page=2`)).result.items[0].id,
        secondReply.id,
      );
      const nested = await reply(`/comments/${firstReply.id}/replies`, 'Nested', alice.cookie, 409);
      assert.equal(nested.result.code, 'reply_depth_exceeded');

      const like = `/comments/${firstReply.id}/like`;
      await request(like, { method: 'PUT', status: 401 });
      await Promise.all([
        request(like, { method: 'PUT', cookie: alice.cookie }),
        request(like, { method: 'PUT', cookie: alice.cookie }),
      ]);
      const current = (await request(replies, { cookie: alice.cookie })).result.items[0];
      assert.deepEqual([current.likeCount, current.likedByMe], [1, true]);
      for (let attempt = 0; attempt < 2; attempt++) {
        const removedLike = (await request(like, { method: 'DELETE', cookie: alice.cookie }))
          .result;
        assert.deepEqual([removedLike.likeCount, removedLike.likedByMe], [0, false]);
      }

      await request(firstRoute, { method: 'DELETE', cookie: alice.cookie, status: 204 });
      const { result: page } = await request(comments);
      const removed = page.items.find((comment) => comment.id === first.id);
      assert.deepEqual([removed.deleted, removed.text, removed.replyCount], [true, null, 2]);
      assert.equal((await request(replies)).result.total, 2);
      await reply(replies, 'Reply to deleted comment', bob.cookie, 404);
      await request(`${firstRoute}/like`, { method: 'PUT', cookie: bob.cookie, status: 404 });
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
