import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createQueryClient } from '@/shared/api/query-client';
import { routes as appRoutes } from '@/app/routes';

/** Monta as rotas com o cliente de consultas e o roteador em memória, como no app. */
export function renderRoutes(path: string, routes: RouteObject[] = appRoutes) {
  const queryClient = createQueryClient();
  // Nos testes, uma falha aparece na hora, sem as novas tentativas espaçadas do app.
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, queryClient };
}
