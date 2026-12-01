import { setTimeout as sleep } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/errors/domain-error.js';
import { OffersReader, type FeedPointer, type StoredOffer } from '../domain/offers-reader.js';

const SNAPSHOT_RETRY_DELAYS = [25, 75];
const FEED_TTL_SECONDS = 86_400;
const attribution = 'Dados: CheapShark' as const;

function currentEpoch() {
  return Math.floor(Date.now() / 1000);
}

function isCurrent(pointer: FeedPointer | undefined, now: number): pointer is FeedPointer {
  return !!pointer && Number(pointer.runId) + FEED_TTL_SECONDS > now;
}

function toOffer(offer: StoredOffer) {
  return {
    steamAppID: offer.steamAppID,
    title: offer.title,
    currency: 'USD' as const,
    salePrice: offer.salePrice,
    normalPrice: offer.normalPrice,
    savingsPercent: offer.savings,
    ...(offer.metacriticScore && { metacriticScore: offer.metacriticScore }),
    steamRating: {
      text: offer.steamRatingText,
      percent: offer.steamRatingPercent,
      count: offer.steamRatingCount,
    },
    dealRating: offer.dealRating,
    imageUrl: offer.imageUrl,
    thumbUrl: offer.thumb || offer.imageUrl,
    // CheapShark already encodes dealID in its response. Preserve it in the redirect URL.
    storeUrl: `https://www.cheapshark.com/redirect?dealID=${offer.dealID}`,
    lastChange: new Date(offer.lastChange * 1000).toISOString(),
  };
}

@Injectable()
export class OffersService {
  constructor(private readonly reader: OffersReader) {}

  async list({
    sort,
    page,
    pageSize,
  }: {
    sort: 'rating' | 'discount';
    page: number;
    pageSize: number;
  }) {
    const { pointer, offers } = await this.readCompleteFeed();
    offers.sort((left, right) => {
      const byRating = right.dealRating - left.dealRating;
      const byDiscount = right.savings - left.savings;
      return (
        (sort === 'discount' ? byDiscount || byRating : byRating) ||
        left.steamAppID.localeCompare(right.steamAppID)
      );
    });
    const offset = (page - 1) * pageSize;
    return {
      items: offers.slice(offset, offset + pageSize).map(toOffer),
      page,
      pageSize,
      total: offers.length,
      updatedAt: pointer.updatedAt,
      attribution,
    };
  }

  async get(steamAppID: string) {
    const { pointer, offer } = await this.reader.getOfferSnapshot(steamAppID);
    const now = currentEpoch();
    if (
      !isCurrent(pointer, now) ||
      !offer ||
      offer.runId !== pointer.runId ||
      offer.expiresAt <= now
    ) {
      throw new DomainError('NotFound');
    }
    return toOffer(offer);
  }

  private async readCompleteFeed() {
    // The base table pointer is updated atomically with the offers, but the index can lag.
    for (let attempt = 0; ; attempt++) {
      const pointer = await this.reader.getPointer();
      if (!isCurrent(pointer, currentEpoch())) break;
      const rows = await this.reader.listByRun(pointer.runId);
      const latest = await this.reader.getPointer();
      const now = currentEpoch();
      const offers = rows.filter((row) => row.runId === pointer.runId && row.expiresAt > now);
      if (
        isCurrent(latest, now) &&
        latest.runId === pointer.runId &&
        offers.length === pointer.itemCount
      ) {
        return { pointer, offers };
      }
      if (attempt === SNAPSHOT_RETRY_DELAYS.length) break;
      await sleep(SNAPSHOT_RETRY_DELAYS[attempt]);
    }
    throw new DomainError('Unavailable', 'offers_unavailable');
  }
}
