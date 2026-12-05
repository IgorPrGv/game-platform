import { Link, useLocation } from 'react-router';
import type { Game } from '@/shared/api/client';
import { formatBytes, formatCount, formatDate } from '@/shared/lib/format';
import { useDocumentTitle } from '@/shared/lib/use-document-title';
import { cn } from '@/shared/lib/utils';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { StatusMenu } from '@/features/library/components/StatusMenu';
import { ReactionButtons } from '@/features/opinions/components/ReactionButtons';
import { useLibraryEntry } from '@/features/library/hooks/library-queries';
import { itemKeyFor, statusLabel } from '@/features/library/statuses';
import { genreLabel } from '../genres';
import { isPublished } from '../published';
import { downloadErrorMessage, useGameDownload } from '../hooks/use-game-download';
import { positiveShare, ratingTone, reviewsLabel } from '../rating';

const separator = <hr className="w-full border-border" />;

/** Painel do jogo (Figma T4): título, selos, dev, avaliação, reações, biblioteca e download. */
export function GamePanel({ game }: { game: Game }) {
  useDocumentTitle(game.title);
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
      {isPublished(game) && (
        <ReactionButtons itemKey={itemKeyFor('game', game.id)} layout="panel" />
      )}
      {separator}

      <GameActions game={game} />
      <p className="text-xs leading-4 text-muted-foreground">{facts.join(' · ')}</p>
    </div>
  );
}

const fullWidth = 'h-8 w-full rounded-lg';
const noVersion = (
  <p className="text-sm leading-5 text-muted-foreground">Ainda sem versão para baixar.</p>
);

/**
 * Biblioteca e download: sem sessão, entrar; fora da biblioteca, adicionar;
 * na biblioteca, o estado, "Baixar" e "Mudar estado" (RF-JOG-10 exige o jogo na biblioteca).
 */
function GameActions({ game }: { game: Game }) {
  const { user } = useSession();
  const { pathname } = useLocation();
  const itemKey = itemKeyFor('game', game.id);
  const { entry, isLoading } = useLibraryEntry(itemKey);
  const version = game.currentVersion;

  if (!user) {
    if (!version) return noVersion;
    return (
      <Button asChild className={fullWidth}>
        <Link to={`/entrar?${new URLSearchParams({ voltar: pathname })}`}>Entrar para baixar</Link>
      </Button>
    );
  }

  if (isLoading) return <Skeleton className="h-8 w-full rounded-lg" />;

  if (!entry) {
    // O dono vê o próprio jogo em análise, que ainda não pode entrar em bibliotecas.
    return isPublished(game) ? (
      <StatusMenu itemKey={itemKey}>
        <Button className={fullWidth}>Adicionar à biblioteca</Button>
      </StatusMenu>
    ) : (
      noVersion
    );
  }

  return (
    <>
      <p className="flex items-center gap-2 text-sm leading-5 text-muted-foreground">
        Na sua biblioteca:
        <Badge variant="primary">{statusLabel(entry.status)}</Badge>
      </p>
      {version ? <DownloadAction gameId={game.id} label={version.label} /> : noVersion}
      <StatusMenu itemKey={itemKey} current={entry.status}>
        <Button variant="outline" className={fullWidth}>
          Mudar estado
        </Button>
      </StatusMenu>
    </>
  );
}

function DownloadAction({ gameId, label }: { gameId: string; label: string }) {
  const download = useGameDownload(gameId);

  return (
    <div className="flex flex-col gap-2">
      <Button className={fullWidth} disabled={download.isPending} onClick={() => download.mutate()}>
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
