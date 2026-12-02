import { Link } from 'react-router';
import type { GameSummary } from '@/shared/api/client';
import { formatCount } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Skeleton } from '@/shared/ui/skeleton';
import { genreLabel } from '../genres';

/** Capa 460 × 215; sem imagem, fica o fundo neutro do Figma. */
export function GameCover({ src, className }: { src?: string; className?: string }) {
  if (!src) return <div className={cn('aspect-[460/215] w-full bg-muted', className)} />;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn('aspect-[460/215] w-full bg-muted object-cover', className)}
    />
  );
}

const downloadsLabel = (count: number) =>
  count === 1 ? '1 download' : `${formatCount(count)} downloads`;

interface GameCardProps {
  game: GameSummary;
  /** Nível do título: `h3` quando a grade fica sob um subtítulo, como no perfil. */
  heading?: 'h2' | 'h3';
}

/**
 * Cartão do catálogo (App/GameCard no Figma); o cartão inteiro leva ao detalhe.
 * A lista do contrato traz só os "Gostei", então o cartão mostra essa contagem em vez da porcentagem.
 */
export function GameCard({ game, heading: Heading = 'h2' }: GameCardProps) {
  return (
    <article className="relative flex w-full flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-shadow focus-within:ring-3 focus-within:ring-ring/50 hover:shadow-sm">
      <GameCover src={game.coverUrl} />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2">
          <Heading className="min-w-0 flex-1 text-sm leading-5 font-semibold">
            <Link to={`/jogos/${game.id}`} className="outline-none after:absolute after:inset-0">
              {game.title}
            </Link>
          </Heading>
          <Badge variant="secondary">{genreLabel(game.genre)}</Badge>
        </div>
        <p className="text-xs leading-4 text-muted-foreground">por @{game.devUsername}</p>
        <p className="text-xs leading-4 text-muted-foreground">
          {game.likes === 1 ? '1 gostou' : `${formatCount(game.likes)} gostaram`} ·{' '}
          {downloadsLabel(game.downloadCount)}
        </p>
        <span
          aria-hidden
          className="mt-auto flex h-7 items-center justify-center rounded-md border bg-background text-xs leading-4 font-medium"
        >
          Ver detalhes
        </span>
      </div>
    </article>
  );
}

export function GameCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-card">
      <Skeleton className="aspect-[460/215] w-full rounded-none" />
      <div className="flex flex-col gap-2 p-4">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-7 w-full" />
      </div>
    </div>
  );
}
