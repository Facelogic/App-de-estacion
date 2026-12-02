import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5190,
    // Like vercel.json in production: "/api" is the backend, so the browser sees a single origin
    // (no CORS) and keeps the session cookie.
    proxy: {
      '/api': { target: 'https://backend-silk-nine-54.vercel.app', changeOrigin: true },
    },
  },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
});
