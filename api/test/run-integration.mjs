import { spawnSync } from 'node:child_process';

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

function localUrl(name) {
  const value = process.env[name];
  if (!value || !loopback.has(new URL(value).hostname)) {
    throw new Error(`${name} deve apontar para o ambiente local do Docker Compose.`);
  }
  return value;
}

const suite = spawnSync(process.execPath, ['--test', 'test/*.test.mjs'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    TEST_AUTH_MONGO_URL: localUrl('MONGO_URL'),
    TEST_OFFERS_DYNAMODB_ENDPOINT: localUrl('DYNAMODB_ENDPOINT'),
    TEST_GAMES_COMPOSE: 'true',
    TEST_MEDIA_COMPOSE: 'true',
    TEST_REACTIONS_COMPOSE: 'true',
  },
});

if (suite.error) throw suite.error;
process.exitCode = suite.status ?? 1;
