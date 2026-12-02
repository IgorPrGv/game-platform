import { Link } from 'react-router';
import { cn } from '@/shared/lib/utils';
import type { OfferSort } from '../hooks/offers-queries';

const options: { sort: OfferSort; label: string; search: string }[] = [
  { sort: 'rating', label: 'Melhores ofertas', search: '' },
  { sort: 'discount', label: 'Maior desconto', search: '?ordem=desconto' },
];

/** Alternância de ordenação; cada opção é um link, então a escolha fica no endereço. */
export function SortTabs({ current }: { current: OfferSort }) {
  return (
    <nav aria-label="Ordenar ofertas" className="flex w-full rounded-lg bg-muted p-[3px] sm:w-auto">
      {options.map(({ sort, label, search }) => {
        const active = sort === current;
        return (
          <Link
            key={sort}
            to={{ search }}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-[25px] flex-1 items-center justify-center rounded-md px-2.5 text-sm leading-5 font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-none',
              active
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
