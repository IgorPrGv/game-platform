import { Outlet, ScrollRestoration } from 'react-router';
import { useSession, useSignOut } from '@/shared/session/use-session';
import { AppFooter } from './AppFooter';
import { AppHeader } from './AppHeader';

export function AppLayout() {
  const { user } = useSession();
  const signOut = useSignOut();

  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader user={user} onSignOut={() => signOut.mutate()} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-8">
        <Outlet />
      </main>
      <AppFooter />
      {/* Nova página começa do topo; voltar recupera a posição anterior. */}
      <ScrollRestoration />
    </div>
  );
}
