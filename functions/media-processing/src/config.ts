import { z } from 'zod';

const endpoint = z.url({ protocol: /^https?$/ });
const schema = z.object({
  AWS_REGION: z.string().trim().min(1),
  S3_BUCKET: z.string().trim().min(1),
  S3_ENDPOINT: endpoint.optional(),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false'),
  SQS_ENDPOINT: endpoint.optional(),
  SQS_QUEUE_URL: endpoint,
});

export function readConfig(env: NodeJS.ProcessEnv) {
  const settings = schema.safeParse(env);
  if (!settings.success) {
    const fields = settings.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid media-processing configuration: ${fields}`);
  }

  return settings.data;
}

export type Config = ReturnType<typeof readConfig>;
