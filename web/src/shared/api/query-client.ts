import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isUnauthenticated } from './client';
import { sessionKey } from '../session/session-query';

/**
 * Um 401 em qualquer chamada significa que a sessão expirou: a sessão vira visitante
 * e as rotas protegidas levam ao login.
 */
export function createQueryClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: expireSessionOn401 }),
    mutationCache: new MutationCache({ onError: expireSessionOn401 }),
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        refetchOnWindowFocus: false,
        retry: (failures, error) => !isUnauthenticated(error) && failures < 2,
      },
    },
  });

  function expireSessionOn401(error: unknown) {
    if (isUnauthenticated(error)) client.setQueryData(sessionKey, null);
  }

  return client;
}
