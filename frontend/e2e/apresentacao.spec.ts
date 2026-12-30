import { expect, test } from '@playwright/test';

test('com o modo apresentação ligado, escolher prioridades não grava nada', async ({ page, isMobile }) => {
  const gravacoes: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET' && r.method() !== 'OPTIONS') gravacoes.push(`${r.method()} ${r.url()}`);
  });
  await page.goto('/implantacao');
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: 'Mais', exact: true }).click();
  await page.getByRole('switch', { name: 'Modo apresentação' }).click();
  if (isMobile) await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByText(/salvar e enviar estão bloqueados/)).toBeVisible();

  await page.getByRole('checkbox', { name: /É prioridade/ }).first().check();
  const revisar = page.getByRole('button', { name: 'Salvar prioridades e continuar' }).filter({ visible: true }).first();
  await revisar.click();
  const continuar = page.getByRole('button', { name: 'Confirmar e continuar' });
  await expect(page.getByText('Modo apresentação ligado: nada será salvo.')).toBeVisible();
  await expect(continuar).toHaveAttribute('data-bloqueado', '');
  await continuar.click({ force: true });
  await page.reload();
  await expect(page.getByText(/salvar e enviar estão bloqueados/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Escolha até 5 prioridades' })).toBeVisible();
  expect(gravacoes).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Sair do modo apresentação' }).click();
  await revisar.click();
  await expect(continuar).not.toHaveAttribute('data-bloqueado', '');
});

test.describe('no computador', () => {
  test.skip(({ isMobile }) => isMobile, 'só no computador');
  for (const largura of [1024, 1280, 1366]) {
    test(`o alto cabe em ${largura}px com a chave do modo apresentação`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 768 });
      await page.goto('/');
      const alto = page.getByRole('banner').first();
      for (const item of [...(await alto.getByRole('link').all()), ...(await alto.getByRole('button').all()), alto.getByRole('switch')]) {
        await expect(item).toBeInViewport({ ratio: 0.99 });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(largura);
    });
  }
});
