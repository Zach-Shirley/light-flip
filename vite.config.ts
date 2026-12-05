import { defineConfig } from 'vite';
import { pwa } from './build/pwa-plugin';

// Base path: BASE_PATH env or `vite build --base=/play/light-flip/`. Defaults to "/".
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [pwa('light-flip')],
  server: { host: '127.0.0.1', port: 5671, strictPort: true },
  preview: { host: '127.0.0.1', port: 5672, strictPort: true },
});
