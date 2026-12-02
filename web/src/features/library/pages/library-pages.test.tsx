import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { server } from '@/mocks/node';
import { renderRoutes } from '@/test/render';

/** O menu do Radix abre no `pointerdown` com o botão principal. */
const openMenu = (trigger: HTMLElement) =>
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });

const rowTitles = async () => {
  const list = await screen.findByRole('list', { name: 'Itens da biblioteca' });
  return within(list)
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);
};
const row = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('article')!;

describe('minha biblioteca', () => {
  it('lista os itens do mais recente, com tipo, estado e ações', async () => {
    mockDb.signIn('nina');
    renderRoutes('/biblioteca');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Minha biblioteca' }),
    ).toBeInTheDocument();
    expect(await rowTitles()).toEqual([
      'Castanha Saltitante',
      'Hollow Knight',
      'Labirinto do Benfica',
      'Hades',
      'Pixel Antigo',
    ]);

    const castanha = row('Castanha Saltitante');
    expect(within(castanha).getByText('Jogo da comunidade')).toBeInTheDocument();
    expect(within(castanha).getByText('Jogando')).toBeInTheDocument();
    expect(within(castanha).getByRole('link', { name: 'Castanha Saltitante' })).toHaveAttribute(
      'href',
      '/jogos/6740b0a1f0d898f00ceae101',
    );
    expect(
      within(castanha).getByRole('button', { name: 'Baixar Castanha Saltitante' }),
    ).toBeInTheDocument();

    const hollow = row('Hollow Knight');
    expect(within(hollow).getByText('Oferta')).toBeInTheDocument();
    expect(within(hollow).getByText('Desejo')).toBeInTheDocument();
    expect(within(hollow).getByRole('link', { name: 'Hollow Knight' })).toHaveAttribute(
      'href',
      '/ofertas/367520',
    );
    expect(within(hollow).queryByRole('button', { name: /^Baixar/ })).not.toBeInTheDocument();
  });

  it('marca o jogo que o dev removeu, sem link e sem download', async () => {
    mockDb.signIn('nina');
    renderRoutes('/biblioteca');
    await rowTitles();

    const removed = row('Pixel Antigo');
    expect(within(removed).getByText('Removido pelo desenvolvedor')).toBeInTheDocument();
    expect(within(removed).queryByRole('link')).not.toBeInTheDocument();
    expect(within(removed).queryByRole('button', { name: /^Baixar/ })).not.toBeInTheDocument();
    expect(
      within(removed).getByRole('button', { name: 'Remover Pixel Antigo' }),
    ).toBeInTheDocument();
  });

  it('filtra pelo estado e pelo tipo e guarda no endereço', async () => {
    mockDb.signIn('nina');
    const { router } = renderRoutes('/biblioteca');
    await rowTitles();

    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Estado' })).getByRole('link', {
        name: 'Desejo',
      }),
    );
    await waitFor(() => expect(router.state.location.search).toBe('?estado=desejo'));
    await waitFor(async () => expect(await rowTitles()).toEqual(['Hollow Knight', 'Pixel Antigo']));

    const kinds = screen.getByRole('navigation', { name: 'Tipo' });
    fireEvent.click(within(kinds).getByRole('link', { name: 'Ofertas' }));
    await waitFor(() => expect(router.state.location.search).toBe('?estado=desejo&tipo=ofertas'));
    await waitFor(async () => expect(await rowTitles()).toEqual(['Hollow Knight']));
    expect(within(kinds).getByRole('link', { name: 'Ofertas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('avisa quando o filtro não acha nada e volta para tudo', async () => {
    mockDb.signIn('nina');
    const { router } = renderRoutes('/biblioteca?estado=zerado&tipo=ofertas');

    expect(await screen.findByText('Nenhum item com esse filtro.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Ver tudo' }));

    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(await rowTitles()).toHaveLength(5);
  });

  it('muda o estado de um item e remove outro', async () => {
    mockDb.signIn('nina');
    renderRoutes('/biblioteca');
    await rowTitles();

    openMenu(screen.getByRole('button', { name: 'Mudar estado de Hades' }));
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Jogando' }));
    await waitFor(() => expect(within(row('Hades')).getByText('Jogando')).toBeInTheDocument());
    expect((await rowTitles())[0]).toBe('Hades');

    fireEvent.click(screen.getByRole('button', { name: 'Remover Hollow Knight' }));
    await waitFor(async () => expect(await rowTitles()).not.toContain('Hollow Knight'));
    expect(mockDb.inLibrary(mockDb.sessionId!, 'offer:367520')).toBe(false);
  });

  it('mostra a biblioteca vazia com os caminhos para começar', async () => {
    mockDb.signIn('nina');
    mockDb.library = [];
    renderRoutes('/biblioteca');

    expect(await screen.findByText('Sua biblioteca está vazia')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver ofertas' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Explorar catálogo' })).toHaveAttribute(
      'href',
      '/jogos',
    );
    expect(screen.queryByRole('navigation', { name: 'Estado' })).not.toBeInTheDocument();
  });

  it('mostra o erro e tenta de novo', async () => {
    mockDb.signIn('nina');
    server.use(http.get('/api/v1/library', () => HttpResponse.error(), { once: true }));
    renderRoutes('/biblioteca');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar a biblioteca.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await rowTitles()).toHaveLength(5);
  });
});

describe('biblioteca na oferta', () => {
  it('sem sessão, leva ao login e volta para a oferta', async () => {
    renderRoutes('/ofertas/1388770');

    expect(await screen.findByRole('link', { name: 'Adicionar à biblioteca' })).toHaveAttribute(
      'href',
      '/entrar?voltar=%2Fofertas%2F1388770',
    );
  });

  it('mostra o estado de quem já tem a oferta', async () => {
    mockDb.signIn('nina');
    renderRoutes('/ofertas/367520');

    expect(
      await screen.findByRole('button', { name: 'Na biblioteca · Desejo' }),
    ).toBeInTheDocument();
  });

  it('adiciona a oferta escolhendo o estado', async () => {
    mockDb.signIn('nina');
    renderRoutes('/ofertas/1388770');

    openMenu(await screen.findByRole('button', { name: 'Adicionar à biblioteca' }));
    fireEvent.click(await screen.findByRole('menuitemradio', { name: 'Tenho' }));

    expect(
      await screen.findByRole('button', { name: 'Na biblioteca · Tenho' }),
    ).toBeInTheDocument();
    expect(mockDb.inLibrary(mockDb.sessionId!, 'offer:1388770')).toBe(true);
  });
});
