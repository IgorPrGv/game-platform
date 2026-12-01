export interface StoredOffer {
  steamAppID: string;
  runId: string;
  expiresAt: number;
  title: string;
  salePrice: number;
  normalPrice: number;
  savings: number;
  metacriticScore?: number;
  steamRatingText: string;
  steamRatingPercent: number;
  steamRatingCount: number;
  dealRating: number;
  imageUrl: string;
  thumb: string;
  dealID: string;
  lastChange: number;
}

export interface FeedPointer {
  runId: string;
  updatedAt: string;
  itemCount: number;
}

export abstract class OffersReader {
  abstract getPointer(): Promise<FeedPointer | undefined>;
  abstract listByRun(runId: string): Promise<StoredOffer[]>;
  abstract getOfferSnapshot(steamAppID: string): Promise<{
    pointer?: FeedPointer;
    offer?: StoredOffer;
  }>;
}
