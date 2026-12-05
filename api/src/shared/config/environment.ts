import { registerAs } from '@nestjs/config';
import { z } from 'zod';

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_HOST: z.string().trim().min(1).optional(),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    AWS_REGION: z.string().trim().min(1).default('us-east-1'),
    AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
    AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    AWS_SESSION_TOKEN: z.string().min(1).optional(),
    DYNAMODB_TABLE: z.string().trim().min(1).default('offers'),
    DYNAMODB_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
    S3_BUCKET: z.string().trim().min(1).default('app-data'),
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
    S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).optional(),
    SQS_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
    SQS_QUEUE_URL: z.url({ protocol: /^https?$/ }).optional(),
    MEDIA_WORKER_ENABLED: z.enum(['true', 'false']).optional(),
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
    awsRegion: env.AWS_REGION,
    dynamoTable: env.DYNAMODB_TABLE,
    dynamoEndpoint: env.DYNAMODB_ENDPOINT,
    s3Bucket: env.S3_BUCKET,
    s3Endpoint: env.S3_ENDPOINT,
    s3ForcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
    sqsEndpoint: env.SQS_ENDPOINT,
    sqsQueueUrl: env.SQS_QUEUE_URL,
    mediaWorkerEnabled: env.MEDIA_WORKER_ENABLED
      ? env.MEDIA_WORKER_ENABLED === 'true'
      : env.NODE_ENV !== 'test',
    originSecret: env.ORIGIN_SECRET,
  };
});
