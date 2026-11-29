import assert from 'node:assert/strict';
import { test } from 'node:test';

test('T06 stubs validate requests and respond with the documented problem format', async () => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    API_HOST: '127.0.0.1',
    API_PORT: '3000',
    MONGO_URL: 'mongodb://127.0.0.1/game_platform',
    ORIGIN_SECRET: 'contract-test',
  });
  const { createApp } = await import('../dist/create-app.js');
  const app = await createApp({ logging: false });
  try {
    await app.listen(0, '127.0.0.1');
    const url = await app.getUrl();
    async function request(path, body) {
      const response = await fetch(`${url}/api/v1${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'X-Origin-Secret': 'contract-test', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      assert.match(response.headers.get('content-type'), /^application\/problem\+json/);
      const problem = await response.json();
      assert.ok(problem.requestId);
      assert.equal(problem.requestId, response.headers.get('x-request-id'));
      return problem;
    }

    assert.equal((await request('/offers?page=2&pageSize=10')).status, 501);
    assert.equal((await request('/offers?pageSize=51')).code, 'validation_failed');
    assert.equal((await request('/offers?extra=true')).status, 400);
    assert.equal((await request('/items/invalid/summary')).status, 400);
    assert.equal((await request('/items/offer%3A123/summary')).code, 'not_implemented');

    const register = { username: 'player1', email: 'player@example.com', password: 'password123' };
    assert.equal((await request('/auth/register', register)).code, 'not_implemented');
    assert.equal((await request('/auth/register', { ...register, extra: true })).status, 400);
    const invalidPassword = await request('/auth/register', { ...register, password: 'short' });
    assert.equal(invalidPassword.status, 400);
    assert.equal(invalidPassword.errors[0].path, 'password');

    const upload = { purpose: 'game-cover', contentType: 'image/png', sizeBytes: 1024 };
    assert.equal((await request('/media/uploads', upload)).status, 400);
    assert.equal((await request('/media/uploads', { ...upload, gameId: 'game-one' })).status, 501);
  } finally {
    await app.close();
  }
});
