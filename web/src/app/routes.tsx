import type { RouteObject } from 'react-router';
import { AppLayout } from './layout/AppLayout';

export const routes: RouteObject[] = [
  {
    // A sessão real (GET /api/v1/auth/me) entra com o cliente da API; até lá, visitante.
    element: <AppLayout user={null} />,
    children: [{ path: '/', element: <h1 className="text-3xl font-bold">Ofertas</h1> }],
  },
];
