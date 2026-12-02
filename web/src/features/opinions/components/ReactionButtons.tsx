import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router';
import type { Reaction } from '@/shared/api/client';
import { formatCount } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { itemSummaryQuery } from '../hooks/opinion-queries';
import { opinionErrorMessage, useReaction } from '../hooks/use-opinion-mutations';

const OPTIONS: { value: Reaction; label: string }[] = [
  { value: 'like', label: 'Gostei' },
  { value: 'dislike', label: 'Não gostei' },
];

interface ReactionButtonsProps {
  itemKey: string;
  /** `panel`: dois botões que dividem a largura do painel do jogo (T4); `inline`: na fileira de ações da oferta (T2). */
  layout: 'panel' | 'inline';
}

/** "Gostei" e "Não gostei" com as contagens; o voto de quem está logado fica destacado. */
export function ReactionButtons({ itemKey, layout }: ReactionButtonsProps) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const summary = useQuery(itemSummaryQuery(itemKey));
  const react = useReaction(itemKey);
  const panel = layout === 'panel';
  const size = panel ? 'h-7 flex-1 rounded-md px-2.5 text-xs leading-4' : 'rounded-lg px-2.5';

  if (summary.isPending) {
    return (
      <div className={cn('flex gap-2', panel && 'w-full')}>
        <Skeleton className={cn('h-7 rounded-md', panel ? 'flex-1' : 'w-20')} />
        <Skeleton className={cn('h-7 rounded-md', panel ? 'flex-1' : 'w-24')} />
      </div>
    );
  }
  if (summary.isError) return <ErrorAlert>Não foi possível carregar as reações.</ErrorAlert>;

  const mine = summary.data.myReaction;
  const counts = { like: summary.data.likes, dislike: summary.data.dislikes };

  return (
    <>
      <div className={cn('flex gap-2', panel && 'w-full')}>
        {OPTIONS.map(({ value, label }) => {
          const text = `${label} · ${formatCount(counts[value])}`;
          const active = mine === value;
          const variant = active ? 'secondary' : panel ? 'outline' : 'ghost';

          if (!user) {
            return (
              <Button key={value} asChild variant={variant} size="sm" className={size}>
                <Link to={`/entrar?${new URLSearchParams({ voltar: pathname })}`}>{text}</Link>
              </Button>
            );
          }
          return (
            <Button
              key={value}
              variant={variant}
              size="sm"
              className={size}
              aria-pressed={active}
              disabled={react.isPending}
              onClick={() => react.mutate(active ? null : value)}
            >
              {text}
            </Button>
          );
        })}
      </div>
      {react.isError && (
        <ErrorAlert>{opinionErrorMessage(react.error, 'registrar o voto')}</ErrorAlert>
      )}
    </>
  );
}
