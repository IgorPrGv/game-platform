import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { resultSchema } from '../src/core/result.ts';

const require = createRequire(import.meta.url);
const { Ajv2020 } = require('ajv/dist/2020.js') as typeof import('ajv/dist/2020.js');
const addFormats = require('ajv-formats') as typeof import('ajv-formats').default;

test('produced media outcomes conform to the API-owned SQS contract', async () => {
  const path =
    process.env.MEDIA_RESULT_SCHEMA ||
    new URL('../../../docs/contracts/media-result.schema.json', import.meta.url);
  const schema = JSON.parse(await readFile(path, 'utf8'));
  const validator = new Ajv2020();
  addFormats(validator);
  const validate = validator.compile(schema);
  const base = {
    schemaVersion: 1,
    mediaId: '6730c0a1f0d898f00ceae98d',
    purpose: 'avatar',
    processedAt: '2026-11-30T12:00:00.000Z',
  };
  const ready = {
    ...base,
    outcome: 'ready',
    reason: null,
    key: `media/avatar/${base.mediaId}.png`,
    thumbKey: `media/avatar/${base.mediaId}_thumb.jpg`,
    width: 640,
    height: 480,
  };
  const rejected = { ...base, outcome: 'rejected', reason: 'invalid_image' };
  for (const message of [ready, rejected, { ...rejected, reason: 'flagged' }]) {
    assert.equal(
      validate(resultSchema.parse(message)),
      true,
      validator.errorsText(validate.errors),
    );
  }
  for (const malformed of [
    { ...ready, reason: 'flagged' },
    { ...ready, width: 0 },
    { ...rejected, width: 640 },
    { ...rejected, reason: 'unavailable' },
  ]) {
    assert.equal(validate(malformed), false);
    assert.equal(resultSchema.safeParse(malformed).success, false);
  }
});
