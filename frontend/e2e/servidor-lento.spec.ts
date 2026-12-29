import { expect, test } from '@playwright/test';

// No site, a situação das Pastas já levou 5 segundos: a tela espera e não pede duas vezes.
for (const endereco of ['/', '/pastas', '/pastas/SED']) {
  test(`${endereco} espera um servidor lento, sem repetir o pedido`, async ({ page }) => {
    let pedidos = 0;
    await page.route('**/api/v1/governanca/prefeita-overview', async (rota) => {
      pedidos += 1;
      await new Promise((pronto) => setTimeout(pronto, 8_000));
      await rota.continue();
    });
    const resposta = page.waitForResponse('**/api/v1/governanca/prefeita-overview');
    await page.goto(endereco);
    expect((await resposta).status()).toBe(200);
    await expect(page.getByText('O servidor não respondeu')).toHaveCount(0);
    await expect(page.getByText('Estes números são de uma base de apoio')).toHaveCount(0);
    expect(pedidos).toBe(1);
  });
}
