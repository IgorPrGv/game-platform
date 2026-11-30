import { z } from 'zod';

const decimal = z
  .string()
  .regex(/^\d+(?:\.\d+)?$/)
  .transform(Number)
  .pipe(z.number());
const integer = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int());
const count = z.number().int().nonnegative();

const steamId = z.object({ steamAppID: z.string().regex(/^[1-9]\d*$/) });
const steamDeal = steamId.extend({
  title: z.string().min(1),
  salePrice: decimal,
  normalPrice: decimal,
  savings: decimal,
  metacriticScore: integer,
  steamRatingText: z.string().nullable(),
  steamRatingPercent: integer,
  steamRatingCount: integer,
  dealRating: decimal,
  thumb: z.string(),
  dealID: z.string().min(1),
  lastChange: count,
});

function toOffer(deal: z.infer<typeof steamDeal>, runId: string, expiresAt: number) {
  return {
    steamAppID: deal.steamAppID,
    feed: 'steam',
    title: deal.title,
    salePrice: deal.salePrice,
    normalPrice: deal.normalPrice,
    savings: deal.savings,
    ...(deal.metacriticScore > 0 && { metacriticScore: deal.metacriticScore }),
    steamRatingText: deal.steamRatingText ?? '',
    steamRatingPercent: deal.steamRatingPercent,
    steamRatingCount: deal.steamRatingCount,
    dealRating: deal.dealRating,
    thumb: deal.thumb,
    imageUrl: `https://cdn.cloudflare.steamstatic.com/steam/apps/${deal.steamAppID}/header.jpg`,
    dealID: deal.dealID,
    lastChange: deal.lastChange,
    runId,
    expiresAt,
  };
}

export type Offer = ReturnType<typeof toOffer>;

export function normalizeOffers(deals: unknown[], runId: string, expiresAt: number): Offer[] {
  const offers = new Map<string, Offer>();
  for (const record of deals) {
    if (!steamId.safeParse(record).success) continue;

    const parsed = steamDeal.safeParse(record);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
      throw new Error(`Invalid Steam deal fields: ${fields}`);
    }

    const offer = toOffer(parsed.data, runId, expiresAt);
    const previous = offers.get(offer.steamAppID);
    if (!previous || offer.dealRating > previous.dealRating) {
      offers.set(offer.steamAppID, offer);
    }
  }
  return [...offers.values()];
}
