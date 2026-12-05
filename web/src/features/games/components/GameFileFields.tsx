import { X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { checkImageFile, IMAGE_TYPES } from '@/shared/api/media';
import { formatBytes } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  MAX_GAME_IMAGES,
  type BuildUpload,
  type ImageUpload,
  type UploadStatus,
} from '../hooks/use-game-publisher';
import { checkBuildFile } from '../schemas';

const busy = (status: UploadStatus) => status === 'sending' || status === 'processing';
const smallButton = 'h-7 rounded-md px-2.5 text-xs leading-4';
const dashed =
  'flex items-center justify-center rounded-lg border border-dashed text-sm leading-5 font-medium text-muted-foreground hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 outline-none disabled:pointer-events-none disabled:opacity-50';

/** Etiqueta do estado de uma imagem (capa ou imagem do jogo). */
export function ImageStatusBadge({ status }: { status: UploadStatus }) {
  const badge = {
    idle: null,
    failed: null,
    sending: <Badge>Enviando…</Badge>,
    processing: <Badge variant="warning">Em análise</Badge>,
    ready: <Badge variant="success">Aprovada</Badge>,
    rejected: <Badge variant="destructive">Recusada</Badge>,
  }[status];
  return badge;
}

/** Campo de arquivo escondido, aberto por um botão; confere o arquivo antes de aceitar. */
function useFilePicker(onFiles: (files: File[]) => void) {
  const input = useRef<HTMLInputElement>(null);
  return {
    open: () => input.current?.click(),
    input: (props: { label: string; accept: string; multiple?: boolean }) => (
      <input
        ref={input}
        type="file"
        aria-label={props.label}
        accept={props.accept}
        multiple={props.multiple}
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = '';
        }}
      />
    ),
  };
}

