import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { createApi } from './server/api.ts';

// The /api proxy (listing reader) runs inside the dev server, so `npm run dev` has it too.
// Keys stay on the server; the browser only ever sees /api/health and /api/read.
function muatApi(): Plugin {
  return {
    name: 'muat-api',
    configureServer(server) {
      server.middlewares.use(createApi(fileURLToPath(new URL('.', import.meta.url))));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createApi(fileURLToPath(new URL('.', import.meta.url))));
    },
  };
}

// Relative base so the same build runs on Cloudflare Pages, any static host, or from a local folder.
export default defineConfig({
  base: './',
  plugins: [react(), muatApi()],
  worker: { format: 'es' },
});
