import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { api, ApiError, unwrap, type OwnGame } from '@/shared/api/client';
import { ErrorAlert } from '@/shared/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { PageTitle } from '@/shared/ui/page-title';
import { StateMessage } from '@/shared/ui/state-message';
import { DevGameStatus } from '../components/DevGameStatus';
import { GameArtEditor } from '../components/GameArtEditor';
import { GameInfoFields } from '../components/GameInfoFields';
import { VersionsPanel } from '../components/VersionsPanel';
import { gameQuery } from '../hooks/games-queries';
import { gameInfoSchema, type GameInfo, type GameInfoInput } from '../schemas';

const card = 'flex w-full flex-col rounded-lg border bg-card p-6 text-card-foreground';

/**
 * Editar jogo e versões (Figma T11): dados e imagens à esquerda; versões, nova versão e exclusão
 * na lateral. Só o dono vê a tela: para os outros, o jogo não existe aqui.
 */
export function EditGamePage() {
  const { gameId = '' } = useParams();
  const { data, error, isPending, refetch } = useQuery(gameQuery(gameId));

  if (isPending) return <Loading label="Carregando jogo" />;

  const notMine =
    (error instanceof ApiError && (error.status === 404 || error.status === 403)) ||
    (data && !data.status);
  if (notMine) {
    return (
      <StateMessage title="Jogo não encontrado">
        <Button asChild variant="outline" size="sm">
          <Link to="/dev/jogos">Voltar para meus jogos</Link>
        </Button>
      </StateMessage>
    );
  }
  if (!data) {
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorAlert>Não foi possível carregar o jogo.</ErrorAlert>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  const game: OwnGame = data;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Caminho" className="text-sm leading-5 text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/dev/jogos" className="hover:text-foreground hover:underline">
              Meus jogos
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page">{game.title}</li>
        </ol>
      </nav>
      <div className="flex flex-wrap items-center gap-3">
        <PageTitle>{game.title}</PageTitle>
        <DevGameStatus game={game} />
      </div>

      <div className="flex flex-col items-start gap-6 lg:flex-row">
        <InfoForm key={game.id} game={game} />
        <div className="flex w-full shrink-0 flex-col gap-6 lg:w-[440px]">
          <VersionsPanel game={game} />
          <DeleteGame game={game} />
        </div>
      </div>
    </div>
  );
}

function InfoForm({ game }: { game: OwnGame }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const form = useForm<GameInfoInput, unknown, GameInfo>({
    resolver: zodResolver(gameInfoSchema),
    defaultValues: { title: game.title, description: game.description, genre: game.genre },
  });
  const save = useMutation({
    mutationFn: (values: GameInfo) =>
      unwrap(api.PATCH('/api/v1/games/{id}', { params: { path: { id: game.id } }, body: values })),
    onSuccess: async (_, values) => {
      form.reset(values);
      setSaved(true);
      await queryClient.invalidateQueries({ queryKey: ['games'] });
    },
  });
  const submit = form.handleSubmit((values) => {
    setSaved(false);
    save.mutate(values);
  });

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-labelledby="informacoes-titulo"
      className={`${card} min-w-0 flex-1 gap-5`}
    >
      <h2 id="informacoes-titulo" className="text-xl leading-7 font-semibold">
        Informações
      </h2>
      <fieldset disabled={save.isPending} className="flex flex-col gap-5">
        <GameInfoFields form={form} />
      </fieldset>
      <GameArtEditor game={game} />
      {save.isError && (
        <ErrorAlert>Não foi possível salvar as alterações. Tente de novo.</ErrorAlert>
      )}
      <div className="flex items-center justify-end gap-3">
        {saved && !form.formState.isDirty && (
          <p role="status" className="mr-auto text-sm leading-5 font-medium text-success">
            Alterações salvas.
          </p>
        )}
        <Button
          type="submit"
          className="h-8 rounded-lg px-2.5"
          disabled={!form.formState.isDirty || save.isPending}
        >
          {save.isPending ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </div>
    </form>
  );
}

function DeleteGame({ game }: { game: OwnGame }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () =>
      unwrap(api.DELETE('/api/v1/games/{id}', { params: { path: { id: game.id } } })),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: gameQuery(game.id).queryKey });
      await navigate('/dev/jogos');
      await queryClient.invalidateQueries({ queryKey: ['games'] });
    },
  });

  return (
    <section aria-labelledby="excluir-titulo" className={`${card} gap-3 border-destructive`}>
      <h2 id="excluir-titulo" className="text-lg leading-7 font-semibold text-destructive">
        Excluir jogo
      </h2>
      {remove.isError && <ErrorAlert>Não foi possível excluir o jogo. Tente de novo.</ErrorAlert>}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-7 w-full rounded-md bg-destructive/10 px-2.5 text-xs leading-4 text-destructive hover:bg-destructive/15 hover:text-destructive"
            disabled={remove.isPending}
          >
            {remove.isPending ? 'Excluindo…' : `Excluir ${game.title}`}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Excluir {game.title}?</AlertDialogTitle>
          <AlertDialogDescription>
            O jogo sai do catálogo com as versões e as imagens. Não dá para desfazer.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" size="sm">
                Cancelar
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button variant="destructive" size="sm" onClick={() => remove.mutate()}>
                Excluir
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
