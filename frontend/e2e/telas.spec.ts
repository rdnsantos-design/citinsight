import { expect, test, type Page } from '@playwright/test';

const TELAS = [
  '/',
  '/implantacao',
  '/acompanhamento',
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
  '/status-do-banco',
  '/eleicoes',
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
  '/arrecadacao/casos/iss',
  '/arrecadacao/casos/iss_notas_nacionais',
  '/arrecadacao/casos/iss_relatorios',
  '/arrecadacao/casos/iptu',
  '/arrecadacao/resumo',
  '/arrecadacao/mensal',
  '/arrecadacao/evolucao',
  '/arrecadacao/comparar',
  '/arrecadacao/economia',
  '/arrecadacao/aliquotas',
  '/arrecadacao/legislacao',
  '/arrecadacao/casos/iptu_deducoes',
  '/arrecadacao/fontes',
  '/cidadao',
  '/cidadao/indicadores',
  '/cidadao/catalogo',
  '/cidadao/catalogo?grupo=todos',
  '/cidadao/oportunidades',
  '/cidadao/oportunidades/orientar-na-entrada',
  '/cidadao/jornadas',
  '/cidadao/jornadas/exame-de-laboratorio',
  '/cidadao/jornadas/abordagem-social',
  '/cidadao/percepcao',
  '/cidadao/servicos/obter-atendimento-de-emergencia-em-saude',
  '/cidadao/servicos/reclamar-ou-sugerir-manutencao-de-via-publica-pavimentada',
  '/cidadao/servicos/obter-certidao-negativa-de-debitos-cnd',
  '/cidadao/servicos/acionar-servico-especializado-em-abordagem-social-seas',
  '/cidadao/servicos/registrar-manifestacao-a-ouvidoria',
  '/cidadao/servicos/requerer-castracao-de-animal-domestico',
  '/cidadao/servicos/realizar-inscricao-em-cursos-da-casa-da-cultura',
  '/cidadao/servicos/visitar-parque-zoobotanico',
  '/cidadao/servicos/obter-consulta-com-enfermeiro-na-atencao-basica',
  '/cidadao/servicos/requerer-certificado-de-vistoria-e-conclusao-de-obra-cvco',
  '/cidadao/servicos/posto-de-saude',
  '/cidadao/servicos/creche',
  '/cidadao/servicos/iluminacao',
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

// Um celular pequeno: o que passa da largura da tela fica cortado ou obriga a arrastar a página.
test.describe('no celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'só no celular');
  test.use({ viewport: { width: 360, height: 740 } });

  for (const endereco of TELAS) {
    test(`${endereco} cabe na largura do celular`, async ({ page }) => {
      await page.goto(endereco);
      await esperarTela(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    });
  }

  test('a lista de cidades abre inteira dentro da tela', async ({ page }) => {
    await page.goto('/indices/igma');
    await esperarTela(page);
    await page.getByRole('button', { name: /Cidade Referência/ }).click();
    const lista = await page.getByRole('dialog', { name: 'Selecionar Cidade Referência' }).boundingBox();
    expect(lista!.x).toBeGreaterThanOrEqual(0);
    expect(lista!.x + lista!.width).toBeLessThanOrEqual(360);
  });

  test('os três módulos cabem no alto, e a troca de cidade fica em Mais', async ({ page }) => {
    await page.goto('/cidadao');
    await esperarTela(page);
    const alto = page.getByRole('banner').first();
    await expect(alto.getByRole('link')).toHaveCount(3);
    for (const link of await alto.getByRole('link').all()) await expect(link).toBeInViewport({ ratio: 0.99 });
    await expect(alto.getByRole('button')).toHaveCount(0);
    await page.getByRole('button', { name: 'Mais' }).click();
    await page.getByRole('button', { name: 'Trocar cidade' }).click();
    await expect(page.getByRole('dialog', { name: 'Selecionar Cidade Referência' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  });

  test('a aba aberta aparece mesmo quando fica no fim da faixa', async ({ page }) => {
    await page.goto('/pastas/SES?aba=consultor');
    await esperarTela(page);
    await expect(page.getByRole('tab', { name: 'Estudo da IA' })).toBeInViewport({ ratio: 0.99 });
  });
});

test('Voltar retorna à tela anterior no mesmo ponto da página', async ({ page }) => {
  await page.goto('/');
  await esperarTela(page);
  const botao = page.getByRole('main').getByRole('button', { name: /^SED / });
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

test('em Alíquotas, dá para comparar com uma cidade escolhida', async ({ page }) => {
  await page.goto('/arrecadacao/aliquotas');
  await esperarTela(page);
  await page.getByLabel('Comparar com').selectOption({ label: 'São Bernardo do Campo (SP)' });
  await expect(page.getByText(/A conta usa \d+ de 200 serviços/)).toBeVisible();
  await page.getByRole('button', { name: /^Alíquota maior/ }).click();
  await expect(page.getByRole('columnheader', { name: 'São Bernardo do Campo' })).toBeVisible();
  const [largura, tela] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(largura).toBeLessThanOrEqual(tela);
});

test('no caso do ISS, dá para ver como as cidades fazem e filtrar', async ({ page }) => {
  await page.goto('/arrecadacao/casos/iss');
  await esperarTela(page);
  await expect(page.getByText('18 tarefas. Abra uma para ver o que há em cada cidade.')).toBeVisible();
  await page.getByText('Medir o resultado de cada ação').click();
  await expect(page.getByText('Não sabemos:').last()).toBeVisible();
  await page.getByText('Ver os sistemas contratados (5)').click();
  await page.getByText('Ver o tamanho do trabalho em São Bernardo do Campo').click();
  await page.getByLabel('O estudo').getByLabel(/^Cidade/).selectOption({ label: 'Sorocaba' });
  await expect(page.getByText(/de 18 tarefas com documento neste filtro/)).toBeVisible();
  await page.getByText('Perceber quem para de emitir nota').click();
  await expect(page.getByText(/Respondeu "Sim, manualmente"/).first()).toBeVisible();
  const [largura, tela] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(largura).toBeLessThanOrEqual(tela);
});
