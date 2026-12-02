import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { PageTitle } from '@/shared/ui/page-title';
import { Pagination } from '@/shared/ui/pagination';
import { GameCard, GameCardSkeleton } from '../components/GameCard';
import { GenreFilter } from '../components/GenreFilter';
import { genreFromSlug } from '../genres';
import { GAMES_PAGE_SIZE, gamesQuery } from '../hooks/games-queries';

const grid = 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
const SEARCH_DELAY_MS = 300;

/** Busca, gênero e página ficam no endereço (`?q=&genero=&pagina=`); valores estranhos são ignorados. */
function useCatalogParams() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const genre = genreFromSlug(params.get('genero'));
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
    q,
    genre,
    page,
    pageHref: (target: number) => hrefWith({ pagina: target > 1 ? String(target) : undefined }),
    genreHref: (slug?: string) => hrefWith({ genero: slug, pagina: undefined }),
    clearSearchHref: hrefWith({ q: undefined, pagina: undefined }),
    setQuery: (value: string) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set('q', value);
          else next.delete('q');
          next.delete('pagina');
          return next;
        },
        { replace: true },
      ),
  };
}

/** Campo de busca do catálogo; o texto vai para o endereço depois de uma pausa na digitação. */
function CatalogSearch({ q, onSearch }: { q: string; onSearch: (value: string) => void }) {
  const [text, setText] = useState(q);
  const [lastQ, setLastQ] = useState(q);

  // A busca mudou por fora (cabeçalho, voltar, "Limpar busca"): o campo acompanha.
  if (q !== lastQ) {
    setLastQ(q);
    if (q !== text.trim()) setText(q);
  }

  const search = useEffectEvent((value: string) => onSearch(value));
  useEffect(() => {
    const value = text.trim();
    if (value === q) return;
    const timer = setTimeout(() => search(value), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, q]);

  return (
    <form
      role="search"
      aria-label="Catálogo"
      className="relative min-w-0 flex-1"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <Search
        aria-hidden
        className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label="Buscar por título"
        placeholder="Buscar por título..."
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="h-8 pl-8"
      />
    </form>
  );
}

export function CatalogPage() {
  const { q, genre, page, pageHref, genreHref, clearSearchHref, setQuery } = useCatalogParams();
  const games = useQuery(gamesQuery({ q, genre: genre?.value, page }));
  const data = games.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / GAMES_PAGE_SIZE)) : 0;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Catálogo da comunidade</PageTitle>

      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <CatalogSearch q={q} onSearch={setQuery} />
          {data && (
            <p className="hidden text-sm leading-5 whitespace-nowrap text-muted-foreground sm:block">
              {data.total === 1 ? '1 jogo' : `${data.total} jogos`}
            </p>
          )}
        </div>
        <GenreFilter current={genre?.value} hrefFor={genreHref} />
      </div>

      {games.isError && !data ? (
        <div className="flex flex-col items-start gap-4">
          <ErrorAlert>Não foi possível carregar o catálogo.</ErrorAlert>
          <Button variant="outline" size="sm" onClick={() => void games.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : !data ? (
        <div role="status" aria-label="Carregando jogos" className={grid}>
          {Array.from({ length: GAMES_PAGE_SIZE }, (_, index) => (
            <GameCardSkeleton key={index} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed px-4 py-16 text-center">
          {q ? (
            <>
              <p className="text-base leading-6 font-semibold">Nenhum jogo encontrado para “{q}”</p>
              <Button asChild variant="outline" size="sm">
                <Link to={clearSearchHref}>Limpar busca</Link>
              </Button>
            </>
          ) : page > 1 ? (
            <>
              <p className="text-base leading-6 font-semibold">Nenhum jogo nesta página.</p>
              <Button asChild variant="outline" size="sm">
                <Link to={pageHref(1)}>Ir para a primeira página</Link>
              </Button>
            </>
          ) : genre ? (
            <>
              <p className="text-base leading-6 font-semibold">
                Nenhum jogo de {genre.label.toLowerCase()} ainda.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link to={genreHref()}>Ver todos os gêneros</Link>
              </Button>
            </>
          ) : (
            <p className="text-base leading-6 font-semibold">Nenhum jogo publicado ainda.</p>
          )}
        </div>
      ) : (
        <>
          <ul aria-label="Jogos" aria-busy={games.isPlaceholderData} className={grid}>
            {data.items.map((game) => (
              <li key={game.id} className="flex">
                <GameCard game={game} />
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={totalPages} hrefFor={pageHref} />
        </>
      )}
    </div>
  );
}
