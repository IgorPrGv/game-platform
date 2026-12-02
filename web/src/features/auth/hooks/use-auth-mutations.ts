import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, unwrap, type SessionUser } from '@/shared/api/client';
import { sessionKey } from '@/shared/session/session-query';
import type { LoginForm, RegisterForm } from '../schemas';

/** Guarda o usuário devolvido pela API como a sessão atual, sem nova chamada a `/auth/me`. */
function useStartSession() {
  const queryClient = useQueryClient();
  return (user: SessionUser) => queryClient.setQueryData(sessionKey, user);
}

export function useLogin() {
  const startSession = useStartSession();
  return useMutation({
    mutationFn: (body: LoginForm) => unwrap(api.POST('/api/v1/auth/login', { body })),
    onSuccess: startSession,
  });
}

export function useRegister() {
  const startSession = useStartSession();
  return useMutation({
    mutationFn: (body: RegisterForm) => unwrap(api.POST('/api/v1/auth/register', { body })),
    onSuccess: startSession,
  });
}
