import { z } from 'zod';

/** Mesmos limites do contrato: nome de 1 a 40 caracteres e bio de até 280. */
export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Informe o nome de exibição.')
    .max(40, 'Use até 40 caracteres.'),
  bio: z.string().max(280, 'Use até 280 caracteres.'),
});

export type ProfileValues = z.infer<typeof profileSchema>;
