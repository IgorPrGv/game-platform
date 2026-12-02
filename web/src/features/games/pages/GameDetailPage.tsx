import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { CommentsSection } from '@/features/opinions/components/CommentsSection';
import { itemKeyFor } from '@/features/library/statuses';
import { ApiError } from '@/shared/api/client';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { StateMessage } from '@/shared/ui/state-message';
import { GameGallery } from '../components/GameGallery';
import { GamePanel } from '../components/GamePanel';
import { gameQuery } from '../hooks/games-queries';
import { isPublished } from '../published';

/** Detalhe do jogo (Figma T4 e M4): galeria, painel, descrição e comentários. */
export function GameDetailPage() {
  const { gameId = '' } = useParams();
  const { data: game, error, isPending, refetch } = useQuery(gameQuery(gameId));

  if (isPending) return <Loading label="Carregando jogo" />;

  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <StateMessage title="Jogo não encontrado">
          <Button asChild variant="outline" size="sm">
            <Link to="/jogos">Ver o catálogo</Link>
          </Button>
        </StateMessage>
      );
    }
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorAlert>Não foi possível carregar o jogo.</ErrorAlert>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  const images = [...(game.coverUrl ? [game.coverUrl] : []), ...game.imageUrls];

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Caminho" className="text-sm leading-5 text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link to="/jogos" className="hover:text-foreground hover:underline">
              Catálogo
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page">{game.title}</li>
        </ol>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_392px] lg:gap-x-8">
        <GameGallery key={game.id} title={game.title} images={images} />
        <GamePanel game={game} />
        <section aria-labelledby="sobre" className="flex flex-col gap-2">
          <h2 id="sobre" className="text-xl leading-7 font-semibold">
            Sobre o jogo
          </h2>
          <p className="text-sm leading-5 whitespace-pre-line text-muted-foreground">
            {game.description}
          </p>
        </section>
        {isPublished(game) && (
          <div className="border-t pt-6">
            <CommentsSection
              itemKey={itemKeyFor('game', game.id)}
              devUsername={game.dev.username}
            />
          </div>
        )}
      </div>
    </div>
  );
}
