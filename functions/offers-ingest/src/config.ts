import { z } from 'zod';

const httpEndpoint = z.url({ protocol: /^https?$/ });

const schema = z.object({
  AWS_REGION: z.string().trim().min(1),
  S3_BUCKET: z.string().trim().min(1),
  S3_ENDPOINT: httpEndpoint.optional(),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false'),
  DYNAMODB_TABLE: z.string().trim().min(1),
  DYNAMODB_ENDPOINT: httpEndpoint.optional(),
});

export function readConfig(env: NodeJS.ProcessEnv) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid offers-ingest configuration: ${fields}`);
  }
  return result.data;
}

export type Config = ReturnType<typeof readConfig>;
