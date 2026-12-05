import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { PageTitle } from '@/shared/ui/page-title';
import { BuildField, CoverField, ImagesField } from '../components/GameFileFields';
import { GameInfoFields } from '../components/GameInfoFields';
import { useGamePublisher } from '../hooks/use-game-publisher';
import { gameInfoSchema, type GameInfo, type GameInfoInput } from '../schemas';

/**
 * Publicar novo jogo (Figma T10). O jogo é criado primeiro; capa, imagens e build vão em seguida
 * com o `gameId`, cada um com o seu estado. Depois de criado, os dados ficam travados aqui
 * (a edição é a tela do jogo) e um novo envio repete só o que falta.
 */
export function NewGamePage() {
  const publisher = useGamePublisher();
  const { gameId, cover, images, build, running, published } = publisher;
  const [missing, setMissing] = useState<{ cover?: string; build?: string }>({});
  const form = useForm<GameInfoInput, unknown, GameInfo>({
    resolver: zodResolver(gameInfoSchema),
    defaultValues: { title: '', description: '', genre: '' },
  });
  const created = !!gameId;
  const locked = running || published;

  const submit = form.handleSubmit(
    (values) => {
      const absent = {
        cover: cover ? undefined : 'Escolha a capa do jogo.',
        build: build ? undefined : 'Escolha o arquivo do jogo.',
      };
      setMissing(absent);
      if (!absent.cover && !absent.build) void publisher.publish(values);
    },
    () =>
      setMissing({
        cover: cover ? undefined : 'Escolha a capa do jogo.',
        build: build ? undefined : 'Escolha o arquivo do jogo.',
      }),
  );

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Caminho" className="text-sm leading-5 text-muted-foreground">
        <Link to="/dev/jogos" className="hover:underline">
          Meus jogos
        </Link>
        <span aria-hidden className="px-2">
          /
        </span>
        <span aria-current="page">Novo jogo</span>
      </nav>
      <PageTitle>Publicar novo jogo</PageTitle>

      <form
        noValidate
        onSubmit={submit}
        className="flex w-full max-w-[760px] flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
      >
        <h2 className="text-xl leading-7 font-semibold">Informações</h2>
        <fieldset disabled={created || running} className="flex flex-col gap-5">
          <GameInfoFields form={form} />
        </fieldset>

        <h2 className="text-xl leading-7 font-semibold">Arquivos</h2>
        <CoverField
          cover={cover}
          locked={locked}
          error={missing.cover && !cover ? missing.cover : undefined}
          onChoose={publisher.chooseCover}
        />
        <ImagesField
          images={images}
          locked={locked}
          closed={published}
          onAdd={publisher.addImages}
          onRemove={publisher.removeImage}
        />
        <BuildField
          build={build}
          locked={locked}
          error={missing.build && !build ? missing.build : undefined}
          onChoose={publisher.chooseBuild}
        />

        {publisher.error && <ErrorAlert>{publisher.error}</ErrorAlert>}
        {created && !running && !published && <PendingNotice publisher={publisher} />}

        <div className="flex items-center justify-end gap-2">
          {published ? (
            <>
              <p role="status" className="mr-auto text-sm leading-5 font-medium text-success">
                Jogo publicado.
              </p>
              <Button asChild variant="ghost" className="h-8 rounded-lg px-2.5">
                <Link to={`/jogos/${gameId}`}>Ver página do jogo</Link>
              </Button>
              <Button asChild className="h-8 rounded-lg px-2.5">
                <Link to="/dev/jogos">Ir para meus jogos</Link>
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" className="h-8 rounded-lg px-2.5">
                <Link to="/dev/jogos">{created ? 'Voltar para meus jogos' : 'Cancelar'}</Link>
              </Button>
              <Button
                type="submit"
                className="h-8 rounded-lg px-2.5"
                disabled={running || (created && !publisher.hasPending)}
              >
                {running ? 'Enviando…' : created ? 'Enviar de novo' : 'Enviar para publicação'}
              </Button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}

/** Depois do envio, o que impede a publicação: arquivo que falhou ou imagem recusada. */
function PendingNotice({ publisher }: { publisher: ReturnType<typeof useGamePublisher> }) {
  const { cover, images, build } = publisher;
  const uploads = [cover, ...images, build].filter((item) => item !== undefined);
  const rejected = uploads.some((item) => item.status === 'rejected');
  const failed = uploads.some((item) => item.status === 'failed');
  if (!rejected && !failed) return null;

  return (
    <ErrorAlert>
      {rejected
        ? 'Uma imagem foi recusada. Troque ou remova a imagem e envie de novo.'
        : 'Parte dos arquivos não foi enviada. Envie de novo para tentar outra vez.'}
    </ErrorAlert>
  );
}
