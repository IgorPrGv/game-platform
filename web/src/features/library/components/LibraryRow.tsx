import { Link } from 'react-router';
import { downloadErrorMessage, useGameDownload } from '@/features/games/hooks/use-game-download';
import type { LibraryItem } from '@/shared/api/client';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { libraryErrorMessage, useRemoveFromLibrary } from '../hooks/use-library-mutations';
import { itemHref, statusLabel } from '../statuses';
import { StatusMenu } from './StatusMenu';

const action = 'h-7 rounded-md px-2.5 text-xs leading-4';

/** Linha da biblioteca (App/LibraryItem no Figma): miniatura, tipo, estado e ações. */
export function LibraryRow({ item }: { item: LibraryItem }) {
  const remove = useRemoveFromLibrary();
  const href = itemHref(item);
  const canDownload = item.kind === 'game' && !item.unavailable;

  return (
    <article className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border bg-card p-3 text-card-foreground">
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
        {item.thumbUrl ? (
          <img
            src={item.thumbUrl}
            alt=""
            loading="lazy"
            className="h-14 w-[120px] shrink-0 rounded-md bg-muted object-cover"
          />
        ) : (
          <div className="h-14 w-[120px] shrink-0 rounded-md bg-muted" />
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="truncate text-sm leading-5 font-semibold">
            {item.unavailable ? (
              item.title
            ) : (
              <Link to={href} className="hover:underline">
                {item.title}
              </Link>
            )}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            <Badge>{item.kind === 'game' ? 'Jogo da comunidade' : 'Oferta'}</Badge>
            {item.unavailable && <Badge variant="destructive">Removido pelo desenvolvedor</Badge>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{statusLabel(item.status)}</Badge>
        {canDownload && <DownloadButton gameId={item.refId} title={item.title} />}
        <StatusMenu itemKey={item.itemKey} current={item.status} align="end" removable={false}>
          <Button variant="outline" className={action} aria-label={`Mudar estado de ${item.title}`}>
            Mudar estado
          </Button>
        </StatusMenu>
        <Button
          variant="ghost"
          className={action}
          disabled={remove.isPending}
          aria-label={`Remover ${item.title}`}
          onClick={() => remove.mutate(item.itemKey)}
        >
          Remover
        </Button>
      </div>
      {remove.isError && <ErrorAlert>{libraryErrorMessage(remove.error)}</ErrorAlert>}
    </article>
  );
}

function DownloadButton({ gameId, title }: { gameId: string; title: string }) {
  const download = useGameDownload(gameId);
  return (
    <>
      <Button
        className={action}
        aria-label={`Baixar ${title}`}
        disabled={download.isPending}
        onClick={() => download.mutate()}
      >
        Baixar
      </Button>
      {download.isError && (
        <div className="basis-full">
          <ErrorAlert>{downloadErrorMessage(download.error)}</ErrorAlert>
        </div>
      )}
    </>
  );
}
