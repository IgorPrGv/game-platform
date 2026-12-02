import { Link, useLocation } from 'react-router';
import type { Game } from '@/shared/api/client';
import { formatBytes, formatCount, formatDate } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { genreLabel } from '../genres';
import { downloadErrorMessage, useGameDownload } from '../hooks/use-game-download';
import { positiveShare, ratingTone, reviewsLabel } from '../rating';

const separator = <hr className="w-full border-border" />;

/** Painel do jogo (Figma T4): título, selos, dev, avaliação e download. */
export function GamePanel({ game }: { game: Game }) {
  const rating = positiveShare(game.likes, game.dislikes);
  const version = game.currentVersion;
  const facts = [
    game.downloadCount === 1 ? '1 download' : `${formatCount(game.downloadCount)} downloads`,
    game.publishedAt && `publicado em ${formatDate(game.publishedAt)}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground lg:row-span-2 lg:self-start">
      <h1 className="text-2xl leading-8 font-bold">{game.title}</h1>
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{genreLabel(game.genre)}</Badge>
        {version && (
          <Badge>
            v{version.label} · {formatBytes(version.sizeBytes)}
          </Badge>
        )}
      </div>
      <Link
        to={`/perfil/${game.dev.username}`}
        className="flex w-fit items-center gap-2 text-sm leading-5 font-medium hover:underline"
      >
        <UserAvatar
          name={game.dev.displayName}
          src={game.dev.avatarUrl}
          className="size-6 text-xs"
        />
        por @{game.dev.username}
      </Link>

      {separator}
      <p className="flex flex-wrap items-baseline gap-2">
        {rating ? (
          <>
            <span className={cn('text-base leading-6 font-semibold', ratingTone(rating.percent))}>
              {rating.percent}% positivas
            </span>
            <span className="text-sm leading-5 text-muted-foreground">
              {reviewsLabel(rating.total)}
            </span>
          </>
        ) : (
          <span className="text-sm leading-5 text-muted-foreground">Ainda sem avaliações</span>
        )}
      </p>
      {separator}

      {version ? (
        <DownloadAction gameId={game.id} label={version.label} />
      ) : (
        <p className="text-sm leading-5 text-muted-foreground">Ainda sem versão para baixar.</p>
      )}
      <p className="text-xs leading-4 text-muted-foreground">{facts.join(' · ')}</p>
    </div>
  );
}

function DownloadAction({ gameId, label }: { gameId: string; label: string }) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const download = useGameDownload(gameId);

  if (!user) {
    return (
      <Button asChild className="h-8 w-full rounded-lg">
        <Link to={`/entrar?${new URLSearchParams({ voltar: pathname })}`}>Entrar para baixar</Link>
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        className="h-8 w-full rounded-lg"
        disabled={download.isPending}
        onClick={() => download.mutate()}
      >
        {download.isPending ? 'Preparando download…' : `Baixar v${label}`}
      </Button>
      {download.isError && <ErrorAlert>{downloadErrorMessage(download.error)}</ErrorAlert>}
      {download.isSuccess && (
        <p role="status" className="text-sm leading-5 text-muted-foreground">
          Download de {download.data.filename} iniciado.
        </p>
      )}
    </div>
  );
}
