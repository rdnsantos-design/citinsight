import { expect, test } from '@playwright/test';

// O banco do teste é um só: cada aparelho leva casos diferentes para Gestão.
const CASOS = {
  computador: [
    ['Arrecadação', '/arrecadacao/casos/divida_ativa'],
    ['Cidadão', '/cidadao/servicos/creche'],
  ],
  celular: [
    ['Arrecadação', '/arrecadacao/casos/iptu'],
    ['Cidadão', '/cidadao/servicos/iluminacao'],
  ],
};

test('o caso vira meta em Gestão, e a pessoa sabe de onde veio e como voltar', async ({ page }, info) => {
  for (const [modulo, endereco] of CASOS[info.project.name as keyof typeof CASOS]) {
    const aberto = page.getByRole('navigation', { name: 'Módulos', exact: true }).locator('[aria-current]');
    const etapa = page.getByRole('list', { name: 'Caminho deste caso' }).locator('[aria-current]');
    await page.goto(endereco);
    await expect(aberto).toContainText(modulo);
    await expect(etapa).toContainText('Caso');

    await page.getByRole('button', { name: 'Levar para Gestão' }).click();
    await page.getByRole('button', { name: 'Criar e ir para Gestão' }).click();
    await expect(page).toHaveURL(/\/metas\?meta=/);
    await expect(aberto).toContainText('Gestão');
    await expect(etapa).toContainText('Meta');
    await expect(page.getByText(`Você veio de ${modulo}`)).toBeVisible();

    await page.getByRole('link', { name: 'Voltar ao caso' }).click();
    await expect(page).toHaveURL(new RegExp(`${endereco}$`));
    await expect(aberto).toContainText(modulo);
    await expect(page.getByRole('button', { name: 'Levar para Gestão' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Ver a meta em Gestão' }).click();
    await expect(etapa).toContainText('Meta');
    // Recarregar mantém a página da meta e o caminho de volta.
    await page.reload();
    await expect(page.getByRole('link', { name: 'Voltar ao caso' })).toBeVisible();
  }
});
