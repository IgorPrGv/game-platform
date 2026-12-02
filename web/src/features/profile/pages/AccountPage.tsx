import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/shared/session/use-session';
import { ErrorAlert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Loading } from '@/shared/ui/loading';
import { PageTitle } from '@/shared/ui/page-title';
import { DeleteAccountCard, DeveloperCard } from '../components/AccountSideCards';
import { AvatarField } from '../components/AvatarField';
import { ProfileForm } from '../components/ProfileForm';
import { publicProfileQuery } from '../hooks/profile-queries';

/** Minha conta (Figma T8). A rota já exige sessão. */
export function AccountPage() {
  const { user } = useSession();
  // A sessão não traz a bio; ela vem do perfil público.
  const profile = useQuery({ ...publicProfileQuery(user?.username ?? ''), enabled: !!user });

  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Minha conta</PageTitle>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <section
          aria-labelledby="perfil-titulo"
          className="flex min-w-0 flex-1 flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
        >
          <h2 id="perfil-titulo" className="text-xl leading-7 font-semibold">
            Perfil
          </h2>
          <AvatarField user={user} />
          {profile.isPending ? (
            <Loading label="Carregando perfil" />
          ) : profile.isError ? (
            <div className="flex flex-col items-start gap-4">
              <ErrorAlert>Não foi possível carregar o perfil.</ErrorAlert>
              <Button variant="outline" size="sm" onClick={() => void profile.refetch()}>
                Tentar de novo
              </Button>
            </div>
          ) : (
            <ProfileForm
              key={user.username}
              defaults={{ displayName: profile.data.displayName, bio: profile.data.bio }}
            />
          )}
        </section>
        <div className="flex flex-col gap-6 lg:w-[392px] lg:shrink-0">
          <DeveloperCard user={user} />
          <DeleteAccountCard />
        </div>
      </div>
    </div>
  );
}
