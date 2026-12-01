import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { CreateTableCommand, DeleteTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';

const now = Math.floor(Date.now() / 1000);
const pointer = {
  steamAppID: 'META#steam',
  runId: String(now),
  updatedAt: new Date(now * 1000).toISOString(),
  itemCount: 3,
};
const expired = { ...pointer, runId: String(now - 86_500), itemCount: 1 };
function offer(steamAppID, read = {}) {
  return {
    steamAppID,
    feed: 'steam',
    runId: pointer.runId,
    expiresAt: now + 86_400,
    title: `Game ${steamAppID}`,
    salePrice: 4.99,
    normalPrice: 19.99,
    savings: 75,
    steamRatingText: 'Very Positive',
    steamRatingPercent: 89,
    steamRatingCount: 340,
    dealRating: 8,
    imageUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamAppID}/header.jpg`,
    thumb: 'https://example.com/thumb.jpg',
    dealID: 'encoded%2Fdeal%3D',
    lastChange: now - 3600,
    ...read,
  };
}
const rows = [
  offer('101', { dealRating: 9, savings: 50, metacriticScore: 84 }),
  offer('102', { dealRating: 8, savings: 95, thumb: '' }),
  offer('103', { dealRating: 8, savings: 95 }),
  offer('104', { runId: String(now - 60), dealRating: 10, savings: 99 }),
];

test('offers HTTP routes serve the last complete run, including ordering and errors', async () => {
  const endpoint = process.env.TEST_OFFERS_DYNAMODB_ENDPOINT;
  if (endpoint) assert.match(new URL(endpoint).hostname, /^(?:localhost|127\.0\.0\.1|\[::1\])$/);
  const table = `offers-t17-${randomUUID()}`;
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGO_URL: 'mongodb://127.0.0.1/game_platform',
    JWT_SECRET: 't17-test-signing-key-not-for-production',
    ORIGIN_SECRET: 't17-offers-test',
    DYNAMODB_TABLE: table,
    AWS_REGION: 'us-east-1',
  });
  if (endpoint) process.env.DYNAMODB_ENDPOINT = endpoint;
  if (endpoint) {
    process.env.AWS_ACCESS_KEY_ID = 'local';
    process.env.AWS_SECRET_ACCESS_KEY = 'local';
    delete process.env.AWS_SESSION_TOKEN;
    delete process.env.AWS_PROFILE;
  }
  const [{ createApp }, { OffersReader }] = await Promise.all([
    import('../dist/create-app.js'),
    import('../dist/modules/offers/domain/offers-reader.js'),
  ]);
  const app = await createApp({ logging: false });
  const dynamo = endpoint && new DynamoDBClient({ region: 'us-east-1', endpoint });
  let created = false;
  let current;
  let visible = rows;

  try {
    const reader = app.get(OffersReader);
    if (dynamo) {
      await dynamo.send(
        new CreateTableCommand({
          TableName: table,
          BillingMode: 'PAY_PER_REQUEST',
          AttributeDefinitions: [
            { AttributeName: 'steamAppID', AttributeType: 'S' },
            { AttributeName: 'feed', AttributeType: 'S' },
            { AttributeName: 'dealRating', AttributeType: 'N' },
          ],
          KeySchema: [{ AttributeName: 'steamAppID', KeyType: 'HASH' }],
          GlobalSecondaryIndexes: [
            {
              IndexName: 'feed-rating',
              KeySchema: [
                { AttributeName: 'feed', KeyType: 'HASH' },
                { AttributeName: 'dealRating', KeyType: 'RANGE' },
              ],
              Projection: { ProjectionType: 'ALL' },
            },
          ],
        }),
      );
      created = true;
    } else {
      reader.getPointer = async () => current;
      reader.listByRun = async () => visible;
      reader.getOfferSnapshot = async (steamAppID) => ({
        pointer: current,
        offer: rows.find((row) => row.steamAppID === steamAppID),
      });
    }
    const document = dynamo && DynamoDBDocumentClient.from(dynamo);
    async function publish(metadata, offers = []) {
      if (document) {
        await document.send(
          new TransactWriteCommand({
            TransactItems: [...offers, metadata].map((Item) => ({
              Put: { TableName: table, Item },
            })),
          }),
        );
      }
      current = metadata;
    }

    await app.listen(0, '127.0.0.1');
    const base = `${await app.getUrl()}/api/v1/offers`;
    async function get(path = '', expected = 200) {
      const response = await fetch(base + path, {
        headers: { 'X-Origin-Secret': 't17-offers-test' },
      });
      const json = await response.json();
      assert.equal(response.status, expected, JSON.stringify(json));
      return json;
    }

    assert.equal((await get('', 503)).code, 'offers_unavailable');
    assert.equal((await get('/101', 404)).code, 'not_found');
    await publish(pointer, rows);
    const page = await get('?pageSize=2');
    assert.deepEqual(
      page.items.map(({ steamAppID }) => steamAppID),
      ['101', '102'],
    );
    assert.deepEqual(
      { ...page, items: [] },
      {
        items: [],
        page: 1,
        pageSize: 2,
        total: 3,
        updatedAt: pointer.updatedAt,
        attribution: 'Dados: CheapShark',
      },
    );
    assert.deepEqual(
      (await get('?sort=discount&pageSize=2')).items.map(({ steamAppID }) => steamAppID),
      ['102', '103'],
    );
    assert.deepEqual(
      (await get('?sort=discount&pageSize=2&page=2')).items.map(({ steamAppID }) => steamAppID),
      ['101'],
    );
    assert.deepEqual((await get('?page=99')).items, []);

    const detail = await get('/101');
    assert.deepEqual(detail, {
      steamAppID: '101',
      title: 'Game 101',
      currency: 'USD',
      salePrice: 4.99,
      normalPrice: 19.99,
      savingsPercent: 50,
      metacriticScore: 84,
      steamRating: { text: 'Very Positive', percent: 89, count: 340 },
      dealRating: 9,
      imageUrl: rows[0].imageUrl,
      thumbUrl: rows[0].thumb,
      storeUrl: 'https://www.cheapshark.com/redirect?dealID=encoded%2Fdeal%3D',
      lastChange: new Date(rows[0].lastChange * 1000).toISOString(),
    });
    const fallback = await get('/102');
    assert.equal(fallback.thumbUrl, fallback.imageUrl);
    assert.equal(fallback.metacriticScore, undefined);
    assert.equal((await get('/104', 404)).code, 'not_found');
    assert.equal((await get('/999', 404)).code, 'not_found');
    assert.equal((await get('/invalid', 400)).code, 'validation_failed');
    assert.equal((await get('?pageSize=51', 400)).code, 'validation_failed');

    // A new pointer can briefly be ahead of the index. Never expose a partial page.
    await publish({ ...pointer, runId: String(now + 1) });
    assert.equal((await get('', 503)).code, 'offers_unavailable');
    await publish(expired);
    assert.equal((await get('', 503)).code, 'offers_unavailable');
    assert.equal((await get('/101', 404)).code, 'not_found');

    if (!dynamo) {
      current = pointer;
      let reads = 0;
      reader.listByRun = async () => (reads++ === 0 ? visible.slice(0, 1) : visible);
      assert.equal((await get()).total, 3);
      assert.equal(reads, 2);
    }
  } finally {
    try {
      if (created) await dynamo.send(new DeleteTableCommand({ TableName: table }));
    } finally {
      dynamo && dynamo.destroy();
      await app.close();
    }
  }
});
