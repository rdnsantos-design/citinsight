import { defineConfig, devices } from '@playwright/test';

// Abre as telas num Chrome de verdade, com o servidor de verdade e um banco SQLite novo.
const API = 'http://127.0.0.1:8123';
const SITE = 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: { baseURL: SITE, channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' },
  projects: [
    { name: 'computador', use: { viewport: { width: 1366, height: 768 } } },
    { name: 'celular', use: { ...devices['Pixel 7'], channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome' } },
  ],
  webServer: [
    {
      command: `${process.env.PYTHON ?? 'python'} -m uvicorn backend.main:app --port 8123`,
      cwd: '..',
      env: { DATABASE_URL: `sqlite:////tmp/citinsight-e2e-${process.pid}.db`, GEMINI_API_KEY: '' },
      url: `${API}/`,
      timeout: 120_000,
    },
    {
      command: 'npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort',
      env: { VITE_API_URL: API },
      url: SITE,
      timeout: 120_000,
    },
  ],
});
