import { http, HttpResponse, type JsonBodyType } from 'msw';
import type { OffersPage, Problem } from '@/shared/api/client';
import type { paths } from '@/shared/api/schema';
import { offersUpdatedAt, type GameGenre, type LibraryStatus, type MockGame } from './data';
import { mockDb, toBase64 } from './db';

/** Caminho do contrato no formato do MSW: só aceita rotas que existem no `openapi.json`. */
const route = (path: keyof paths) => path.replace(/\{(\w+)\}/g, ':$1');

const titles: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
  501: 'Not implemented',
  503: 'Service unavailable',
};

function problem(status: number, code: string, detail: string, errors?: Problem['errors']) {
  const body: Problem = {
    type: 'about:blank',
    title: titles[status] ?? 'Error',
    status,
    code,
    detail,
    requestId: crypto.randomUUID(),
    ...(errors && { errors }),
  };
  return HttpResponse.json(body, {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

const unauthenticated = () => problem(401, 'unauthenticated', 'A sessão é inválida ou expirou.');
const forbidden = () => problem(403, 'forbidden', 'Sem permissão para este recurso.');
const notFound = () => problem(404, 'not_found', 'Recurso não encontrado.');
const invalid = (path: string, message: string) =>
  problem(400, 'validation_failed', 'Dados inválidos.', [{ path, message }]);

async function readJson(request: Request): Promise<Record<string, JsonBodyType>> {
  try {
    const body: unknown = await request.json();
    return typeof body === 'object' && body !== null ? (body as Record<string, JsonBodyType>) : {};
  } catch {
    return {};
  }
}

const text = (value: JsonBodyType | undefined) => (typeof value === 'string' ? value : '');

export const authHandlers = [
  http.get(route('/api/v1/auth/me'), () => {
    const user = mockDb.currentUser();
    return user ? HttpResponse.json(user) : unauthenticated();
  }),

  http.post(route('/api/v1/auth/login'), async ({ request }) => {
    const body = await readJson(request);
    const account = mockDb.findByLogin(text(body.login));
    if (!account || account.password !== text(body.password)) {
      return problem(401, 'invalid_credentials', 'Usuário, e-mail ou senha inválidos.');
    }
    return HttpResponse.json(mockDb.signIn(account.username));
  }),

  http.post(route('/api/v1/auth/register'), async ({ request }) => {
    const body = await readJson(request);
    const username = text(body.username);
    const email = text(body.email);
    const password = text(body.password);
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) return invalid('username', 'Usuário inválido');
    if (!/^\S+@\S+\.\S+$/.test(email)) return invalid('email', 'E-mail inválido');
    if (password.length < 8 || password.length > 72) return invalid('password', 'Senha inválida');
    if (mockDb.findByLogin(username)) {
      return problem(409, 'username_taken', 'O nome de usuário já está em uso.');
    }
    if (mockDb.findByLogin(email)) return problem(409, 'email_taken', 'O e-mail já está em uso.');

    const user = mockDb.register({ username, email, password, asDev: body.asDev === true });
    return HttpResponse.json(user, { status: 201 });
  }),

  http.post(route('/api/v1/auth/logout'), () => {
    if (!mockDb.currentUser()) return unauthenticated();
    mockDb.signOut();
    return new HttpResponse(null, { status: 204 });
  }),
];

export const profileHandlers = [
  http.post(route('/api/v1/auth/dev'), () => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    if (!account.roles.includes('dev')) account.roles.push('dev');
    return HttpResponse.json(mockDb.toSessionUser(account));
  }),

  http.get(route('/api/v1/users/{username}'), ({ params }) => {
    const profile = mockDb.publicProfile(String(params.username));
    return profile
      ? HttpResponse.json(profile)
      : problem(404, 'not_found', 'Recurso não encontrado.');
  }),

  http.patch(route('/api/v1/me'), async ({ request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const body = await readJson(request);

    if (body.displayName !== undefined) {
      const name = text(body.displayName).trim();
      if (name.length < 1 || name.length > 40) return invalid('displayName', 'Nome inválido');
      account.displayName = name;
    }
    if (body.bio !== undefined) {
      const bio = text(body.bio);
      if (bio.length > 280) return invalid('bio', 'Bio longa demais');
      account.bio = bio;
    }
    if (body.avatarMediaId === null) delete account.avatarMediaId;
    else if (body.avatarMediaId !== undefined) {
      const item = mockDb.media.get(text(body.avatarMediaId));
      if (!item || item.ownerId !== account.id || item.purpose !== 'avatar') {
        return problem(404, 'not_found', 'Recurso não encontrado.');
      }
      if (mockDb.mediaView(item).status !== 'ready') {
        return problem(409, 'invalid_state', 'A mídia ainda não está pronta.');
      }
      account.avatarMediaId = item.id;
    }
    return HttpResponse.json(mockDb.toSessionUser(account));
  }),

  http.delete(route('/api/v1/me'), () => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    mockDb.deleteAccount(account.id);
    return new HttpResponse(null, { status: 204 });
  }),
];

/** Rota que faz o papel do bucket: recebe o POST multipart assinado, como o S3. */
const MOCK_BUCKET_PATH = '/mock-s3/';

export const mediaHandlers = [
  http.post(route('/api/v1/media/uploads'), async ({ request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const body = await readJson(request);
    const contentType = text(body.contentType);
    const purpose = text(body.purpose);
    const size = typeof body.sizeBytes === 'number' ? body.sizeBytes : 0;
    if (purpose !== 'avatar' && purpose !== 'game-cover' && purpose !== 'game-image') {
      return problem(501, 'not_implemented', 'Simulação só de avatar, capa e imagem de jogo.');
    }
    if (contentType !== 'image/jpeg' && contentType !== 'image/png') {
      return invalid('contentType', 'Tipo de arquivo inválido');
    }
    if (size < 1 || size > 5_242_880) return invalid('sizeBytes', 'Tamanho inválido');

    // Capa e imagens pertencem a um jogo do próprio dev e entram nele já no pedido, como na API.
    const game =
      purpose === 'avatar' ? undefined : mockDb.games.find(({ id }) => id === text(body.gameId));
    if (purpose !== 'avatar') {
      if (!game) return problem(404, 'not_found', 'Recurso não encontrado.');
      if (game.devId !== account.id) return forbidden();
      if (purpose === 'game-image' && mockDb.imageCount(game) >= 3) {
        return problem(409, 'invalid_state', 'O jogo já tem 3 imagens.');
      }
    }

    const item = mockDb.createMedia(account.id, purpose, contentType, game?.id);
    if (game) mockDb.attachGameMedia(game, item);
    return HttpResponse.json(
      {
        mediaId: item.id,
        upload: {
          url: new URL(MOCK_BUCKET_PATH, request.url).href,
          fields: { key: `quarantine/${purpose}/${item.id}`, 'Content-Type': contentType },
        },
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      },
      { status: 201 },
    );
  }),

  http.get(route('/api/v1/media/{id}'), ({ params }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const item = mockDb.media.get(String(params.id));
    if (!item || item.ownerId !== account.id) {
      return problem(404, 'not_found', 'Recurso não encontrado.');
    }
    return HttpResponse.json(mockDb.mediaView(item));
  }),

  http.post(`*${MOCK_BUCKET_PATH}`, async ({ request }) => {
    const parts = await readMultipart(request);
    const key = parts.get('key');
    const file = parts.get('file');
    if (!key || !file) return new HttpResponse(null, { status: 400 });
    // games/{gameId}/{versionId}/{arquivo} é build; o resto é imagem em quarentena.
    const [prefix, gameId = '', versionId = ''] = new TextDecoder().decode(key).split('/');
    const stored =
      prefix === 'games'
        ? mockDb.receiveBuild(gameId, versionId, file.length)
        : mockDb.receiveUpload(new TextDecoder().decode(key).split('/').at(-1) ?? '', file);
    return new HttpResponse(null, { status: stored ? 204 : 403 });
  }),
];

/**
 * Lê um corpo multipart em bytes, campo a campo. Evita `request.formData()`, que nos testes
 * monta o arquivo com o `File` do jsdom e falha; assim o bucket simulado funciona nos dois lados.
 */
async function readMultipart(request: Request) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(request.headers.get('Content-Type') ?? '');
  const parts = new Map<string, Uint8Array>();
  if (!boundary) return parts;

  // Um caractere por byte (não serve o TextDecoder 'latin1', que é windows-1252 e troca
  // bytes como o 0x89 do PNG), então dá para fatiar o texto e voltar aos bytes.
  const bytes = new Uint8Array(await request.arrayBuffer());
  let body = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    body += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  for (const chunk of body.split(`--${boundary[1] ?? boundary[2]}`)) {
    const split = chunk.indexOf('\r\n\r\n');
    if (split === -1) continue;
    const name = /name="([^"]*)"/.exec(chunk.slice(0, split))?.[1];
    const content = chunk.slice(split + 4).replace(/\r\n$/, '');
    if (name)
      parts.set(
        name,
        Uint8Array.from(content, (char) => char.charCodeAt(0)),
      );
  }
  return parts;
}

