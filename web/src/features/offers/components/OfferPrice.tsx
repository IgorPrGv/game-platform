import type { Offer } from '@/shared/api/client';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { formatDiscount, formatPrice } from '../format';

/** Desconto, preço normal riscado e preço atual. `large` é a versão do detalhe. */
export function OfferPrice({ offer, large = false }: { offer: Offer; large?: boolean }) {
  return (
    <p className={cn('flex flex-wrap items-center', large ? 'gap-3' : 'gap-2')}>
      <Badge variant="success">{formatDiscount(offer.savingsPercent)}</Badge>
      <span className="sr-only">Preço normal:</span>
      <s
        className={cn('text-muted-foreground', large ? 'text-base leading-6' : 'text-sm leading-5')}
      >
        {formatPrice(offer.normalPrice)}
      </s>
      <span className="sr-only">Preço com desconto:</span>
      <span className={cn('font-bold', large ? 'text-3xl leading-9' : 'text-base leading-6')}>
        {formatPrice(offer.salePrice)}
      </span>
    </p>
  );
}
