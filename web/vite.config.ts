import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true, // o CORS local do S3 libera exatamente esta origem
      // Mesma origem que em produção: /api vai para a API local, sem CORS.
      proxy: { '/api': env.API_PROXY_TARGET || 'http://localhost:3000' },
    },
  };
});