export const offersHandlers = [
  http.get(route('/api/v1/offers'), ({ request }) => {
    if (!mockDb.offersAvailable) {
      return problem(503, 'offers_unavailable', 'O feed de ofertas está indisponível.');
    }
    const params = new URL(request.url).searchParams;
    const sort = params.get('sort') ?? 'rating';
    const page = Number(params.get('page') ?? 1);
    const pageSize = Number(params.get('pageSize') ?? 20);
    if (sort !== 'rating' && sort !== 'discount') return invalid('sort', 'Ordenação inválida');
    if (!Number.isInteger(page) || page < 1) return invalid('page', 'Página inválida');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      return invalid('pageSize', 'Tamanho de página inválido');
    }

    const sorted = [...mockDb.offers].sort((a, b) =>
      sort === 'discount'
        ? b.savingsPercent - a.savingsPercent || b.dealRating - a.dealRating
        : b.dealRating - a.dealRating,
    );
    const body: OffersPage = {
      items: sorted.slice((page - 1) * pageSize, page * pageSize),
      page,
      pageSize,
      total: sorted.length,
      updatedAt: offersUpdatedAt,
      attribution: 'Dados: CheapShark',
    };
    return HttpResponse.json(body);
  }),

  http.get(route('/api/v1/offers/{steamAppID}'), ({ params }) => {
    const offer = mockDb.offers.find(({ steamAppID }) => steamAppID === params.steamAppID);
    return offer ? HttpResponse.json(offer) : problem(404, 'not_found', 'Recurso não encontrado.');
  }),
];

