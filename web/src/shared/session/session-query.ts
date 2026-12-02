import { queryOptions } from '@tanstack/react-query';
import { api, isUnauthenticated, unwrap, type SessionUser } from '../api/client';

export const sessionKey = ['session'] as const;

/** `GET /auth/me`: o usuário da sessão, ou `null` para visitante. */
export const sessionQuery = queryOptions({
  queryKey: sessionKey,
  queryFn: async (): Promise<SessionUser | null> => {
    try {
      return await unwrap(api.GET('/api/v1/auth/me'));
    } catch (error) {
      if (isUnauthenticated(error)) return null;
      throw error;
    }
  },
  staleTime: 5 * 60_000,
});

export const isDeveloper = (user: SessionUser) => user.roles.includes('dev');

/** Caminho do login que, depois de entrar, volta para a página pedida. */
export function loginPath(from: string) {
  return from === '/' ? '/entrar' : `/entrar?voltar=${encodeURIComponent(from)}`;
}
