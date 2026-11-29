import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { SessionUser } from '@/shared/lib/session';
import { AppLayout } from './AppLayout';

const player: SessionUser = { id: '1', username: 'nina', displayName: 'Nina', roles: ['player'] };
const developer: SessionUser = { ...player, roles: ['player', 'dev'] };

function renderLayout(user: SessionUser | null) {
  const router = createMemoryRouter([{ path: '/', element: <AppLayout user={user} /> }]);
  render(<RouterProvider router={router} />);
}

const navigationLabels = () =>
  within(screen.getByRole('navigation', { name: 'Principal' }))
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('layout', () => {
  it('mostra ao visitante só as páginas públicas, com entrar e cadastrar', () => {
    renderLayout(null);

    expect(navigationLabels()).toEqual(['Ofertas', 'Catálogo']);
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar');
    expect(screen.getByRole('link', { name: 'Cadastrar' })).toHaveAttribute('href', '/cadastro');
  });

  it('mostra a biblioteca e o menu da conta ao jogador', () => {
    renderLayout(player);

    expect(navigationLabels()).toEqual(['Ofertas', 'Catálogo', 'Biblioteca']);
    expect(screen.getByRole('button', { name: 'Conta de Nina' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
  });

  it('mostra "Meus jogos" só a quem é desenvolvedor', () => {
    renderLayout(developer);

    expect(navigationLabels()).toEqual(['Ofertas', 'Catálogo', 'Biblioteca', 'Meus jogos']);
  });

  it('credita a fonte das ofertas no rodapé', () => {
    renderLayout(null);

    expect(screen.getByRole('contentinfo')).toHaveTextContent('Dados: CheapShark');
  });
});