const GENRES: GameGenre[] = [
  'action',
  'adventure',
  'rpg',
  'strategy',
  'simulation',
  'sports',
  'racing',
  'puzzle',
  'platformer',
  'horror',
  'other',
];

// Mesma regra da API: sem caminho nem caracteres de controle.
// eslint-disable-next-line no-control-regex
const BUILD_NAME = /^[^/:\\\x00-\x1f]+\.(?:apk|zip)$/i;
const MAX_BUILD_BYTES = 104_857_600;

/** Jogo do dev da sessão, ou a resposta de erro (sem sessão, inexistente ou de outro dev). */
function ownGame(id: string): MockGame | Response {
  const account = mockDb.currentAccount();
  if (!account) return unauthenticated();
  const game = mockDb.games.find((item) => item.id === id);
  if (!game) return notFound();
  return game.devId === account.id ? game : forbidden();
}

/** Um .zip vazio (só o registro de fim); basta para o navegador salvar um arquivo. */
const EMPTY_ZIP = new Uint8Array([0x50, 0x4b, 0x05, 0x06, ...new Array<number>(18).fill(0)]);

const slugify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const gamesHandlers = [
  http.get(route('/api/v1/games'), ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = Number(params.get('page') ?? 1);
    const pageSize = Number(params.get('pageSize') ?? 20);
    const genre = params.get('genre') ?? undefined;
    if (!Number.isInteger(page) || page < 1) return invalid('page', 'Página inválida');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      return invalid('pageSize', 'Tamanho de página inválido');
    }
    if (genre !== undefined && !GENRES.includes(genre as GameGenre)) {
      return invalid('genre', 'Gênero inválido');
    }

    const found = mockDb.searchGames(params.get('q') ?? '', genre as GameGenre | undefined);
    return HttpResponse.json({
      items: found
        .slice((page - 1) * pageSize, page * pageSize)
        .map((game) => mockDb.gameSummary(game)),
      page,
      pageSize,
      total: found.length,
    });
  }),

  http.get(route('/api/v1/games/{id}'), ({ params }) => {
    const game = mockDb.visibleGame(String(params.id));
    return game
      ? HttpResponse.json(mockDb.gameDetail(game))
      : problem(404, 'not_found', 'Recurso não encontrado.');
  }),

  http.post(route('/api/v1/games'), async ({ request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    if (!account.roles.includes('dev')) return forbidden();
    const body = await readJson(request);
    const title = text(body.title);
    const description = text(body.description);
    const genre = text(body.genre) as GameGenre;
    if (title.length < 3 || title.length > 80) return invalid('title', 'Título inválido');
    if (description.length > 2000) return invalid('description', 'Descrição longa demais');
    if (!GENRES.includes(genre)) return invalid('genre', 'Gênero inválido');

    const game = mockDb.createGame(account.id, { title, description, genre });
    return HttpResponse.json(mockDb.gameDetail(game), { status: 201 });
  }),

  http.get(route('/api/v1/me/games'), ({ request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    if (!account.roles.includes('dev')) return forbidden();
    const params = new URL(request.url).searchParams;
    const page = Number(params.get('page') ?? 1);
    const pageSize = Number(params.get('pageSize') ?? 20);
    if (!Number.isInteger(page) || page < 1) return invalid('page', 'Página inválida');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      return invalid('pageSize', 'Tamanho de página inválido');
    }
    const games = mockDb.myGames(account.id);
    return HttpResponse.json({
      items: games
        .slice((page - 1) * pageSize, page * pageSize)
        .map((game) => mockDb.gameDetail(game)),
      page,
      pageSize,
      total: games.length,
    });
  }),

  http.patch(route('/api/v1/games/{id}'), async ({ request, params }) => {
    const owned = ownGame(String(params.id));
    if (owned instanceof Response) return owned;
    const body = await readJson(request);
    const changes: Partial<Pick<MockGame, 'title' | 'description' | 'genre'>> = {};
    if (body.title !== undefined) {
      const title = text(body.title);
      if (title.length < 3 || title.length > 80) return invalid('title', 'Título inválido');
      changes.title = title;
    }
    if (body.description !== undefined) {
      const description = text(body.description);
      if (description.length > 2000) return invalid('description', 'Descrição longa demais');
      changes.description = description;
    }
    if (body.genre !== undefined) {
      const genre = text(body.genre) as GameGenre;
      if (!GENRES.includes(genre)) return invalid('genre', 'Gênero inválido');
      changes.genre = genre;
    }
    mockDb.updateGame(owned, changes);
    return HttpResponse.json(mockDb.gameDetail(owned));
  }),

  http.delete(route('/api/v1/games/{id}'), ({ params }) => {
    const owned = ownGame(String(params.id));
    if (owned instanceof Response) return owned;
    mockDb.deleteGame(owned);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(route('/api/v1/games/{id}/versions'), ({ params }) => {
    const owned = ownGame(String(params.id));
    if (owned instanceof Response) return owned;
    return HttpResponse.json(mockDb.versions(owned));
  }),

  http.delete(route('/api/v1/games/{id}/images/{mediaId}'), ({ params }) => {
    const owned = ownGame(String(params.id));
    if (owned instanceof Response) return owned;
    return mockDb.removeGameImage(owned, String(params.mediaId))
      ? new HttpResponse(null, { status: 204 })
      : notFound();
  }),

  http.post(route('/api/v1/games/{id}/versions'), async ({ request, params }) => {
    const owned = ownGame(String(params.id));
    if (owned instanceof Response) return owned;
    const body = await readJson(request);
    const label = text(body.label);
    const notes = text(body.notes);
    const filename = text(body.filename);
    const size = typeof body.sizeBytes === 'number' ? body.sizeBytes : 0;
    if (label.length < 1 || label.length > 20) return invalid('label', 'Rótulo inválido');
    if (notes.length > 1000) return invalid('notes', 'Notas longas demais');
    if (!BUILD_NAME.test(filename)) return invalid('filename', 'Use um arquivo .apk ou .zip');
    if (!Number.isInteger(size) || size < 1 || size > MAX_BUILD_BYTES) {
      return invalid('sizeBytes', 'Tamanho inválido');
    }
    if ((owned.uploads?.versions.length ?? 0) >= 20) {
      return problem(409, 'invalid_state', 'O jogo já tem 20 versões.');
    }

    const version = mockDb.createVersion(owned, { label, notes, filename, sizeBytes: size });
    return HttpResponse.json(
      {
        versionId: version.id,
        upload: {
          url: new URL(MOCK_BUCKET_PATH, request.url).href,
          fields: {
            key: `games/${owned.id}/${version.id}/${filename}`,
            'Content-Type': 'application/octet-stream',
          },
        },
        expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      },
      { status: 201 },
    );
  }),

  http.post(route('/api/v1/games/{id}/versions/{versionId}/complete'), ({ params }) => {
    const owned = ownGame(String(params.id));
    if (owned instanceof Response) return owned;
    const version = mockDb.findVersion(owned, String(params.versionId));
    if (!version) return notFound();
    // Como o HeadObject da API: o arquivo precisa existir com o tamanho declarado.
    if (version.receivedBytes !== version.declaredSize) {
      return problem(409, 'invalid_state', 'O arquivo não chegou ou tem outro tamanho.');
    }
    version.status = 'ready';
    mockDb.refreshGame(owned);
    return HttpResponse.json(mockDb.versionView(version));
  }),

  http.post(route('/api/v1/games/{id}/download'), ({ params }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const game = mockDb.games.find(({ id }) => id === params.id);
    if (!game || game.status !== 'published' || !game.version) {
      return problem(404, 'game_not_available', 'O jogo não está disponível para download.');
    }
    if (!mockDb.inLibrary(account.id, `game:${game.id}`)) {
      return problem(403, 'not_in_library', 'Adicione o jogo à biblioteca para baixar.');
    }

    game.downloadCount += 1;
    return HttpResponse.json({
      // No S3 seria uma URL de leitura de 5 minutos; aqui o próprio arquivo vai na URL.
      url: `data:application/zip;base64,${toBase64(EMPTY_ZIP)}`,
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      filename: `${slugify(game.title)}-${game.version.label}.zip`,
      sizeBytes: game.version.sizeBytes,
    });
  }),
];

const LIBRARY_STATUSES: LibraryStatus[] = ['wishlist', 'owned', 'playing', 'done'];
const ITEM_KEY = /^(?:offer:\d+|game:[^/\s]+)$/;

export const libraryHandlers = [
  http.get(route('/api/v1/library'), ({ request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const params = new URL(request.url).searchParams;
    const page = Number(params.get('page') ?? 1);
    const pageSize = Number(params.get('pageSize') ?? 20);
    const status = params.get('status');
    const kind = params.get('kind');
    if (!Number.isInteger(page) || page < 1) return invalid('page', 'Página inválida');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      return invalid('pageSize', 'Tamanho de página inválido');
    }
    if (status !== null && !LIBRARY_STATUSES.includes(status as LibraryStatus)) {
      return invalid('status', 'Estado inválido');
    }
    if (kind !== null && kind !== 'offer' && kind !== 'game')
      return invalid('kind', 'Tipo inválido');

    // Mais recentes primeiro, pela última mudança (índice {userId, status, updatedAt}).
    const found = mockDb.library
      .filter(
        (entry) =>
          entry.userId === account.id &&
          (!status || entry.status === status) &&
          (!kind || entry.itemKey.startsWith(`${kind}:`)),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return HttpResponse.json({
      items: found
        .slice((page - 1) * pageSize, page * pageSize)
        .map((entry) => mockDb.libraryItem(entry)),
      page,
      pageSize,
      total: found.length,
    });
  }),

  http.put(route('/api/v1/library/items/{itemKey}'), async ({ params, request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const itemKey = String(params.itemKey);
    const status = text((await readJson(request)).status) as LibraryStatus;
    if (!ITEM_KEY.test(itemKey)) return invalid('itemKey', 'Item inválido');
    if (!LIBRARY_STATUSES.includes(status)) return invalid('status', 'Estado inválido');

    const now = new Date().toISOString();
    const existing = mockDb.library.find(
      (entry) => entry.userId === account.id && entry.itemKey === itemKey,
    );
    if (existing) {
      // Mudar o estado vale mesmo com a oferta expirada ou o jogo excluído.
      existing.status = status;
      existing.updatedAt = now;
      return HttpResponse.json(mockDb.libraryItem(existing));
    }

    const target = mockDb.libraryTarget(itemKey);
    if (!target) return problem(404, 'not_found', 'Recurso não encontrado.');
    const entry = { userId: account.id, itemKey, ...target, status, addedAt: now, updatedAt: now };
    mockDb.library.push(entry);
    return HttpResponse.json(mockDb.libraryItem(entry));
  }),

  http.delete(route('/api/v1/library/items/{itemKey}'), ({ params }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    mockDb.library = mockDb.library.filter(
      (entry) => !(entry.userId === account.id && entry.itemKey === params.itemKey),
    );
    return new HttpResponse(null, { status: 204 });
  }),
];

const COMMENT_MAX = 1000;

/** Texto de comentário: obrigatório, até 1000 caracteres depois de tirar os espaços das pontas. */
function commentText(value: JsonBodyType | undefined) {
  const trimmed = text(value).trim();
  if (!trimmed) return { error: invalid('text', 'Escreva o comentário') };
  if (trimmed.length > COMMENT_MAX) return { error: invalid('text', 'Comentário longo demais') };
  return { text: trimmed };
}

export const opinionHandlers = [
  http.get(route('/api/v1/items/{itemKey}/summary'), ({ params }) => {
    const itemKey = String(params.itemKey);
    if (!ITEM_KEY.test(itemKey)) return invalid('itemKey', 'Item inválido');
    const summary = mockDb.itemSummary(itemKey);
    return summary ? HttpResponse.json(summary) : notFound();
  }),

  http.put(route('/api/v1/items/{itemKey}/reaction'), async ({ params, request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const itemKey = String(params.itemKey);
    const value = text((await readJson(request)).value);
    if (!ITEM_KEY.test(itemKey)) return invalid('itemKey', 'Item inválido');
    if (value !== 'like' && value !== 'dislike') return invalid('value', 'Voto inválido');
    if (!mockDb.votesFor(itemKey)) return notFound();
    mockDb.react(account.id, itemKey, value);
    return HttpResponse.json(mockDb.itemSummary(itemKey));
  }),

  http.delete(route('/api/v1/items/{itemKey}/reaction'), ({ params }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const itemKey = String(params.itemKey);
    if (!ITEM_KEY.test(itemKey)) return invalid('itemKey', 'Item inválido');
    if (!mockDb.votesFor(itemKey)) return notFound();
    mockDb.react(account.id, itemKey, null);
    return HttpResponse.json(mockDb.itemSummary(itemKey));
  }),

  http.get(route('/api/v1/items/{itemKey}/comments'), ({ params, request }) => {
    const itemKey = String(params.itemKey);
    const query = new URL(request.url).searchParams;
    const page = Number(query.get('page') ?? 1);
    const pageSize = Number(query.get('pageSize') ?? 20);
    if (!ITEM_KEY.test(itemKey)) return invalid('itemKey', 'Item inválido');
    if (!Number.isInteger(page) || page < 1) return invalid('page', 'Página inválida');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      return invalid('pageSize', 'Tamanho de página inválido');
    }
    if (!mockDb.votesFor(itemKey)) return notFound();

    // Só os principais, do mais novo ao mais antigo; as respostas têm rota própria.
    const found = mockDb.comments
      .filter((comment) => comment.itemKey === itemKey && !comment.parentId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return HttpResponse.json({
      items: found
        .slice((page - 1) * pageSize, page * pageSize)
        .map((comment) => mockDb.commentView(comment)),
      page,
      pageSize,
      total: found.length,
    });
  }),

  http.post(route('/api/v1/items/{itemKey}/comments'), async ({ params, request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const itemKey = String(params.itemKey);
    if (!ITEM_KEY.test(itemKey)) return invalid('itemKey', 'Item inválido');
    const body = commentText((await readJson(request)).text);
    if (body.error) return body.error;
    if (!mockDb.votesFor(itemKey)) return notFound();

    const now = new Date().toISOString();
    const comment = {
      id: mockDb.newCommentId(),
      itemKey,
      userId: account.id,
      text: body.text,
      deleted: false,
      likeCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    mockDb.comments.push(comment);
    return HttpResponse.json(mockDb.commentView(comment), { status: 201 });
  }),

  http.get(route('/api/v1/comments/{id}/replies'), ({ params, request }) => {
    const query = new URL(request.url).searchParams;
    const page = Number(query.get('page') ?? 1);
    const pageSize = Number(query.get('pageSize') ?? 20);
    if (!Number.isInteger(page) || page < 1) return invalid('page', 'Página inválida');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      return invalid('pageSize', 'Tamanho de página inválido');
    }
    const parent = mockDb.comments.find(({ id }) => id === params.id);
    if (!parent) return notFound();

    // Respostas do mais antigo ao mais novo, como uma conversa.
    const found = mockDb.comments
      .filter(({ parentId }) => parentId === parent.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return HttpResponse.json({
      items: found
        .slice((page - 1) * pageSize, page * pageSize)
        .map((comment) => mockDb.commentView(comment)),
      page,
      pageSize,
      total: found.length,
    });
  }),

  http.post(route('/api/v1/comments/{id}/replies'), async ({ params, request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const body = commentText((await readJson(request)).text);
    if (body.error) return body.error;
    const parent = mockDb.comments.find(({ id }) => id === params.id);
    if (!parent || parent.deleted) return notFound();
    if (parent.parentId) {
      return problem(
        409,
        'reply_depth_exceeded',
        'Só dá para responder a um comentário principal.',
      );
    }

    const now = new Date().toISOString();
    const reply = {
      id: mockDb.newCommentId(),
      itemKey: parent.itemKey,
      parentId: parent.id,
      userId: account.id,
      text: body.text,
      deleted: false,
      likeCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    mockDb.comments.push(reply);
    return HttpResponse.json(mockDb.commentView(reply), { status: 201 });
  }),

  ...(['put', 'delete'] as const).map((method) =>
    http[method](route('/api/v1/comments/{id}/like'), ({ params }) => {
      const account = mockDb.currentAccount();
      if (!account) return unauthenticated();
      const comment = mockDb.comments.find(({ id }) => id === params.id);
      if (!comment || comment.deleted) return notFound();
      mockDb.likeComment(comment, account.id, method === 'put');
      return HttpResponse.json(mockDb.commentView(comment));
    }),
  ),

  http.patch(route('/api/v1/comments/{id}'), async ({ params, request }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const comment = mockDb.comments.find(({ id }) => id === params.id);
    if (!comment || comment.deleted) return notFound();
    if (comment.userId !== account.id) {
      return problem(403, 'forbidden', 'Só o autor pode mudar o comentário.');
    }
    const body = commentText((await readJson(request)).text);
    if (body.error) return body.error;
    comment.text = body.text;
    comment.updatedAt = new Date().toISOString();
    return HttpResponse.json(mockDb.commentView(comment));
  }),

  http.delete(route('/api/v1/comments/{id}'), ({ params }) => {
    const account = mockDb.currentAccount();
    if (!account) return unauthenticated();
    const comment = mockDb.comments.find(({ id }) => id === params.id);
    if (!comment || comment.deleted) return notFound();
    if (comment.userId !== account.id) {
      return problem(403, 'forbidden', 'Só o autor pode excluir o comentário.');
    }
    // Com respostas, o comentário fica marcado como removido para manter a conversa.
    if (mockDb.comments.some(({ parentId }) => parentId === comment.id)) {
      comment.deleted = true;
      comment.text = null;
      comment.updatedAt = new Date().toISOString();
    } else {
      mockDb.comments = mockDb.comments.filter(({ id }) => id !== comment.id);
    }
    return new HttpResponse(null, { status: 204 });
  }),
];

/** Rotas do contrato ainda sem simulação respondem como os esboços da API. */
const notImplemented = http.all('/api/*', () =>
  problem(501, 'not_implemented', 'Esta rota ainda não foi implementada.'),
);

export const handlers = [
  ...authHandlers,
  ...profileHandlers,
  ...mediaHandlers,
  ...offersHandlers,
  ...gamesHandlers,
  ...libraryHandlers,
  ...opinionHandlers,
  notImplemented,
];
