import { setTimeout as delay } from 'node:timers/promises';
import { handler as processMedia } from '../functions/media-processing/dist/index.cjs';

const title = 'Estação Aurora';
const developer = 'demo_aurora_dev';
const player = 'demo_aurora_player';
const password = process.env.DEMO_PASSWORD || 'aurora-local-demo-2026';
const origin = localUrl(process.env.DEMO_API_URL || 'http://127.0.0.1:3000').origin;
const bucket = process.env.S3_BUCKET;
const cover = Buffer.from(
  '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',
  'base64',
);
const build = Buffer.from(
  'UEsDBBQAAAAAAAAAIQCAx0pARwAAAEcAAAALAAAATEVJQS1NRS50eHRFc3Rhw6fDo28gQXVyb3JhIOKAlCBhcnF1aXZvIGRlIGRlbW9uc3RyYcOnw6NvIHBhcmEgdGVzdGFyIG8gZG93bmxvYWQuClBLAQIUAxQAAAAAAAAAIQCAx0pARwAAAEcAAAALAAAAAAAAAAAAAACAAQAAAABMRUlBLU1FLnR4dFBLBQYAAAAAAQABADkAAABwAAAAAAA=',
  'base64',
);

function localUrl(value) {
  const url = new URL(value);
  if (
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error('O seed de demonstração só pode acessar serviços locais.');
  }
  return url;
}

async function request(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${origin}/api/v1${path}`, {
    method,
    headers: {
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(cookie && { Cookie: cookie }),
      ...(process.env.ORIGIN_SECRET && { 'X-Origin-Secret': process.env.ORIGIN_SECRET }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  const data = response.status === 204 ? undefined : await response.json();
  if (!response.ok) {
    const error = new Error(`${method} ${path}: ${response.status} (${data?.code ?? 'erro'})`);
    error.status = response.status;
    throw error;
  }
  return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
}

async function account(username, asDev) {
  let result;
  try {
    result = await request('/auth/login', { method: 'POST', body: { login: username, password } });
  } catch (error) {
    if (error.status !== 401) throw error;
    result = await request('/auth/register', {
      method: 'POST',
      body: { username, email: `${username}@example.test`, password, asDev },
    });
  }
  if (!result.cookie || (asDev && !result.data.roles.includes('dev'))) {
    throw new Error(`Conta de demonstração sem sessão ou papel esperado: ${username}`);
  }
  return result.cookie;
}

async function upload(ticket, file, type, filename) {
  const form = new FormData();
  for (const [name, value] of Object.entries(ticket.fields)) form.append(name, value);
  form.append('file', new Blob([file], { type }), filename);
  const response = await fetch(localUrl(ticket.url), {
    method: 'POST',
    body: form,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Upload local falhou: HTTP ${response.status}`);
}

async function ensureCover(game, cookie) {
  if (game.coverMedia?.status === 'ready') return;
  const { data: ticket } = await request('/media/uploads', {
    method: 'POST',
    cookie,
    body: {
      purpose: 'game-cover',
      gameId: game.id,
      contentType: 'image/png',
      sizeBytes: cover.length,
    },
  });
  await upload(ticket.upload, cover, 'image/png', 'aurora.png');
  const result = await processMedia({
    Records: [
      {
        eventName: 'ObjectCreated:Post',
        s3: { bucket: { name: bucket }, object: { key: ticket.upload.fields.key } },
      },
    ],
  });
  if (result.ready !== 1) throw new Error('A Lambda não aprovou a capa de demonstração.');
  for (let attempt = 0; attempt < 40; attempt++) {
    const { data: media } = await request(`/media/${ticket.mediaId}`, { cookie });
    if (media.status === 'ready') return;
    if (media.status === 'rejected') break;
    await delay(250);
  }
  throw new Error('A API não confirmou a capa pelo SQS. Verifique a fila e o consumidor.');
}

async function ensureBuild(game, cookie) {
  if (game.currentVersion) return;
  const route = `/games/${game.id}/versions`;
  const filename = 'estacao-aurora-demo.zip';
  const { data: ticket } = await request(route, {
    method: 'POST',
    cookie,
    body: { label: '1.0-demo', filename, sizeBytes: build.length },
  });
  await upload(ticket.upload, build, 'application/octet-stream', filename);
  await request(`${route}/${ticket.versionId}/complete`, { method: 'POST', cookie });
}

async function main() {
  localUrl(process.env.S3_ENDPOINT);
  localUrl(process.env.SQS_ENDPOINT);
  localUrl(process.env.SQS_QUEUE_URL);
  if (!bucket) throw new Error('Configure S3_BUCKET no .env local.');

  const devCookie = await account(developer, true);
  const playerCookie = await account(player, false);
  const { data: games } = await request('/me/games?pageSize=50', { cookie: devCookie });
  const game =
    games.items.find((item) => item.title === title) ??
    (
      await request('/games', {
        method: 'POST',
        cookie: devCookie,
        body: {
          title,
          description: 'Jogo de exemplo para a demonstração da plataforma.',
          genre: 'adventure',
        },
      })
    ).data;

  await ensureCover(game, devCookie);
  await ensureBuild(game, devCookie);
  await request(`/games/${game.id}`);
  await request(`/library/items/game:${game.id}`, {
    method: 'PUT',
    cookie: playerCookie,
    body: { status: 'owned' },
  });

  console.log(`Jogo publicado: ${title} (${game.id})`);
  console.log(`Contas locais: ${developer}, ${player}`);
}
await main();
