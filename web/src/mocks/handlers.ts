import { http, HttpResponse, type JsonBodyType } from 'msw';
import type { OffersPage, Problem } from '@/shared/api/client';
import type { paths } from '@/shared/api/schema';
import { offersUpdatedAt } from './data';
import { mockDb } from './db';

/** Caminho do contrato no formato do MSW: só aceita rotas que existem no `openapi.json`. */
const route = (path: keyof paths) => path.replace(/\{(\w+)\}/g, ':$1');

const titles: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthorized',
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

/** Rotas do contrato ainda sem simulação respondem como os esboços da API. */
const notImplemented = http.all('/api/*', () =>
  problem(501, 'not_implemented', 'Esta rota ainda não foi implementada.'),
);

export const handlers = [...authHandlers, ...offersHandlers, notImplemented];
