import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, isUnauthenticated, unwrap } from '../api/client';
import { sessionKey, sessionQuery } from './session-query';

export function useSession() {
  const { data, isPending, isError, refetch } = useQuery(sessionQuery);
  return { user: data ?? null, isPending, isError, retry: refetch };
}

/**
 * Depois que a API encerrou a sessão: volta às ofertas e descarta os dados do usuário.
 * Sai da página antes de limpar a sessão, para uma rota protegida não levar ao login;
 * `flushSync` garante que a página protegida já saiu da tela quando a sessão é limpa.
 */
export function useLeaveSession() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return async () => {
    await navigate('/', { replace: true, flushSync: true });
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
    queryClient.setQueryData(sessionKey, null);
  };
}

export function useSignOut() {
  const leaveSession = useLeaveSession();

  return useMutation({
    mutationFn: async () => {
      try {
        await unwrap(api.POST('/api/v1/auth/logout'));
      } catch (error) {
        // Sessão já expirada: o resultado para quem usa é o mesmo.
        if (!isUnauthenticated(error)) throw error;
      }
    },
    onSuccess: leaveSession,
  });
}
