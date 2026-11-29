import { Outlet } from 'react-router';
import type { SessionUser } from '@/shared/lib/session';
import { AppFooter } from './AppFooter';
import { AppHeader } from './AppHeader';

export function AppLayout({ user }: { user: SessionUser | null }) {
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 md:px-8">
        <Outlet />
      </main>
      <AppFooter />
    </div>
  );
}
