import { z } from 'zod';
import { normalizeOffers, type Offer } from './normalize.ts';

const TTL_SECONDS = 24 * 60 * 60;
const PAGE_SIZE = 30;
const dealList = z.array(z.unknown()).max(PAGE_SIZE);

export interface FeedPointer {
  steamAppID: 'META#steam';
  runId: string;
  updatedAt: string;
  itemCount: number;
}

interface IngestDependencies {
  fetchDeals: () => Promise<Uint8Array>;
  archive: (key: string, body: Uint8Array) => Promise<void>;
  publish: (offers: Offer[], pointer: FeedPointer) => Promise<void>;
}

export async function ingestOffers(
  { fetchDeals, archive, publish }: IngestDependencies,
  startedAt: Date,
) {
  const epoch = Math.floor(startedAt.getTime() / 1000);
  const runId = String(epoch);
  const updatedAt = startedAt.toISOString();
  const date = updatedAt.slice(0, 10);
  const hourAndMinute = updatedAt.slice(11, 16).replace(':', '');
  const key = `raw/offers/${date}/${hourAndMinute}.json`;

  const raw = await fetchDeals();
  await archive(key, raw);
  const deals = dealList.parse(JSON.parse(new TextDecoder().decode(raw)));
  const offers = normalizeOffers(deals, runId, epoch + TTL_SECONDS);
  if (offers.length === 0) {
    // An empty answer must not replace the current feed; the previous run stays until its TTL.
    throw new Error('CheapShark returned no Steam offers; keeping the previous feed');
  }
  await publish(offers, { steamAppID: 'META#steam', runId, updatedAt, itemCount: offers.length });

  return { runId, itemsRead: deals.length, itemsWritten: offers.length, archiveKey: key };
}
