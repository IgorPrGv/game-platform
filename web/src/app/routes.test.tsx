import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('rotas', () => {
  it.each([
    ['/', 'Ofertas'],
    ['/ofertas/367520', 'Detalhe da oferta'],
    ['/jogos', 'Catálogo'],
    ['/jogos/abc', 'Detalhe do jogo'],
    ['/cadastro', 'Cadastro'],
    ['/entrar', 'Entrar'],
    ['/biblioteca', 'Biblioteca'],
    ['/conta', 'Minha conta'],
    ['/perfil/nina', 'Perfil'],
    ['/dev/jogos', 'Meus jogos'],
    ['/dev/jogos/novo', 'Novo jogo'],
    ['/dev/jogos/abc', 'Editar jogo'],
  ])('%s abre a página "%s"', async (path, name) => {
    renderAt(path);

    expect(await title(name)).toBeInTheDocument();
  });

  it('navega pelo cabeçalho sem recarregar a página', async () => {
    renderAt('/');

    fireEvent.click(screen.getByRole('link', { name: 'Catálogo' }));

    expect(await title('Catálogo')).toBeInTheDocument();
  });

  it('leva a busca do cabeçalho ao catálogo com o termo', async () => {
    const router = renderAt('/');

    const search = screen.getByRole('searchbox', { name: 'Buscar jogos' });
    fireEvent.change(search, { target: { value: ' cajueiro run ' } });
    fireEvent.submit(search.closest('form')!);

    expect(await title('Catálogo')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=cajueiro%20run');
  });
});
