import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { JwtService } from '@nestjs/jwt';

const secret = 't15-test-signing-secret-longer-than-32-bytes';
const originSecret = 't15-test-origin';
const password = 'correct-horse-T15';
const registration = { username: 'PlayerOne', email: 'Player@example.com', password, asDev: true };

test('T15 registers and authenticates accounts with a signed session cookie', async () => {
  const integrationUrl = process.env.TEST_AUTH_MONGO_URL;
  const mongoUrl = new URL(integrationUrl ?? 'mongodb://127.0.0.1/game_platform');
  if (integrationUrl) mongoUrl.pathname = `/t15_${randomUUID().replaceAll('-', '')}`;
  Object.assign(process.env, {
    NODE_ENV: 'test',
    API_HOST: '127.0.0.1',
    API_PORT: '3000',
    MONGO_URL: mongoUrl.href,
    JWT_SECRET: secret,
    ORIGIN_SECRET: originSecret,
  });
  const [{ createApp }, { UserRepository }, { MongoConnection }, { DomainError }] =
    await Promise.all([
      import('../dist/create-app.js'),
      import('../dist/modules/auth/domain/user.js'),
      import('../dist/shared/mongo/mongo.module.js'),
      import('../dist/shared/errors/domain-error.js'),
    ]);
  const app = await createApp({ logging: false });

  try {
    const repository = app.get(UserRepository);
    if (!integrationUrl) {
      const users = [];
      repository.create = async (user) => {
        if (users.some(({ username }) => username === user.username)) {
          throw new DomainError('Conflict', 'username_taken');
        }
        if (users.some(({ email }) => email === user.email)) {
          throw new DomainError('Conflict', 'email_taken');
        }
        const stored = { ...user, id: String(users.length + 1).padStart(24, '0') };
        users.push(stored);
        return stored;
      };
      repository.findByLogin = async (login) =>
        users.find(({ username, email }) => login === username || login === email) ?? null;
      repository.findById = async (id) => users.find((user) => user.id === id) ?? null;
    }

    await app.listen(0, '127.0.0.1');
    const url = `${await app.getUrl()}/api/v1/auth`;
    const request = (path, { body, cookie, viewer = '198.51.100.1:4242' } = {}) =>
      fetch(`${url}/${path}`, {
        method: path === 'me' ? 'GET' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Origin-Secret': originSecret,
          'CloudFront-Viewer-Address': viewer,
          ...(cookie && { Cookie: cookie }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    const created = await request('register', { body: registration });
    const user = await created.json();
    assert.equal(created.status, 201, JSON.stringify(user));
    assert.deepEqual(user, {
      id: user.id,
      username: 'playerone',
      displayName: 'playerone',
      roles: ['player', 'dev'],
    });
    assert.match(user.id, /^[a-f0-9]{24}$/);
    const stored = await repository.findById(user.id);
    assert.match(stored.passwordHash, /^\$argon2id\$/);
    assert.notEqual(stored.passwordHash, password);
    assert.equal(stored.email, 'player@example.com');

    const jwt = new JwtService({ secret });
    const setCookie = created.headers.get('set-cookie');
    assert.match(setCookie, /^session=/);
    for (const attribute of [
      /HttpOnly/i,
      /Secure/i,
      /SameSite=Strict/i,
      /Path=\/api/i,
      /Max-Age=3600/i,
    ]) {
      assert.match(setCookie, attribute);
    }
    assert.equal(created.headers.get('cache-control'), 'no-store');
    const cookie = setCookie.split(';')[0];
    const claims = await jwt.verifyAsync(cookie.slice('session='.length), {
      algorithms: ['HS256'],
    });
    assert.deepEqual({ id: claims.sub, roles: claims.roles }, { id: user.id, roles: user.roles });
    assert.equal(claims.exp - claims.iat, 3600);

    const me = await request('me', { cookie });
    assert.equal(me.status, 200);
    assert.deepEqual(await me.json(), user);
    const loggedOut = await request('logout', { cookie });
    assert.equal(loggedOut.status, 204);
    assert.match(loggedOut.headers.get('set-cookie'), /session=;.*Path=\/api;.*Expires=.*1970/i);
    assert.equal(await loggedOut.text(), '');

    for (const login of ['PLAYERONE', 'PLAYER@EXAMPLE.COM']) {
      const response = await request('login', { body: { login, password } });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), user);
      assert.match(response.headers.get('set-cookie'), /^session=/);
    }
    for (const body of [
      { login: user.username, password: 'incorrect-password' },
      { login: 'unknown-account', password },
    ]) {
      const response = await request('login', { body });
      assert.equal(response.status, 401);
      assert.equal(response.headers.get('set-cookie'), null);
      const error = await response.json();
      assert.equal(error.code, 'invalid_credentials');
      assert.equal(error.detail, 'Usuário, e-mail ou senha inválidos.');
    }

    for (const [body, code] of [
      [{ ...registration, email: 'other@example.com' }, 'username_taken'],
      [{ ...registration, username: 'Different' }, 'email_taken'],
    ]) {
      const response = await request('register', { body });
      assert.equal(response.status, 409);
      assert.equal((await response.json()).code, code);
    }
    const raceBody = {
      ...registration,
      username: 'RacePlayer',
      email: 'race@example.com',
      asDev: false,
    };
    const race = await Promise.all([
      request('register', { body: raceBody }),
      request('register', { body: raceBody }),
    ]);
    assert.deepEqual(race.map(({ status }) => status).sort(), [201, 409]);
    assert.deepEqual((await race.find(({ status }) => status === 201).json()).roles, ['player']);

    const expired = await jwt.signAsync({ sub: user.id, roles: user.roles }, { expiresIn: -10 });
    for (const invalid of [undefined, `session=${expired}`, `${cookie}broken`]) {
      const response = await request('me', { cookie: invalid });
      assert.equal(response.status, 401);
      assert.equal((await response.json()).code, 'unauthenticated');
    }
    const absent = await request('logout');
    assert.equal(absent.status, 401);

    // The source port can change every request. Both auth endpoints use the same viewer IP quota.
    for (let attempt = 0; attempt < 10; attempt++) {
      const response = await request('login', {
        body: {},
        viewer: `198.51.100.2:${5000 + attempt}`,
      });
      assert.equal(response.status, 400);
      await response.text();
    }
    const throttled = await request('register', {
      body: registration,
      viewer: '198.51.100.2:6000',
    });
    assert.equal(throttled.status, 429);
    assert.equal((await throttled.json()).code, 'rate_limited');
  } finally {
    try {
      if (integrationUrl) await (await app.get(MongoConnection).getConnection()).dropDatabase();
    } finally {
      await app.close();
    }
  }
});
