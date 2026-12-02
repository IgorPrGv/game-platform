import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './app/globals.css';

/** No modo simulado (`npm run dev:mock`), o MSW responde pela API antes da primeira chamada. */
async function startMocks() {
  if (import.meta.env.MODE !== 'mock') return;
  const { worker } = await import('./mocks/browser');
  await worker.start({ onUnhandledFrame: 'bypass' });
}

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root não encontrado');

void startMocks().then(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
