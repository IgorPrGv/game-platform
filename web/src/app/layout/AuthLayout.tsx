import { Link, Outlet, ScrollRestoration } from 'react-router';

/** Moldura das telas de entrada e cadastro: só o nome da plataforma e o cartão no centro. */
export function AuthLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-muted text-foreground">
      <a
        href="#conteudo"
        className="sr-only rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Pular para o conteúdo
      </a>
      <header className="px-4 py-5 sm:px-8">
        <Link to="/" className="text-lg leading-7 font-bold">
          Game Platform
        </Link>
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="flex flex-1 items-center justify-center px-4 pb-16 outline-none"
      >
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
