import { SegmentedNav } from '@/shared/ui/segmented-nav';
import type { OfferSort } from '../hooks/offers-queries';

const options: { sort: OfferSort; label: string; search: string }[] = [
  { sort: 'rating', label: 'Melhores ofertas', search: '' },
  { sort: 'discount', label: 'Maior desconto', search: '?ordem=desconto' },
];

/** Alternância de ordenação das ofertas. */
export function SortTabs({ current }: { current: OfferSort }) {
  return (
    <SegmentedNav
      label="Ordenar ofertas"
      options={options.map(({ sort, label, search }) => ({
        label,
        to: { search },
        active: sort === current,
      }))}
    />
  );
}
