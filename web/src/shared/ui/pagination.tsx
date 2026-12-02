import { Link } from 'react-router';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

interface PaginationProps {
  page: number;
  totalPages: number;
  /** Endereço de uma página, mantendo os outros filtros. */
  hrefFor: (page: number) => string;
}

const itemClass = 'h-7 rounded-md px-2.5 text-xs leading-4';

/** Anterior, números e Próxima no desktop; "1 de 4" no celular (Figma T1, T3 e M1). */
export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav aria-label="Páginas" className="flex items-center justify-center gap-1">
      <PageStep label="Anterior" to={page > 1 ? hrefFor(page - 1) : undefined} />
      <span className="px-2 text-xs leading-4 md:hidden">
        {page} de {totalPages}
      </span>
      {pages.map((number) => (
        <Button
          key={number}
          asChild
          variant={number === page ? 'outline' : 'ghost'}
          className={cn(itemClass, 'hidden md:inline-flex')}
        >
          <Link
            to={hrefFor(number)}
            aria-label={`Página ${number}`}
            aria-current={number === page ? 'page' : undefined}
          >
            {number}
          </Link>
        </Button>
      ))}
      <PageStep label="Próxima" to={page < totalPages ? hrefFor(page + 1) : undefined} />
    </nav>
  );
}

function PageStep({ label, to }: { label: string; to?: string }) {
  // No celular os passos têm borda; no desktop ficam leves, ao lado dos números.
  const className = cn(itemClass, 'border md:border-transparent');
  if (!to) {
    return (
      <Button variant="ghost" className={className} disabled>
        {label}
      </Button>
    );
  }
  return (
    <Button asChild variant="ghost" className={className}>
      <Link to={to}>{label}</Link>
    </Button>
  );
}
