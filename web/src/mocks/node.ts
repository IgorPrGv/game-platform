import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/** Simulações nos testes (Vitest). */
export const server = setupServer(...handlers);