function FieldBlock({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-labelledby={id} className="flex w-full flex-col gap-2">
      <p id={id} className="text-sm leading-5 font-medium">
        {label}
      </p>
      {children}
      {error && (
        <p role="alert" className="text-sm leading-5 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

interface CoverFieldProps {
  cover?: ImageUpload;
  locked: boolean;
  error?: string;
  onChoose: (file: File) => void;
}

/** Capa (obrigatória): miniatura, nome, tamanho e dimensões, e o estado do processamento. */
export function CoverField({ cover, locked, error, onChoose }: CoverFieldProps) {
  const [fileError, setFileError] = useState<string>();
  const [size, setSize] = useState<string>();
  const picker = useFilePicker(([file]) => {
    if (!file) return;
    const problem = checkImageFile(file);
    setFileError(problem ?? undefined);
    if (!problem) {
      setSize(undefined);
      onChoose(file);
    }
  });
  const canChange = !locked && (!cover || !busy(cover.status)) && cover?.status !== 'ready';

  return (
    <FieldBlock
      id="capa-rotulo"
      label="Capa (obrigatória)"
      error={fileError ?? error ?? (cover?.status === 'failed' ? cover.error : undefined)}
    >
      {cover ? (
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <img
            src={cover.preview}
            alt="Prévia da capa"
            className="h-[45px] w-24 shrink-0 rounded-sm bg-muted object-cover"
            onLoad={(event) =>
              setSize(`${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight}`)
            }
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-sm leading-5 font-medium">{cover.file.name}</p>
            <p className="text-xs leading-4 text-muted-foreground">
              {[formatBytes(cover.file.size), size].filter(Boolean).join(' · ')}
            </p>
            {cover.status === 'rejected' && (
              <p className="text-xs leading-4 text-destructive">{cover.error}</p>
            )}
          </div>
          <ImageStatusBadge status={cover.status} />
          {canChange && (
            <Button type="button" variant="outline" className={smallButton} onClick={picker.open}>
              Trocar
            </Button>
          )}
        </div>
      ) : (
        <button
          type="button"
          className={cn(dashed, 'h-[71px] w-full')}
          disabled={locked}
          onClick={picker.open}
        >
          + Escolher capa
        </button>
      )}
      {picker.input({ label: 'Arquivo da capa', accept: IMAGE_TYPES.join(',') })}
    </FieldBlock>
  );
}

interface ImagesFieldProps {
  images: ImageUpload[];
  locked: boolean;
  /** Jogo publicado: sem o espaço de "Adicionar". */
  closed?: boolean;
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
}

/** Até 3 imagens: cada uma com a prévia e o estado; "Adicionar" enquanto houver espaço. */
export function ImagesField({ images, locked, closed, onAdd, onRemove }: ImagesFieldProps) {
  const [fileError, setFileError] = useState<string>();
  const picker = useFilePicker((files) => {
    const problems = files.map(checkImageFile);
    const accepted = files.filter((_, index) => !problems[index]);
    const tooMany = images.length + accepted.length > MAX_GAME_IMAGES;
    setFileError(
      problems.find(Boolean) ?? (tooMany ? `Escolha até ${MAX_GAME_IMAGES} imagens.` : undefined),
    );
    if (accepted.length) onAdd(accepted);
  });

  return (
    <FieldBlock id="imagens-rotulo" label="Imagens (até 3)" error={fileError}>
      <ul aria-label="Imagens do jogo" className="flex flex-wrap items-start gap-3">
        {images.map((image, index) => (
          <li key={image.key} className="flex w-40 flex-col items-start gap-1.5">
            <div className="relative">
              <img
                src={image.preview}
                alt={`Imagem ${index + 1}`}
                className="h-[90px] w-40 rounded-lg bg-muted object-cover"
              />
              {!locked && (image.status === 'idle' || image.status === 'rejected') && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="absolute top-1.5 right-1.5 size-6 rounded-md"
                  aria-label={`Remover imagem ${index + 1}`}
                  onClick={() => void onRemove(image.key)}
                >
                  <X aria-hidden className="size-3.5" />
                </Button>
              )}
            </div>
            <ImageStatusBadge status={image.status} />
            {image.error && <p className="text-xs leading-4 text-destructive">{image.error}</p>}
          </li>
        ))}
        {!closed && images.length < MAX_GAME_IMAGES && (
          <li>
            <button
              type="button"
              className={cn(dashed, 'h-[90px] w-40')}
              disabled={locked}
              onClick={picker.open}
            >
              + Adicionar
            </button>
          </li>
        )}
      </ul>
      {picker.input({
        label: 'Arquivos das imagens',
        accept: IMAGE_TYPES.join(','),
        multiple: true,
      })}
    </FieldBlock>
  );
}

interface BuildFieldProps {
  build?: BuildUpload;
  locked: boolean;
  error?: string;
  onChoose: (file: File) => void;
}

/** Arquivo do jogo: nome, tamanho e, durante o envio, a barra de progresso. */
export function BuildField({ build, locked, error, onChoose }: BuildFieldProps) {
  const [fileError, setFileError] = useState<string>();
  const picker = useFilePicker(([file]) => {
    if (!file) return;
    const problem = checkBuildFile(file);
    setFileError(problem ?? undefined);
    if (!problem) onChoose(file);
  });
  const percent = Math.round((build?.progress ?? 0) * 100);
  const size = build ? formatBytes(build.file.size) : '';
  const canChange = !locked && build?.status !== 'sending' && build?.status !== 'ready';

  return (
    <FieldBlock
      id="build-rotulo"
      label="Arquivo do jogo (.apk ou .zip)"
      error={fileError ?? error ?? build?.error}
    >
      {build ? (
        <div className="flex flex-col gap-2 rounded-lg border p-3">
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm leading-5 font-medium">
              {build.file.name}
            </p>
            {build.status === 'ready' ? (
              <Badge variant="success">Enviado</Badge>
            ) : (
              <p className="text-xs leading-4 whitespace-nowrap text-muted-foreground">
                {build.status === 'sending' ? `Enviando… ${percent}% de ${size}` : size}
              </p>
            )}
            {canChange && (
              <Button type="button" variant="outline" className={smallButton} onClick={picker.open}>
                Trocar
              </Button>
            )}
          </div>
          {build.status === 'sending' && (
            <div
              role="progressbar"
              aria-label="Envio do arquivo do jogo"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          className={cn(dashed, 'h-[46px] w-full')}
          disabled={locked}
          onClick={picker.open}
        >
          + Escolher arquivo
        </button>
      )}
      {picker.input({ label: 'Arquivo do jogo', accept: '.apk,.zip' })}
    </FieldBlock>
  );
}
