import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative base so the same build runs on GitHub Pages, any static host, or from a local folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  worker: { format: 'es' },
});
