import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { mediaResult } from '../dist/contracts/media-result.js';

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
}

test('OpenAPI operation list matches the documented routes', async () => {
  const openapi = await readJson('../openapi.json');
  const contract = await readFile(
    new URL('../../docs/04-contratos-e-dados.md', import.meta.url),
    'utf8',
  );
  const httpSection = contract.split('\n## 4. API HTTP')[1].split('\n## 5.')[0];
  const documented = Array.from(
    httpSection.matchAll(/^\| `(GET|POST|PUT|PATCH|DELETE) (\/[^ `]+)`/gm),
    ([, method, path]) =>
      `${method.toLowerCase()} ${path.startsWith('/api/') ? '' : '/api/v1'}${path}`,
  );
  const generated = Object.entries(openapi.paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => `${method} ${path}`),
  );
  assert.equal(generated.length, 38);
  assert.deepEqual(generated.sort(), documented.sort());

  const health = openapi.paths['/api/health'].get;
  assert.deepEqual(Object.keys(health.responses), ['200', '503']);
  assert.equal(health.security, undefined);

  const login = openapi.paths['/api/v1/auth/login'].post;
  assert.equal(login.security, undefined);
  assert.ok(login.responses['200'].headers['Set-Cookie']);
  assert.deepEqual(openapi.paths['/api/v1/auth/me'].get.security, [{ session: [] }]);
  assert.equal(openapi.components.securitySchemes.session.name, 'session');

  const upload = openapi.paths['/api/v1/media/uploads'].post;
  const uploadBody = upload.requestBody.content['application/json'].schema;
  assert.equal(uploadBody.oneOf.length, 2);
  assert.ok(uploadBody.oneOf.some((variant) => variant.required.includes('gameId')));
});

test('the published media result schema validates both outcomes and rejects invalid messages', async () => {
  const ajv = new Ajv2020();
  addFormats(ajv);
  const validate = ajv.compile(await readJson('../../docs/contracts/media-result.schema.json'));
  const base = {
    schemaVersion: 1,
    purpose: 'avatar',
    mediaId: '6730c0a1f0d898f00ceae98d',
    processedAt: '2026-11-29T12:00:00.000Z',
  };
  const ready = {
    ...base,
    outcome: 'ready',
    reason: null,
    key: `media/avatar/${base.mediaId}.png`,
    thumbKey: `media/avatar/${base.mediaId}_thumb.jpg`,
    width: 512,
    height: 512,
  };
  const rejected = { ...base, outcome: 'rejected', reason: 'invalid_image' };

  for (const message of [ready, rejected, { ...rejected, reason: 'flagged' }]) {
    assert.equal(validate(message), true, ajv.errorsText(validate.errors));
    assert.equal(mediaResult.safeParse(message).success, true);
  }
  for (const message of [
    { ...ready, key: 'quarantine/avatar/file' },
    { ...ready, width: 0 },
    { ...ready, reason: 'flagged' },
    { ...ready, processedAt: '2026-11-29T12:00:00+03:00' },
    { ...rejected, width: 512 },
    { ...rejected, reason: 'unavailable' },
    { ...rejected, schemaVersion: 2 },
    { ...rejected, purpose: 'unknown' },
  ]) {
    assert.equal(validate(message), false);
    assert.equal(mediaResult.safeParse(message).success, false);
  }
});
