import { Outlet, ScrollRestoration } from 'react-router';
import { useSession, useSignOut } from '@/shared/session/use-session';
import { AppFooter } from './AppFooter';
import { AppHeader } from './AppHeader';

export function AppLayout() {
  const { user } = useSession();
  const signOut = useSignOut();

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#conteudo"
        className="sr-only rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Pular para o conteúdo
      </a>
      <AppHeader user={user} onSignOut={() => signOut.mutate()} />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 outline-none md:px-8"
      >
        <Outlet />
      </main>
      <AppFooter />
      {/* Nova página começa do topo; voltar recupera a posição anterior. */}
      <ScrollRestoration />
    </div>
  );
}
