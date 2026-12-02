import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { mockDb } from './mocks/db';
import { server } from './mocks/node';

// Com os arquivos rodando em paralelo, a primeira tela de cada arquivo pode passar de 1 s.
configure({ asyncUtilTimeout: 5_000 });

// O jsdom não mede elementos; os componentes do Radix só precisam que o observador exista.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// O jsdom também não rola a página; o ScrollRestoration do roteador chama isto a cada navegação.
window.scrollTo = () => {};

// Toda chamada à API nos testes passa pelas simulações do contrato; o resto é erro.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  mockDb.reset();
});
afterAll(() => server.close());
