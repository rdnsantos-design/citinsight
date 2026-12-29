import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BASE_DOCUMENTAL = fileURLToPath(new URL('../docs/knowledge/', import.meta.url));

/** Quantas fichas cada Pasta tem e quais têm documento próprio, contados nas pastas do repositório. */
function lerBaseDasPastas() {
  const markdown = (pasta: string) => readdirSync(BASE_DOCUMENTAL + pasta).filter((nome) => nome.endsWith('.md'));
  const bibliotecas = readdirSync(BASE_DOCUMENTAL + 'biblioteca', { withFileTypes: true });
  return {
    fichas: Object.fromEntries(
      bibliotecas
        .filter((item) => item.isDirectory())
        .map(({ name }) => [name.toUpperCase(), markdown(`biblioteca/${name}`).length])
    ),
    documentos: markdown('')
      .filter((nome) => nome !== 'FONTES_E_METODOLOGIAS.md')
      .map((nome) => nome.replace('.md', '').toUpperCase()),
  };
}

export default defineConfig({
  define: { __BASE_DAS_PASTAS__: JSON.stringify(lerBaseDasPastas()) },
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
