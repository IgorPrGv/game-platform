import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/shared/api/client';
import { ErrorAlert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { StateMessage } from '@/shared/ui/state-message';
import { UserAvatar } from '@/shared/ui/user-avatar';
import { publicProfileQuery } from '../hooks/profile-queries';

/** Perfil público (Figma T12): nome, avatar e bio; sem e-mail. */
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
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <UserAvatar name={profile.displayName} src={profile.avatarUrl} className="size-20 text-3xl" />
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl leading-9 font-bold">{profile.displayName}</h1>
          {isDev && <Badge variant="secondary">Desenvolvedor</Badge>}
        </div>
        <p className="text-sm leading-5 text-muted-foreground">@{profile.username}</p>
        {profile.bio && <p className="text-sm leading-5 whitespace-pre-line">{profile.bio}</p>}
      </div>
    </header>
  );
}
