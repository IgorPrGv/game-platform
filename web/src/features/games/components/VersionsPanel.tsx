import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { OwnGame } from '@/shared/api/client';
import { formatBytes, formatDate } from '@/shared/lib/format';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Loading } from '@/shared/ui/loading';
import { Textarea } from '@/shared/ui/textarea';
import { sendBuild } from '../game-uploads';
import { gameVersionsQuery } from '../hooks/games-queries';
import { checkBuildFile, versionSchema, type VersionInput } from '../schemas';
import { versionLabel } from '../versions';

const card = 'flex w-full flex-col rounded-lg border bg-card p-6 text-card-foreground';
const small = 'h-7 rounded-md px-2.5 text-xs leading-4';
const LABEL_ID = 'versao-rotulo';

/** Versões do jogo e o envio de uma nova (Figma T11, coluna lateral). */
export function VersionsPanel({ game }: { game: OwnGame }) {
  return (
    <>
      <section id="versoes" aria-labelledby="versoes-titulo" className={`${card} gap-3`}>
        <div className="flex items-center gap-2">
          <h2 id="versoes-titulo" className="flex-1 text-xl leading-7 font-semibold">
            Versões
          </h2>
          <Button
            type="button"
            className={small}
            // O foco já rola a página até o campo.
            onClick={() => document.getElementById(LABEL_ID)?.focus()}
          >
            Nova versão
          </Button>
        </div>
        <VersionList game={game} />
      </section>
      <NewVersionForm game={game} />
    </>
  );
}

function VersionList({ game }: { game: OwnGame }) {
  const versions = useQuery(gameVersionsQuery(game.id));

  if (versions.isPending) return <Loading label="Carregando versões" />;
  if (versions.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorAlert>Não foi possível carregar as versões.</ErrorAlert>
        <Button variant="outline" size="sm" onClick={() => void versions.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }
  if (versions.data.length === 0) {
    return <p className="border-t pt-3 text-sm leading-5">Nenhuma versão enviada ainda.</p>;
  }

  return (
    <ul aria-label="Versões do jogo">
      {versions.data.map((version) => (
        <li key={version.id} className="flex flex-col gap-0.5 border-t py-2.5">
          <div className="flex items-center gap-2">
            <p className="text-sm leading-5 font-semibold">{versionLabel(version.label)}</p>
            {version.id === game.currentVersion?.id && <Badge variant="secondary">Atual</Badge>}
            {version.status === 'pending' && <Badge variant="warning">Aguardando arquivo</Badge>}
          </div>
          {version.notes && <p className="text-sm leading-5">{version.notes}</p>}
          <p className="text-xs leading-4 text-muted-foreground">
            {[
              formatDate(version.createdAt),
              version.sizeBytes ? formatBytes(version.sizeBytes) : undefined,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </li>
      ))}
    </ul>
  );
}

function NewVersionForm({ game }: { game: OwnGame }) {
  const queryClient = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [fileError, setFileError] = useState<string>();
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const form = useForm<VersionInput>({
    resolver: zodResolver(versionSchema),
    defaultValues: { label: '', notes: '' },
  });
  const { errors } = form.formState;
  const sending = progress !== undefined;

  const submit = form.handleSubmit(
    async ({ label, notes }) => {
      if (!file) {
        setFileError('Escolha o arquivo do jogo.');
        return;
      }
      setError(undefined);
      setDone(undefined);
      setProgress(0);
      try {
        const version = await sendBuild(
          game.id,
          file,
          { label, ...(notes.trim() && { notes: notes.trim() }) },
          setProgress,
        );
        form.reset();
        setFile(undefined);
        setDone(`Versão ${versionLabel(version.label)} publicada.`);
        await queryClient.invalidateQueries({ queryKey: ['games'] });
      } catch {
        setError('Não foi possível publicar a versão. Tente de novo.');
      } finally {
        setProgress(undefined);
      }
    },
    () => {
      if (!file) setFileError('Escolha o arquivo do jogo.');
    },
  );
  const percent = Math.round((progress ?? 0) * 100);

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby="nova-versao-titulo"
      className={`${card} gap-4`}
    >
      <h2 id="nova-versao-titulo" className="text-lg leading-7 font-semibold">
        Nova versão
      </h2>
      <fieldset disabled={sending} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor={LABEL_ID}>Rótulo</Label>
          <Input
            id={LABEL_ID}
            placeholder="Ex.: 1.3"
            aria-invalid={errors.label ? true : undefined}
            aria-describedby={errors.label ? 'versao-rotulo-erro' : undefined}
            className="h-8 rounded-lg bg-background px-2.5"
            {...form.register('label')}
          />
          {errors.label && (
            <p id="versao-rotulo-erro" className="text-sm leading-5 text-destructive">
              {errors.label.message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="versao-notas">Notas</Label>
          <Textarea
            id="versao-notas"
            rows={2}
            placeholder="O que mudou nesta versão"
            aria-invalid={errors.notes ? true : undefined}
            aria-describedby={errors.notes ? 'versao-notas-erro' : undefined}
            {...form.register('notes')}
          />
          {errors.notes && (
            <p id="versao-notas-erro" className="text-sm leading-5 text-destructive">
              {errors.notes.message}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          {file ? (
            <div className="flex flex-col gap-2 rounded-md border p-3">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm leading-5 font-medium">{file.name}</p>
                <p className="text-xs leading-4 whitespace-nowrap text-muted-foreground">
                  {sending ? `Enviando… ${percent}%` : formatBytes(file.size)}
                </p>
                {!sending && (
                  <Button
                    type="button"
                    variant="outline"
                    className={small}
                    onClick={() => picker.current?.click()}
                  >
                    Trocar
                  </Button>
                )}
              </div>
              {sending && (
                <div
                  role="progressbar"
                  aria-label="Envio da versão"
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
              onClick={() => picker.current?.click()}
              className="flex w-full items-center justify-center rounded-md border border-dashed py-5 text-sm leading-5 font-medium text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              + Selecionar arquivo .apk ou .zip
            </button>
          )}
          {fileError && (
            <p role="alert" className="text-sm leading-5 text-destructive">
              {fileError}
            </p>
          )}
          <input
            ref={picker}
            type="file"
            aria-label="Arquivo da versão"
            accept=".apk,.zip"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              const [chosen] = event.target.files ?? [];
              event.target.value = '';
              if (!chosen) return;
              const problem = checkBuildFile(chosen);
              setFileError(problem ?? undefined);
              if (!problem) setFile(chosen);
            }}
          />
        </div>
      </fieldset>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      {done && (
        <p role="status" className="text-sm leading-5 font-medium text-success">
          {done}
        </p>
      )}
      <Button type="submit" className={`${small} w-full`} disabled={sending}>
        {sending ? 'Enviando…' : 'Publicar versão'}
      </Button>
    </form>
  );
}
