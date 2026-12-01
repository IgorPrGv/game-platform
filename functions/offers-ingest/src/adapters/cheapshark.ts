import { setTimeout as sleep } from 'node:timers/promises';

const endpoint = new URL('https://www.cheapshark.com/api/1.0/deals');
endpoint.search = new URLSearchParams({
  storeID: '1',
  pageSize: '30',
  sortBy: 'Deal Rating',
  onSale: '1',
}).toString();

const userAgent = 'game-platform/1.0 (+https://github.com/IgorPrGv/game-platform)';
const retryDelays = [250, 500];

export async function fetchDeals(
  fetcher: typeof fetch = fetch,
  wait: (milliseconds: number) => Promise<unknown> = sleep,
): Promise<Uint8Array> {
  for (let attempt = 0; ; attempt += 1) {
    let response: Response | undefined;
    try {
      response = await fetcher(endpoint, {
        headers: { 'User-Agent': userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) {
        return new Uint8Array(await response.arrayBuffer());
      }
      await response.body?.cancel();
    } catch (error) {
      if (attempt === retryDelays.length) {
        throw new Error('CheapShark request failed', { cause: error });
      }
    }

    if (response && !response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === retryDelays.length) {
        throw new Error(`CheapShark returned HTTP ${response.status}`);
      }
    }

    await wait(retryDelays[attempt]);
  }
}
