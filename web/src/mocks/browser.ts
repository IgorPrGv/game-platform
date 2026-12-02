import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/** Modo simulado (`npm run dev:mock`): o navegador responde pela API, sem back-end. */
export const worker = setupWorker(...handlers);
