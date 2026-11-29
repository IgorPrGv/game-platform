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
import { ErrorPage } from './errors/ErrorPage';
import { NotFoundPage } from './errors/NotFoundPage';
import { AppLayout } from './layout/AppLayout';

export const routes: RouteObject[] = [
  {
    // A sessão real (GET /api/v1/auth/me) entra com o cliente da API; até lá, visitante.
    // As rotas protegidas (biblioteca, conta, dev) passam a exigir sessão junto com ela.
    element: <AppLayout user={null} />,
    errorElement: <ErrorPage />, // falha no próprio layout
    children: [
      {
        errorElement: <ErrorPage />, // falha em uma página: o cabeçalho continua
        children: [
          { path: '/', element: <OffersPage /> },
          { path: '/ofertas/:steamAppId', element: <OfferDetailPage /> },
          { path: '/jogos', element: <CatalogPage /> },
          { path: '/jogos/:gameId', element: <GameDetailPage /> },
          { path: '/cadastro', element: <RegisterPage /> },
          { path: '/entrar', element: <LoginPage /> },
          { path: '/biblioteca', element: <LibraryPage /> },
          { path: '/conta', element: <AccountPage /> },
          { path: '/perfil/:username', element: <PublicProfilePage /> },
          { path: '/dev/jogos', element: <MyGamesPage /> },
          { path: '/dev/jogos/novo', element: <NewGamePage /> },
          { path: '/dev/jogos/:gameId', element: <EditGamePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
