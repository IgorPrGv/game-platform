import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchDeals } from '../src/adapters/cheapshark.ts';
import { readConfig } from '../src/config.ts';
import { ingestOffers } from '../src/core/ingest.ts';

const deal = {
  steamAppID: '12345',
  title: 'Jogo',
  salePrice: '1.99',
  normalPrice: '9.99',
  savings: '80.080080',
  metacriticScore: '0',
  steamRatingText: 'Very Positive',
  steamRatingPercent: '90',
  steamRatingCount: '200',
  dealRating: '9.5',
  thumb: 'https://example.com/thumb.jpg',
  dealID: 'encoded%2Fdeal%3D',
  lastChange: 1_700_000_000,
};
const startedAt = new Date('2026-11-30T07:05:30.000Z');
const runId = String(startedAt.getTime() / 1000);

test('configuration accepts Compose loopback endpoints', () => {
  const env = {
    AWS_REGION: 'us-east-1',
    S3_BUCKET: 'app-data',
    S3_ENDPOINT: 'http://localhost:8333',
    S3_FORCE_PATH_STYLE: 'true',
    DYNAMODB_TABLE: 'offers',
    DYNAMODB_ENDPOINT: 'http://127.0.0.1:8000',
  };
  assert.deepEqual(readConfig(env), env);
  assert.throws(() => readConfig({ ...env, S3_ENDPOINT: 'ftp://localhost' }), /S3_ENDPOINT/);
});

test('archives the raw body before publishing unique normalized offers and the feed pointer', async () => {
  const raw = new TextEncoder().encode(
    JSON.stringify([
      { ...deal, dealRating: '8.2', dealID: 'duplicate' },
      deal,
      { steamAppID: null },
      { steamAppID: '' },
    ]),
  );
  const steps: string[] = [];

  const result = await ingestOffers(
    {
      fetchDeals: async () => raw,
      archive: async (key, body) => {
        steps.push('archive');
        assert.equal(key, 'raw/offers/2026-11-30/0705.json');
        assert.deepEqual(body, raw);
      },
      publish: async (offers, pointer) => {
        steps.push('publish');
        assert.deepEqual(pointer, {
          steamAppID: 'META#steam',
          runId,
          updatedAt: startedAt.toISOString(),
          itemCount: 1,
        });
        assert.deepEqual(offers, [
          {
            steamAppID: deal.steamAppID,
            title: deal.title,
            feed: 'steam',
            salePrice: 1.99,
            normalPrice: 9.99,
            savings: 80.08008,
            steamRatingText: deal.steamRatingText,
            steamRatingPercent: 90,
            steamRatingCount: 200,
            dealRating: 9.5,
            thumb: deal.thumb,
            dealID: deal.dealID,
            lastChange: deal.lastChange,
            imageUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/12345/header.jpg',
            runId,
            expiresAt: Number(runId) + 86_400,
          },
        ]);
      },
    },
    startedAt,
  );
  assert.deepEqual(steps, ['archive', 'publish']);
  assert.equal(result.itemsRead, 4);
  assert.equal(result.itemsWritten, 1);
});

test('a malformed Steam deal is archived without publishing a broken feed', async () => {
  const raw = new TextEncoder().encode(JSON.stringify([{ ...deal, salePrice: 'unknown' }]));
  let archived = false;
  await assert.rejects(
    ingestOffers(
      {
        fetchDeals: async () => raw,
        archive: async () => {
          archived = true;
        },
        publish: async () => assert.fail('Invalid deals must not reach DynamoDB'),
      },
      startedAt,
    ),
    /Invalid Steam deal fields: salePrice/,
  );
  assert.equal(archived, true);
});

test('an empty CheapShark answer is archived but keeps the previous feed', async () => {
  let archived = false;
  await assert.rejects(
    ingestOffers(
      {
        fetchDeals: async () => new TextEncoder().encode(JSON.stringify([{ steamAppID: null }])),
        archive: async () => {
          archived = true;
        },
        publish: async () => assert.fail('An empty feed must not replace the current one'),
      },
      startedAt,
    ),
    /no Steam offers/,
  );
  assert.equal(archived, true);
});

test('an S3 write failure prevents DynamoDB publication', async () => {
  await assert.rejects(
    ingestOffers(
      {
        fetchDeals: async () => new TextEncoder().encode('[]'),
        archive: async () => {
          throw new Error('S3 unavailable');
        },
        publish: async () => assert.fail('A failed archive must not publish a feed'),
      },
      startedAt,
    ),
    /S3 unavailable/,
  );
});

test('CheapShark requests Steam sale deals and retries transient failures with increasing delays', async () => {
  const waits: number[] = [];
  let attempts = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin + url.pathname, 'https://www.cheapshark.com/api/1.0/deals');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      storeID: '1',
      pageSize: '30',
      sortBy: 'Deal Rating',
      onSale: '1',
    });
    assert.match(new Headers(init?.headers).get('user-agent') ?? '', /^game-platform\//);
    attempts += 1;
    if (attempts === 1) throw new Error('Connection reset');
    if (attempts === 2) return new Response('Try later', { status: 429 });
    return new Response(' [ ]\n');
  };

  const body = await fetchDeals(fetcher, async (milliseconds) => {
    waits.push(milliseconds);
  });
  assert.equal(new TextDecoder().decode(body), ' [ ]\n');
  assert.deepEqual(waits, [250, 500]);
  assert.equal(attempts, 3);
});

test('an unavailable upstream rejects instead of returning an empty feed', async () => {
  let attempts = 0;
  await assert.rejects(
    fetchDeals(
      async () => {
        attempts += 1;
        return new Response('Server error', { status: 503 });
      },
      async () => {},
    ),
    /CheapShark returned HTTP 503/,
  );
  assert.equal(attempts, 3);
});
