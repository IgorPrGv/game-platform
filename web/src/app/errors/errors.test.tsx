import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Loading } from '@/shared/ui/loading';
import { routes } from '../routes';

function renderAt(path: string, routeList: RouteObject[] = routes) {
  const router = createMemoryRouter(routeList, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

/** Copia as rotas reais trocando a página inicial por uma que falha. */
function withBrokenHome(): RouteObject[] {
  function Broken(): never {
    throw new Error('falha de teste');
  }

  const replace = (list: RouteObject[]): RouteObject[] =>
    list.map((route) => {
      if (route.path === '/') return { path: '/', element: <Broken /> };
      return route.children ? { ...route, children: replace(route.children) } : route;
    }) as RouteObject[];

  return replace(routes);
}

describe('erros e estados', () => {
  afterEach(() => vi.restoreAllMocks());

  it('mostra "não encontrada" para um endereço que não existe, mantendo o cabeçalho', async () => {
    renderAt('/nao-existe');

    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ver ofertas' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('mostra o erro sem detalhe técnico quando uma página falha, mantendo o cabeçalho', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    renderAt('/', withBrokenHome());

    expect(await screen.findByRole('heading', { name: 'Algo deu errado' })).toBeVisible();
    expect(screen.queryByText(/falha de teste/)).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(log).toHaveBeenCalled();
  });

  it('anuncia o carregamento a leitores de tela', () => {
    render(<Loading />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando');
  });
});
