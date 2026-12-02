import { Link, Outlet, ScrollRestoration } from 'react-router';

/** Moldura das telas de entrada e cadastro: só o nome da plataforma e o cartão no centro. */
export function AuthLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-muted text-foreground">
      <header className="px-4 py-5 sm:px-8">
        <Link to="/" className="text-lg leading-7 font-bold">
          Game Platform
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
