import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type ReactNode } from 'react';
import type { Media, OwnGame } from '@/shared/api/client';
import { checkImageFile, IMAGE_TYPES, MediaRejected, rejectMessage } from '@/shared/api/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { removeGameImage, sendGameImage } from '../game-uploads';
import { MAX_GAME_IMAGES } from '../hooks/use-game-publisher';

const tileAction = 'h-6 rounded-md px-2 text-xs leading-4';

/** O que pede um arquivo: trocar a capa, trocar uma imagem ou adicionar uma. */
type Target = { kind: 'cover' } | { kind: 'replace'; mediaId: string } | { kind: 'add' };

interface Tile {
  key: string;
  label: string;
  src?: string;
  media?: Media;
}

/**
 * Capa e imagens do jogo (Figma T11). A capa troca com um envio novo; cada imagem troca ou sai,
 * desde que a API mande os ids (`imageMedia`). Toda mudança recarrega o jogo.
 */
export function GameArtEditor({ game }: { game: OwnGame }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<Target>({ kind: 'add' });
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState<string>();

  const cover: Tile = {
    key: 'cover',
    label: 'Capa',
    src: mediaSrc(game.coverMedia) ?? game.coverUrl,
    media: game.coverMedia,
  };
  const images: Tile[] = game.imageMedia
    ? game.imageMedia.map((media, index) => ({
        key: media.id,
        label: `Imagem ${index + 1}`,
        src: mediaSrc(media),
        media,
      }))
    : game.imageUrls.map((src, index) => ({ key: src, label: `Imagem ${index + 1}`, src }));
  const canEditImages = !!game.imageMedia;

  async function run(key: string, action: () => Promise<unknown>, failure: string) {
    setBusy(key);
    setError(undefined);
    try {
      await action();
    } catch (problem) {
      // A imagem recusada aparece no próprio quadro, com o motivo.
      if (!(problem instanceof MediaRejected)) setError(failure);
    } finally {
      setBusy(undefined);
      await queryClient.invalidateQueries({ queryKey: ['games'] });
    }
  }

  function pick(next: Target) {
    target.current = next;
    input.current?.click();
  }

  function onFile(file: File) {
    const problem = checkImageFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    const chosen = target.current;
    if (chosen.kind === 'cover') {
      void run(
        'cover',
        () => sendGameImage(game.id, file, 'game-cover'),
        'Não foi possível enviar a capa.',
      );
    } else if (chosen.kind === 'replace') {
      void run(
        chosen.mediaId,
        async () => {
          await removeGameImage(game.id, chosen.mediaId);
          await sendGameImage(game.id, file, 'game-image');
        },
        'Não foi possível trocar a imagem.',
      );
    } else {
      void run(
        'add',
        () => sendGameImage(game.id, file, 'game-image'),
        'Não foi possível enviar a imagem.',
      );
    }
  }

  return (
    <div role="group" aria-labelledby="capa-imagens" className="flex w-full flex-col gap-2">
      <p id="capa-imagens" className="text-sm leading-5 font-medium">
        Capa e imagens
      </p>
      <ul aria-label="Capa e imagens do jogo" className="flex flex-wrap items-start gap-3">
        <ArtTile tile={cover} sending={busy === 'cover'}>
          <Button
            type="button"
            variant="ghost"
            className={tileAction}
            disabled={!!busy}
            aria-label="Trocar capa"
            onClick={() => pick({ kind: 'cover' })}
          >
            Trocar
          </Button>
        </ArtTile>
        {images.map((tile) => (
          <ArtTile key={tile.key} tile={tile} sending={busy === tile.key}>
            {canEditImages && (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  className={tileAction}
                  disabled={!!busy}
                  aria-label={`Trocar ${tile.label.toLowerCase()}`}
                  onClick={() => pick({ kind: 'replace', mediaId: tile.key })}
                >
                  Trocar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className={tileAction}
                  disabled={!!busy}
                  aria-label={`Remover ${tile.label.toLowerCase()}`}
                  onClick={() =>
                    void run(
                      tile.key,
                      () => removeGameImage(game.id, tile.key),
                      'Não foi possível remover a imagem.',
                    )
                  }
                >
                  Remover
                </Button>
              </>
            )}
          </ArtTile>
        ))}
        {busy === 'add' && <ArtTile tile={{ key: 'add', label: 'Nova imagem' }} sending />}
        {canEditImages && busy !== 'add' && images.length < MAX_GAME_IMAGES && (
          <li>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => pick({ kind: 'add' })}
              className="flex h-[84px] w-[150px] items-center justify-center rounded-md border border-dashed text-sm leading-5 font-medium text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
            >
              + Adicionar
            </button>
          </li>
        )}
      </ul>
      {error && (
        <p role="alert" className="text-sm leading-5 text-destructive">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        aria-label="Arquivo de imagem"
        accept={IMAGE_TYPES.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}

const mediaSrc = (media?: Media) => media?.thumbUrl ?? media?.url;

function ArtTile({
  tile,
  sending,
  children,
}: {
  tile: Tile;
  sending?: boolean;
  children?: ReactNode;
}) {
  const status = sending ? 'sending' : tile.media?.status;
  return (
    <li className="flex w-[150px] flex-col items-start gap-1.5">
      {tile.src ? (
        <img
          src={tile.src}
          alt={tile.label}
          className="h-[84px] w-[150px] rounded-md bg-muted object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={tile.label}
          className="h-[84px] w-[150px] rounded-md bg-muted"
        />
      )}
      {status === 'sending' && <Badge>Enviando…</Badge>}
      {status === 'pending' && <Badge variant="warning">Em análise</Badge>}
      {status === 'rejected' && (
        <>
          <Badge variant="destructive">Recusada</Badge>
          <p className="text-xs leading-4 text-destructive">{rejectMessage(tile.media?.reason)}</p>
        </>
      )}
      {children && <div className="flex items-center gap-1">{children}</div>}
    </li>
  );
}
