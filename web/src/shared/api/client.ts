import createClient from 'openapi-fetch';
import type { components, paths } from './schema';

export type ApiSchemas = components['schemas'];
export type SessionUser = ApiSchemas['SessionUser'];
export type Offer = ApiSchemas['Offer'];
export type OffersPage = ApiSchemas['OffersPage'];
export type Problem = ApiSchemas['Problem'];
export type PublicProfile = ApiSchemas['PublicProfile'];
export type Media = ApiSchemas['Media'];
export type UploadTicket = ApiSchemas['MediaUploadTicket'];
export type Game = ApiSchemas['Game'];
export type GameVersion = ApiSchemas['GameVersion'];
/**
 * Jogo visto pelo dono, com a mídia de cada imagem (`coverMedia` e `imageMedia`) para trocar ou
 * remover. Sem esses campos, a tela só mostra as imagens prontas, sem as ações.
 */
export type OwnGame = Game & { coverMedia?: Media; imageMedia?: Media[] };
export type LibraryItem = ApiSchemas['LibraryItem'];
export type LibraryStatus = LibraryItem['status'];
export type ItemSummary = ApiSchemas['ItemSummary'];
export type Comment = ApiSchemas['Comment'];
export type Reaction = NonNullable<ItemSummary['myReaction']>;
/** Cartão do catálogo: a forma dos itens de `GET /games` e dos jogos do perfil público. */
export type GameSummary = NonNullable<PublicProfile['games']>[number];

/** Cliente tipado pelo contrato. Os caminhos já trazem `/api/v1`; a API fica na mesma origem. */
export const api = createClient<paths>({
  baseUrl: globalThis.location?.origin,
  // Busca o fetch a cada chamada, para que as simulações (MSW) o interceptem também nos testes.
  fetch: (request) => globalThis.fetch(request),
});

/** Falha da API com o corpo `problem+json` do contrato, quando a resposta trouxer um. */
export class ApiError extends Error {
  readonly status: number;
  readonly problem?: Problem;

  constructor(status: number, problem?: Problem) {
    super(problem?.detail ?? `A API respondeu ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }

  get code() {
    return this.problem?.code;
  }
}

function isProblem(body: unknown): body is Problem {
  return typeof body === 'object' && body !== null && 'code' in body && 'status' in body;
}

/** Devolve os dados da resposta ou lança `ApiError` com o problema do contrato. */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok) throw new ApiError(response.status, isProblem(error) ? error : undefined);
  return data as T;
}

export const isUnauthenticated = (error: unknown) =>
  error instanceof ApiError && error.status === 401;
