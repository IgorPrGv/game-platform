import { z } from 'zod';

/** Mesmas regras do contrato (`POST /auth/register` e `POST /auth/login`), com mensagens em português. */
export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,20}$/, 'Use de 3 a 20 letras, números ou _.'),
  email: z
    .string()
    .trim()
    .max(254, 'E-mail longo demais.')
    .pipe(z.email('Informe um e-mail válido.')),
  password: z
    .string()
    .min(8, 'A senha precisa de pelo menos 8 caracteres.')
    .max(72, 'A senha pode ter no máximo 72 caracteres.'),
  asDev: z.boolean(),
});

export const loginSchema = z.object({
  login: z.string().trim().min(1, 'Informe o usuário ou o e-mail.').max(254),
  password: z.string().min(1, 'Informe a senha.').max(72),
});

export type RegisterForm = z.infer<typeof registerSchema>;
export type LoginForm = z.infer<typeof loginSchema>;

/** Volta para a página pedida antes do login, só se for um caminho deste site. */
export function safeReturnPath(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/';
}
