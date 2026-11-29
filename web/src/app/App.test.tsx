import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App';

it('mostra o nome da plataforma', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: 'Plataforma de Jogos' })).toBeInTheDocument();
});
