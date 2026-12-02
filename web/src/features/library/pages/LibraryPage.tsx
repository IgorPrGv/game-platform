import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { cn } from '@/shared/lib/utils';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { PageTitle } from '@/shared/ui/page-title';
import { Pagination } from '@/shared/ui/pagination';
import { SegmentedNav } from '@/shared/ui/segmented-nav';
import { Skeleton } from '@/shared/ui/skeleton';
import { LibraryRow } from '../components/LibraryRow';
import { LIBRARY_PAGE_SIZE, libraryQuery } from '../hooks/library-queries';
import { kindFromSlug, LIBRARY_KINDS, LIBRARY_STATUSES, statusFromSlug } from '../statuses';

/** Estado, tipo e página ficam no endereço (`?estado=&tipo=&pagina=`). */
function useLibraryParams() {
  const [params] = useSearchParams();
  const status = statusFromSlug(params.get('estado'));
  const kind = kindFromSlug(params.get('tipo'));
  const requested = Number(params.get('pagina'));
  const page = Number.isInteger(requested) && requested > 1 ? requested : 1;

  const hrefWith = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const search = next.toString();
    return search ? `?${search}` : '?';
  };

  return {
    status,
    kind,
    page,
    statusHref: (slug?: string) => hrefWith({ estado: slug, pagina: undefined }),
    kindHref: (slug?: string) => hrefWith({ tipo: slug, pagina: undefined }),
    pageHref: (target: number) => hrefWith({ pagina: target > 1 ? String(target) : undefined }),
  };
}

export function LibraryPage() {
  const { status, kind, page, statusHref, kindHref, pageHref } = useLibraryParams();
  const library = useQuery(libraryQuery({ status: status?.value, kind: kind?.value, page }));
  const data = library.data;
  const filtered = !!status || !!kind;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIBRARY_PAGE_SIZE)) : 0;

  const isEmptyLibrary = data && data.total === 0 && !filtered;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Minha biblioteca</PageTitle>

      {!isEmptyLibrary && (
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <SegmentedNav
            label="Estado"
            options={[
              { label: 'Todos', to: statusHref(), active: !status },
              ...LIBRARY_STATUSES.map(({ label, slug, value }) => ({
                label,
                to: statusHref(slug),
                active: status?.value === value,
              })),
            ]}
          />
          <nav aria-label="Tipo" className="flex flex-wrap gap-1 md:ml-auto">
            {[{ label: 'Todos os tipos', slug: undefined }, ...LIBRARY_KINDS].map(
              ({ label, slug }) => {
                const active = kind?.slug === slug;
                return (
                  <Button
                    key={label}
                    asChild
                    variant={active ? 'secondary' : 'ghost'}
                    className="h-7 px-2.5 text-xs leading-4"
                  >
                    <Link to={kindHref(slug)} aria-current={active ? 'page' : undefined}>
                      {label}
                    </Link>
                  </Button>
                );
              },
            )}
          </nav>
        </div>
      )}

      {library.isError && !data ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert>Não foi possível carregar a biblioteca.</ErrorAlert>
          <Button variant="outline" size="sm" onClick={() => void library.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : !data ? (
        <div role="status" aria-label="Carregando biblioteca" className="flex flex-col gap-3">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyLibrary
          filtered={filtered}
          clearHref={filtered ? '?' : undefined}
          firstPageHref={page > 1 ? pageHref(1) : undefined}
        />
      ) : (
        <>
          <ul
            aria-label="Itens da biblioteca"
            aria-busy={library.isPlaceholderData}
            className={cn('flex flex-col gap-3', library.isPlaceholderData && 'opacity-60')}
          >
            {data.items.map((item) => (
              <li key={item.itemKey}>
                <LibraryRow item={item} />
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={totalPages} hrefFor={pageHref} />
        </>
      )}
    </div>
  );
}

interface EmptyLibraryProps {
  filtered: boolean;
  clearHref?: string;
  firstPageHref?: string;
}

/** Biblioteca vazia (Figma T7 · Vazia) ou nenhum item com o filtro escolhido. */
function EmptyLibrary({ filtered, clearHref, firstPageHref }: EmptyLibraryProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed px-4 py-16 text-center">
      {firstPageHref ? (
        <>
          <p className="text-base leading-6 font-semibold">Nenhum item nesta página.</p>
          <Button asChild variant="outline" size="sm">
            <Link to={firstPageHref}>Ir para a primeira página</Link>
          </Button>
        </>
      ) : filtered && clearHref ? (
        <>
          <p className="text-base leading-6 font-semibold">Nenhum item com esse filtro.</p>
          <Button asChild variant="outline" size="sm">
            <Link to={clearHref}>Ver tudo</Link>
          </Button>
        </>
      ) : (
        <>
          <p className="text-base leading-6 font-semibold">Sua biblioteca está vazia</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild size="sm">
              <Link to="/">Ver ofertas</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/jogos">Explorar catálogo</Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
