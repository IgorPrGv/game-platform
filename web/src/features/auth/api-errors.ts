import { ApiError } from '@/shared/api/client';

/** Mensagem geral para uma falha da API nas telas de entrada; os erros de campo vêm à parte. */
export function formErrorMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback;
  switch (error.code) {
    case 'invalid_credentials':
      return 'Usuário ou senha inválidos.';
    case 'rate_limited':
      return 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.';
    default:
      return fallback;
  }
}

/** Erros que pertencem a um campo: nome ou e-mail em uso e validação do contrato. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  if (error.code === 'username_taken') return { username: 'Este nome de usuário já está em uso.' };
  if (error.code === 'email_taken') return { email: 'Este e-mail já está em uso.' };
  if (error.code === 'validation_failed') {
    return Object.fromEntries(
      (error.problem?.errors ?? []).map(({ path, message }) => [path, message]),
    );
  }
  return {};
}
