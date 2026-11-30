import { z } from 'zod';
import { createAwsAdapters } from './adapters/aws.ts';
import { fetchDeals } from './adapters/cheapshark.ts';
import { readConfig } from './config.ts';
import { ingestOffers } from './core/ingest.ts';

const eventSchema = z.union([
  z.strictObject({ trigger: z.literal('manual') }),
  z.object({ source: z.literal('aws.events'), 'detail-type': z.literal('Scheduled Event') }),
]);

let adapters: ReturnType<typeof createAwsAdapters> | undefined;

export async function handler(event: unknown) {
  const startedAt = new Date();
  const runId = String(Math.floor(startedAt.getTime() / 1000));
  try {
    eventSchema.parse(event);
    adapters ??= createAwsAdapters(readConfig(process.env));
    const result = await ingestOffers({ fetchDeals, ...adapters }, startedAt);
    console.log(JSON.stringify({ ...result, durationMs: Date.now() - startedAt.getTime() }));
    return result;
  } catch (error) {
    console.error(
      JSON.stringify({
        runId,
        durationMs: Date.now() - startedAt.getTime(),
        error: error instanceof Error ? error.message : 'Unknown ingestion error',
      }),
    );
    throw error;
  }
}
