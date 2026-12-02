import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockDb } from '@/mocks/db';
import { renderRoutes } from '@/test/render';
import { AppLayout } from './AppLayout';

const layoutOnly = [{ path: '/', element: <AppLayout /> }];

const navigationLabels = () =>
  within(screen.getByRole('navigation', { name: 'Principal' }))
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('layout', () => {
  it('mostra ao visitante só as páginas públicas, com entrar e cadastrar', async () => {
    renderRoutes('/', layoutOnly);

    expect(await screen.findByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar');
    expect(navigationLabels()).toEqual(['Ofertas', 'Catálogo']);
    expect(screen.getByRole('link', { name: 'Cadastrar' })).toHaveAttribute('href', '/cadastro');
  });

  it('mostra a biblioteca e o menu da conta ao jogador da sessão', async () => {
    mockDb.signIn('nina');
    renderRoutes('/', layoutOnly);

    expect(await screen.findByRole('button', { name: 'Conta de Nina' })).toBeInTheDocument();
    expect(navigationLabels()).toEqual(['Ofertas', 'Catálogo', 'Biblioteca']);
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
  });

  it('mostra "Meus jogos" só a quem é desenvolvedor', async () => {
    mockDb.signIn('cajueiro');
    renderRoutes('/', layoutOnly);

    await screen.findByRole('button', { name: 'Conta de Estúdio Cajueiro' });
    expect(navigationLabels()).toEqual(['Ofertas', 'Catálogo', 'Biblioteca', 'Meus jogos']);
  });

  it('sair encerra a sessão na API e volta ao visitante', async () => {
    mockDb.signIn('nina');
    renderRoutes('/', layoutOnly);

    const account = await screen.findByRole('button', { name: 'Conta de Nina' });
    fireEvent.pointerDown(account, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sair' }));

    expect(await screen.findByRole('link', { name: 'Entrar' })).toBeInTheDocument();
    await waitFor(() => expect(mockDb.currentUser()).toBeNull());
  });

  it('credita a fonte das ofertas no rodapé', () => {
    renderRoutes('/', layoutOnly);

    expect(screen.getByRole('contentinfo')).toHaveTextContent('Dados: CheapShark');
  });
});
