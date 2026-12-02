import { Link } from 'react-router';
import { cn } from '@/shared/lib/utils';
import { GENRES, type Genre } from '../genres';

interface GenreFilterProps {
  current?: Genre;
  /** Endereço com o gênero escolhido, mantendo a busca e voltando à primeira página. */
  hrefFor: (slug?: string) => string;
}

const chip =
  'flex h-6 shrink-0 items-center rounded-md border px-2 text-xs leading-4 font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

/** "Todos" e um botão por gênero (Figma T3); no celular a fileira rola na horizontal. */
export function GenreFilter({ current, hrefFor }: GenreFilterProps) {
  const options = [{ slug: undefined, label: 'Todos', value: undefined }, ...GENRES];
  return (
    <nav
      aria-label="Gêneros"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {options.map(({ slug, label, value }) => {
        const active = value === current;
        return (
          <Link
            key={label}
            to={hrefFor(slug)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              chip,
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'bg-background hover:bg-accent',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
