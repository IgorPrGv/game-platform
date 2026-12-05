import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { renderRoutes } from '@/test/render';

const title = (name: string) => screen.findByRole('heading', { level: 1, name });
const tabTitle = (name: string) =>
  waitFor(() => expect(document.title).toBe(`${name} · Plataforma de Jogos`));

describe('rotas', () => {
  it.each([
    ['/', 'Ofertas'],
    ['/ofertas/367520', 'Hollow Knight'],
    ['/jogos', 'Catálogo da comunidade'],
    ['/jogos/abc', 'Jogo não encontrado'],
    ['/cadastro', 'Criar conta'],
    ['/entrar', 'Entrar'],
    ['/perfil/nina', 'Nina'],
  ])('%s abre a página pública "%s"', async (path, name) => {
    renderRoutes(path);

    expect(await title(name)).toBeInTheDocument();
    await tabTitle(name);
  });

  it.each([
    ['/biblioteca', 'Minha biblioteca'],
    ['/conta', 'Minha conta'],
    ['/dev/jogos', 'Meus jogos'],
    ['/dev/jogos/novo', 'Publicar novo jogo'],
    ['/dev/jogos/6740b0a1f0d898f00ceae101', 'Castanha Saltitante'],
  ])('%s abre "%s" para quem tem sessão de desenvolvedor', async (path, name) => {
    mockDb.signIn('cajueiro');
    renderRoutes(path);

    expect(await title(name)).toBeInTheDocument();
    await tabTitle(name);
  });

  it('leva o visitante ao login, guardando a página pedida', async () => {
    const { router } = renderRoutes('/biblioteca?status=wishlist');

    expect(await title('Entrar')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/entrar');
    expect(router.state.location.search).toBe(
      `?voltar=${encodeURIComponent('/biblioteca?status=wishlist')}`,
    );
  });

  it('bloqueia as páginas de desenvolvedor para o jogador', async () => {
    mockDb.signIn('nina');
    renderRoutes('/dev/jogos');

    expect(await title('Página exclusiva para desenvolvedores')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir para minha conta' })).toHaveAttribute(
      'href',
      '/conta',
    );
  });

  it('oferece tentar de novo quando a sessão não pode ser verificada', async () => {
    server.use(http.get('/api/v1/auth/me', () => HttpResponse.error()));
    renderRoutes('/conta');

    expect(await title('Não foi possível verificar a sessão')).toBeInTheDocument();

    server.resetHandlers();
    mockDb.signIn('nina');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await title('Minha conta')).toBeInTheDocument();
  });

  it('sair de uma página protegida volta às ofertas, sem pedir login', async () => {
    mockDb.signIn('nina');
    const { router } = renderRoutes('/conta');

    const account = await screen.findByRole('button', { name: 'Conta de Nina' });
    fireEvent.pointerDown(account, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sair' }));

    expect(await title('Ofertas')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.search).toBe('');
  });

  it('navega pelo cabeçalho sem recarregar a página', async () => {
    renderRoutes('/');

    fireEvent.click(screen.getByRole('link', { name: 'Catálogo' }));

    expect(await title('Catálogo da comunidade')).toBeInTheDocument();
  });

  it('leva a busca do cabeçalho ao catálogo com o termo', async () => {
    const { router } = renderRoutes('/');

    const search = screen.getByRole('searchbox', { name: 'Buscar jogos' });
    fireEvent.change(search, { target: { value: ' cajueiro run ' } });
    fireEvent.submit(search.closest('form')!);

    expect(await title('Catálogo da comunidade')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?q=cajueiro%20run');
  });

  it.each(['/', '/entrar'])('%s tem o atalho para pular ao conteúdo', async (path) => {
    renderRoutes(path);

    const skip = await screen.findByRole('link', { name: 'Pular para o conteúdo' });
    expect(skip).toHaveAttribute('href', '#conteudo');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'conteudo');
  });
});
