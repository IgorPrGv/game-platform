import type { RouteObject } from 'react-router';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { CatalogPage } from '@/features/games/pages/CatalogPage';
import { EditGamePage } from '@/features/games/pages/EditGamePage';
import { GameDetailPage } from '@/features/games/pages/GameDetailPage';
import { MyGamesPage } from '@/features/games/pages/MyGamesPage';
import { NewGamePage } from '@/features/games/pages/NewGamePage';
import { LibraryPage } from '@/features/library/pages/LibraryPage';
import { OfferDetailPage } from '@/features/offers/pages/OfferDetailPage';
import { OffersPage } from '@/features/offers/pages/OffersPage';
import { AccountPage } from '@/features/profile/pages/AccountPage';
import { PublicProfilePage } from '@/features/profile/pages/PublicProfilePage';
import { RequireSession } from '@/shared/session/RequireSession';
import { ErrorPage } from './errors/ErrorPage';
import { NotFoundPage } from './errors/NotFoundPage';
import { AppLayout } from './layout/AppLayout';
import { AuthLayout } from './layout/AuthLayout';

export const routes: RouteObject[] = [
  {
    element: <AuthLayout />,
    errorElement: <ErrorPage />,
    children: [
      { path: '/cadastro', element: <RegisterPage /> },
      { path: '/entrar', element: <LoginPage /> },
    ],
  },
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />, // falha no próprio layout
    children: [
      {
        errorElement: <ErrorPage />, // falha em uma página: o cabeçalho continua
        children: [
          { path: '/', element: <OffersPage /> },
          { path: '/ofertas/:steamAppId', element: <OfferDetailPage /> },
          { path: '/jogos', element: <CatalogPage /> },
          { path: '/jogos/:gameId', element: <GameDetailPage /> },
          { path: '/perfil/:username', element: <PublicProfilePage /> },
          {
            element: <RequireSession />,
            children: [
              { path: '/biblioteca', element: <LibraryPage /> },
              { path: '/conta', element: <AccountPage /> },
            ],
          },
          {
            element: <RequireSession role="dev" />,
            children: [
              { path: '/dev/jogos', element: <MyGamesPage /> },
              { path: '/dev/jogos/novo', element: <NewGamePage /> },
              { path: '/dev/jogos/:gameId', element: <EditGamePage /> },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
