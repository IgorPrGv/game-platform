import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { createHandler } from '../src/handler.ts';
import { processImage } from '../src/adapters/image.ts';
import { MAX_UPLOAD_BYTES, type Upload } from '../src/core/process-upload.ts';
import type { MediaResult } from '../src/core/result.ts';

const bucket = 'app-data';
const id = '6730c0a1f0d898f00ceae98d';
const key = `quarantine/avatar/${id}`;
const prefix = `media/avatar/${id}`;
const imageInput = {
  create: { width: 640, height: 480, channels: 3 as const, background: '#c73c22' },
};

function event(objectKey = key, bucketName = bucket, eventName = 'ObjectCreated:Post') {
  return {
    Records: [{ eventName, s3: { bucket: { name: bucketName }, object: { key: objectKey } } }],
  };
}

function fixture(body: Upload, flagged?: boolean) {
  const results = new Map<string, MediaResult>();
  const written = new Map<string, { buffer: Buffer; contentType: string }>();
  const messages: MediaResult[] = [];
  let source = body;
  let failNextSend = false;
  let failNextThumbnail = false;
  let decodes = 0;

  const handler = createHandler(bucket, {
    readUpload: async () => source,
    readResult: async (key) => results.get(key),
    saveResult: async (key, result) => {
      const existing = results.get(key);
      if (existing) return existing;
      results.set(key, result);
      return result;
    },
    writeImage: async (key, buffer, contentType) => {
      if (key.endsWith('_thumb.jpg') && failNextThumbnail) {
        failNextThumbnail = false;
        throw new Error('S3 unavailable');
      }
      written.set(key, { buffer, contentType });
    },
    deleteUpload: async () => {
      source = undefined;
    },
    sendResult: async (result) => {
      if (failNextSend) {
        failNextSend = false;
        throw new Error('SQS unavailable');
      }
      messages.push(result);
    },
    processImage: async (buffer) => {
      decodes++;
      return processImage(buffer);
    },
    isFlagged: flagged === undefined ? undefined : async () => flagged,
  });
  return {
    handler,
    results,
    written,
    messages,
    get source() {
      return source;
    },
    get decodes() {
      return decodes;
    },
    failSend: () => {
      failNextSend = true;
    },
    failThumbnail: () => {
      failNextThumbnail = true;
    },
  };
}

test('a POST event publishes a metadata-free, oriented JPEG and bounded thumbnail', async () => {
  const input = await sharp(imageInput).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  assert.equal((await sharp(input).metadata()).orientation, 6);
  const f = fixture(input);
  const encoded = key.replaceAll('/', '%2F');

  assert.deepEqual(await f.handler(event(encoded)), { ready: 1, rejected: 0, ignored: 0 });
  const ready = f.messages[0];
  assert.equal(ready.outcome, 'ready');
  assert.equal(ready.reason, null);
  assert.equal(ready.key, `${prefix}.jpg`);
  assert.equal(ready.thumbKey, `${prefix}_thumb.jpg`);
  assert.deepEqual([ready.width, ready.height], [480, 640]);
  const full = f.written.get(ready.key);
  const thumb = f.written.get(ready.thumbKey);
  assert.ok(full && thumb);
  assert.equal(full.contentType, 'image/jpeg');
  const metadata = await sharp(full.buffer).metadata();
  assert.equal(metadata.exif, undefined);
  assert.equal(metadata.icc, undefined);
  const thumbnail = await sharp(thumb.buffer).metadata();
  assert.equal(thumbnail.format, 'jpeg');
  assert.deepEqual([thumbnail.width, thumbnail.height], [240, 320]);
  assert.equal(f.source, undefined);
});

test('valid PNGs preserve their format; invalid, oversized and flagged uploads are cleaned up', async () => {
  const png = await sharp(imageInput).png().toBuffer();
  const gif = await sharp(imageInput).gif().toBuffer();
  const valid = fixture(png);
  await valid.handler(event());
  assert.equal(valid.written.get(`${prefix}.png`)?.contentType, 'image/png');

  for (const upload of [
    Buffer.from('invalid'),
    gif,
    Buffer.alloc(MAX_UPLOAD_BYTES + 1),
    'oversize' as const,
  ]) {
    const f = fixture(upload);
    assert.deepEqual(await f.handler(event()), { ready: 0, rejected: 1, ignored: 0 });
    assert.equal(f.messages[0].reason, 'invalid_image');
    assert.equal(f.source, undefined);
    assert.equal(f.written.size, 0);
  }
  const moderated = fixture(png, true);
  await moderated.handler(event());
  assert.equal(moderated.messages[0].reason, 'flagged');
  assert.equal(moderated.written.size, 0);
});

test('retries resume safely after an S3 or SQS failure', async () => {
  const f = fixture(await sharp(imageInput).png().toBuffer());
  f.failThumbnail();
  await assert.rejects(f.handler(event()), /S3 unavailable/);
  assert.ok(f.source);
  assert.equal(f.messages.length, 0);
  assert.equal(f.results.size, 0);

  f.failSend();
  await assert.rejects(f.handler(event()), /SQS unavailable/);
  assert.equal(f.source, undefined);
  assert.equal(f.results.size, 1);
  assert.equal(f.messages.length, 0);

  assert.deepEqual(await f.handler(event()), { ready: 1, rejected: 0, ignored: 0 });
  await f.handler(event());
  assert.equal(f.decodes, 2);
  assert.deepEqual(f.messages, [...f.results.values(), ...f.results.values()]);
});

test('rejected outcomes can also be resent after the quarantine object is removed', async () => {
  const f = fixture(Buffer.from('invalid'));
  f.failSend();
  await assert.rejects(f.handler(event()), /SQS unavailable/);
  assert.equal(f.source, undefined);
  await f.handler(event());
  assert.equal(f.decodes, 1);
  assert.equal(f.messages[0].reason, 'invalid_image');
});

test('ignores malformed keys, unsupported events, other buckets and missing uploads', async () => {
  const f = fixture(undefined);
  for (const item of [
    event('quarantine/invalid/key'),
    event('%ZZ'),
    event(key, 'other-bucket'),
    event(key, bucket, 'ObjectCreated:Put'),
    event(),
  ]) {
    assert.deepEqual(await f.handler(item), { ready: 0, rejected: 0, ignored: 1 });
  }
  assert.equal(f.decodes, 0);
  assert.equal(f.messages.length, 0);
});
