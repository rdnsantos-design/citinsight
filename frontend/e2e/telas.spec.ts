import { expect, test, type Page } from '@playwright/test';

const TELAS = [
  '/',
  '/implantacao',
  '/indices/ips-2026',
  '/indices/csc-2026',
  '/indices/iegm-2024',
  '/indices/idgm-2024',
  '/indices/clp-2026',
  '/indices/igma',
  '/prefeita/pastas/SED',
  '/prefeita/pastas/SED?aba=comparar',
  '/prefeita/pastas/SED?aba=consultor',
  '/prefeita/pastas/SED?aba=metas',
  '/secretario',
  '/secretario/pastas/SEFAZ',
  '/ouvidoria',
  '/pastas',
  '/pastas/indicadores',
  '/pastas/CAJ',
  '/pastas/CAJ?aba=arvore',
  '/pastas/CGM',
  '/pastas/SEPROT',
  '/colegiado',
  '/metas',
  '/metas?pasta=SES',
  '/rankings',
  '/rankings/csc',
  '/rankings/iegm',
  '/rankings/matriz',
  '/rankings/importar',
  '/comparar',
  '/comparar/eficiencia',
  '/comparar/series',
  '/comparar/duas_torres',
  '/arrecadacao',
  '/arrecadacao/resumo',
  '/arrecadacao/mensal',
  '/arrecadacao/evolucao',
  '/arrecadacao/comparar',
  '/arrecadacao/economia',
  '/arrecadacao/aliquotas',
  '/arrecadacao/fontes',
  '/configuracoes',
  '/configuracoes/auditoria',
  '/configuracoes/etl',
  '/dados-desatualizados',
];

/** Guarda os erros da página, que não aparecem para quem usa. */
function vigiarErros(page: Page): string[] {
  const erros: string[] = [];
  page.on('pageerror', (erro) => erros.push(erro.message));
  return erros;
}

async function esperarTela(page: Page) {
  await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

for (const endereco of TELAS) {
  test(`abre ${endereco}`, async ({ page }) => {
    const erros = vigiarErros(page);
    await page.goto(endereco);
    await esperarTela(page);
    await expect(page.getByText(/Não foi possível mostrar/)).toHaveCount(0);
    await expect(page.getByText('Esta página não existe')).toHaveCount(0);
    await expect(page.getByText('Estes números são de uma base de apoio')).toHaveCount(0);
    expect(erros).toEqual([]);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(endereco);
  });
}

test('Voltar retorna à tela anterior no mesmo ponto da página', async ({ page }) => {
  await page.goto('/');
  await esperarTela(page);
  const botao = page.getByRole('main').getByRole('button', { name: /^SED:/ });
  await botao.scrollIntoViewIfNeeded();
  const antes = await page.evaluate(() => window.scrollY);
  expect(antes).toBeGreaterThan(500);
  await botao.click();
  await expect(page).toHaveURL(/\/prefeita\/pastas\/SED$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await esperarTela(page);

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - antes))
    .toBeLessThan(150);
});
