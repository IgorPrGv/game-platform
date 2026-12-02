import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { PageTitle } from '@/shared/ui/page-title';
import { OfferCard, OfferCardSkeleton } from '../components/OfferCard';
import { Pagination } from '../components/Pagination';
import { SortTabs } from '../components/SortTabs';
import { formatUpdatedAt } from '../format';
import { OFFERS_PAGE_SIZE, offersQuery, type OfferSort } from '../hooks/offers-queries';

const grid = 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

/** Lê a ordenação e a página do endereço; valores estranhos voltam ao padrão. */
function useOffersParams() {
  const [params] = useSearchParams();
  const sort: OfferSort = params.get('ordem') === 'desconto' ? 'discount' : 'rating';
  const requested = Number(params.get('pagina'));
  const page = Number.isInteger(requested) && requested > 1 ? requested : 1;

  const hrefFor = (target: number) => {
    const next = new URLSearchParams(params);
    if (target > 1) next.set('pagina', String(target));
    else next.delete('pagina');
    const search = next.toString();
    return search ? `?${search}` : '?';
  };

  return { sort, page, hrefFor };
}

export function OffersPage() {
  const { sort, page, hrefFor } = useOffersParams();
  const offers = useQuery(offersQuery(sort, page));
  const data = offers.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / OFFERS_PAGE_SIZE)) : 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <PageTitle>Ofertas</PageTitle>
        {data && (
          <p className="text-sm leading-5 text-muted-foreground">
            {formatUpdatedAt(data.updatedAt)}
          </p>
        )}
      </header>

      {offers.isError && !data ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert>Não foi possível carregar as ofertas.</ErrorAlert>
          <Button variant="outline" size="sm" onClick={() => void offers.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <SortTabs current={sort} />
            {data && (
              <p className="ml-auto hidden text-sm leading-5 text-muted-foreground sm:block">
                {data.total === 1 ? '1 oferta' : `${data.total} ofertas`}
              </p>
            )}
          </div>

          {!data ? (
            <div role="status" aria-label="Carregando ofertas" className={grid}>
              {Array.from({ length: OFFERS_PAGE_SIZE }, (_, index) => (
                <OfferCardSkeleton key={index} />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center">
              <p className="text-base font-semibold">Nenhuma oferta nesta página.</p>
              <Button asChild variant="outline" size="sm">
                <Link to={hrefFor(1)}>Ir para a primeira página</Link>
              </Button>
            </div>
          ) : (
            <ul aria-busy={offers.isPlaceholderData} className={grid}>
              {data.items.map((offer) => (
                <li key={offer.steamAppID} className="flex">
                  <OfferCard offer={offer} />
                </li>
              ))}
            </ul>
          )}

          {data && <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />}
        </>
      )}
    </div>
  );
}
