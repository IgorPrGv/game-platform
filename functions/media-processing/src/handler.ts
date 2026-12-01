import { z } from 'zod';
import { createAwsAdapters } from './adapters/aws.ts';
import { processImage } from './adapters/image.ts';
import { readConfig } from './config.ts';
import { processUpload } from './core/process-upload.ts';

const notification = z.object({ Records: z.array(z.unknown()) });
const recordSchema = z.object({
  eventName: z.literal('ObjectCreated:Post'),
  s3: z.object({
    bucket: z.object({ name: z.string() }),
    object: z.object({
      key: z.string(),
      eTag: z
        .string()
        .regex(/^[a-f0-9]+(?:-\d+)?$/i)
        .optional(),
    }),
  }),
});

function decodeKey(key: string) {
  try {
    return decodeURIComponent(key.replaceAll('+', ' '));
  } catch {
    return undefined;
  }
}

export function createHandler(bucket: string, adapters: Parameters<typeof processUpload>[2]) {
  return async (event: unknown) => {
    const parsed = notification.safeParse(event);
    if (!parsed.success) return { ready: 0, rejected: 0, ignored: 0 };
    const counts = { ready: 0, rejected: 0, ignored: 0 };
    for (const raw of parsed.data.Records) {
      const record = recordSchema.safeParse(raw);
      if (!record.success || record.data.s3.bucket.name !== bucket) {
        counts.ignored++;
        continue;
      }

      const { key, eTag } = record.data.s3.object;
      const decoded = decodeKey(key);
      const outcome = decoded
        ? await processUpload(decoded, eTag ? `"${eTag}"` : undefined, adapters)
        : 'ignored';
      counts[outcome]++;
    }
    return counts;
  };
}

let handle: ReturnType<typeof createHandler> | undefined;

export async function handler(event: unknown) {
  if (!handle) {
    const config = readConfig(process.env);
    handle = createHandler(config.S3_BUCKET, { ...createAwsAdapters(config), processImage });
  }
  const started = Date.now();
  try {
    const result = await handle(event);
    console.log(JSON.stringify({ ...result, durationMs: Date.now() - started }));
    return result;
  } catch (error) {
    console.error(
      JSON.stringify({
        durationMs: Date.now() - started,
        error: error instanceof Error ? error.name : 'Unknown media processing error',
      }),
    );
    throw error;
  }
}
