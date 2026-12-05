import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ApiError, type GameSummary } from '@/shared/api/client';
import { formatCount } from '@/shared/lib/format';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { PageTitle } from '@/shared/ui/page-title';
import { StateMessage } from '@/shared/ui/state-message';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { GameCard } from '@/features/games/components/GameCard';
import { publicProfileQuery } from '../hooks/profile-queries';

/** Perfil público (Figma T12): nome, avatar e bio, sem e-mail; dev mostra os jogos publicados. */
export function PublicProfilePage() {
  const { username = '' } = useParams();
  const { data: profile, error, isPending, refetch } = useQuery(publicProfileQuery(username));

  if (isPending) return <Loading label="Carregando perfil" />;

  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <StateMessage title="Perfil não encontrado">
          <Button asChild variant="outline" size="sm">
            <Link to="/">Ver as ofertas</Link>
          </Button>
        </StateMessage>
      );
    }
    return (
      <div className="flex flex-col items-start gap-4">
        <ErrorAlert>Não foi possível carregar o perfil.</ErrorAlert>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  // O contrato só manda `games` para quem tem o papel de desenvolvedor.
  const isDev = profile.games !== undefined;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <UserAvatar
          name={profile.displayName}
          src={profile.avatarUrl}
          className="size-20 text-3xl"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <PageTitle className="leading-9">{profile.displayName}</PageTitle>
            {isDev && <Badge variant="secondary">Desenvolvedor</Badge>}
          </div>
          <p className="text-sm leading-5 text-muted-foreground">@{profile.username}</p>
          {profile.bio && <p className="text-sm leading-5 whitespace-pre-line">{profile.bio}</p>}
        </div>
      </header>
      {profile.games && <PublishedGames games={profile.games} />}
    </div>
  );
}

function PublishedGames({ games }: { games: GameSummary[] }) {
  const downloads = games.reduce((sum, game) => sum + game.downloadCount, 0);
  return (
    <>
      <dl className="flex gap-8">
        <div className="flex flex-col-reverse">
          <dt className="text-xs leading-4 text-muted-foreground">Jogos publicados</dt>
          <dd className="text-xl leading-7 font-semibold">{games.length}</dd>
        </div>
        <div className="flex flex-col-reverse">
          <dt className="text-xs leading-4 text-muted-foreground">Downloads</dt>
          <dd className="text-xl leading-7 font-semibold">{formatCount(downloads)}</dd>
        </div>
      </dl>
      <section aria-labelledby="jogos-publicados" className="flex flex-col gap-4">
        <h2 id="jogos-publicados" className="text-xl leading-7 font-semibold">
          Jogos publicados
        </h2>
        {games.length === 0 ? (
          <p className="text-sm leading-5 text-muted-foreground">Nenhum jogo publicado ainda.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {games.map((game) => (
              <li key={game.id} className="flex">
                <GameCard game={game} heading="h3" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
