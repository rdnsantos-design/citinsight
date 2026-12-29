import { expect, test } from '@playwright/test';

const LIMITE_KB = 300;

// Avisa se um `import` novo voltar a juntar todas as telas em um arquivo só.
test('a abertura do site continua leve', async ({ page }) => {
  let bytes = 0;
  page.on('response', async (resposta) => {
    if (!/\/assets\/.*\.(js|css)$/.test(resposta.url())) return;
    bytes += (await resposta.request().sizes()).responseBodySize;
  });
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  console.log(`Abertura: ${Math.round(bytes / 1024)} KB de telas e estilos, compactados`);
  expect(bytes / 1024).toBeLessThan(LIMITE_KB);
});
