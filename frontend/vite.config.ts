import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: false,
  },
  test: {
    environment: 'jsdom',
    include: ['src/testes/**/*.test.tsx'],
    setupFiles: ['src/testes/preparo.ts'],
    testTimeout: 20_000,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
});
