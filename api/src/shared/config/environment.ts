import { registerAs } from '@nestjs/config';
import { z } from 'zod';

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_HOST: z.string().trim().min(1).optional(),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    MONGO_URL: z.string().regex(/^mongodb(?:\+srv)?:\/\/\S+$/),
    JWT_SECRET: z.string().min(32).regex(/^\S+$/),
    ORIGIN_SECRET: z.string().regex(/^\S+$/).optional(),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.ORIGIN_SECRET !== undefined, {
    path: ['ORIGIN_SECRET'],
    message: 'Required in production',
  });

export function validateEnvironment(environment: Record<string, unknown>) {
  const result = environmentSchema.safeParse(environment);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Configuração inválida: ${[...new Set(fields)].join(', ')}`);
  }
  return result.data;
}

export const apiConfig = registerAs('api', () => {
  const env = validateEnvironment(process.env);
  return {
    host: env.API_HOST ?? (env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
    port: env.API_PORT,
    mongoUrl: env.MONGO_URL,
    jwtSecret: env.JWT_SECRET,
    originSecret: env.ORIGIN_SECRET,
  };
});
