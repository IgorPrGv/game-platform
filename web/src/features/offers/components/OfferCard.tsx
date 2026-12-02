import { Link } from 'react-router';
import type { Offer } from '@/shared/api/client';
import { Skeleton } from '@/shared/ui/skeleton';
import { ratingSummary } from '../format';
import { OfferPrice } from './OfferPrice';

/** Cartão da grade de ofertas (App/OfferCard no Figma); o cartão inteiro leva ao detalhe. */
export function OfferCard({ offer }: { offer: Offer }) {
  return (
    <article className="relative flex w-full flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-shadow focus-within:ring-3 focus-within:ring-ring/50 hover:shadow-sm">
      <img
        src={offer.imageUrl}
        alt=""
        loading="lazy"
        className="aspect-[460/215] w-full bg-muted object-cover"
      />
      <div className="flex flex-col gap-2 p-4">
        <h2 className="text-sm leading-5 font-semibold">
          <Link
            to={`/ofertas/${offer.steamAppID}`}
            className="outline-none after:absolute after:inset-0"
          >
            {offer.title}
          </Link>
        </h2>
        <p className="text-xs leading-4 text-muted-foreground">{ratingSummary(offer)}</p>
        <OfferPrice offer={offer} />
      </div>
    </article>
  );
}

export function OfferCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-card">
      <Skeleton className="aspect-[460/215] w-full rounded-none" />
      <div className="flex flex-col gap-2 p-4">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  );
}
