import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import App from '../App';
import { buildPrefeitaOverviewLocalFallback } from '../data/prefeitaOverviewFallback';
import * as leitura from '../utils/leituraPasta';

afterEach(() => vi.restoreAllMocks());

// O jsdom não rola a página.
Element.prototype.scrollIntoView = () => undefined;

const abrir = (endereco: string) => {
  window.history.replaceState(null, '', endereco);
  return render(<App />);
};
const parte = (nome: string) => within(screen.getByRole('navigation', { name: nome }));
const moduloAberto = () => parte('Módulos').getByRole('link', { current: true }).textContent;
const caminho = () =>
  screen.getByRole('navigation', { name: 'Caminho de navegação' }).textContent ?? '';

test('o botão Voltar retorna à tela anterior', async () => {
  abrir('/');
  fireEvent.click(parte('Módulos').getByText('Arrecadação'));
  expect(window.location.pathname).toBe('/arrecadacao');
  fireEvent.click(parte('Consultar').getByText('Índices'));
  expect(window.location.pathname).toBe('/rankings');

  act(() => window.history.back());
  expect(await screen.findByRole('heading', { name: 'Arrecadação' })).toBeTruthy();
  act(() => window.history.back());
  expect(await screen.findByRole('heading', { name: 'Visão da Prefeita' })).toBeTruthy();
});

test('as telas da base comum ficam no módulo de onde a pessoa veio, também no Voltar', async () => {
  abrir('/cidadao');
  expect(moduloAberto()).toContain('Cidadão');
  fireEvent.click(parte('Consultar').getByText('Índices'));
  expect(moduloAberto()).toContain('Cidadão');
  fireEvent.click(parte('Módulos').getByText('Gestão'));
  expect(moduloAberto()).toContain('Gestão');
  act(() => window.history.back());
  await waitFor(() => expect(moduloAberto()).toContain('Cidadão'));
  cleanup();

  // Pelo endereço, sem módulo de origem, abre em Gestão.
  abrir('/rankings');
  expect(moduloAberto()).toContain('Gestão');
});

test('o menu de Gestão leva às prioridades do ano e marca onde a pessoa está', async () => {
  abrir('/');
  const menu = () => parte('Gestão').getByRole('link', { current: 'page' }).textContent;
  expect(menu()).toBe('Visão da Prefeita');
  fireEvent.click(parte('Gestão').getByText('Prioridades do ano'));
  expect(window.location.pathname).toBe('/implantacao');
  expect(menu()).toBe('Prioridades do ano');
  expect(document.title).toContain('Prioridades do ano');
  expect(moduloAberto()).toContain('Gestão');
});

test('no celular, "Mais" traz o resto do módulo e a base comum', () => {
  abrir('/arrecadacao');
  const atalhos = parte('Atalhos');
  expect(atalhos.getAllByRole('link').map((a) => a.textContent)).toEqual(['Casos', 'Resumo', 'Comparar']);
  fireEvent.click(atalhos.getByRole('button', { name: 'Mais' }));
  const folha = within(screen.getByRole('dialog', { name: 'Mais opções' }));
  expect(folha.queryByText('Oportunidades')).toBeNull();
  expect(folha.getByRole('button', { name: 'Trocar cidade' })).toBeTruthy();
  fireEvent.click(folha.getByText('Alíquotas'));
  expect(window.location.pathname).toBe('/arrecadacao/aliquotas');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('o link de uma Pasta abre direto na aba pedida', async () => {
  abrir('/pastas/SED?aba=metas');
  const aba = await screen.findByRole('tab', { selected: true });
  expect(aba.textContent).toMatch(/Metas/);
  expect(caminho()).toContain('SED');
  expect(document.title).toContain('SED');
});

test('trocar o filtro de Pasta em Metas muda o endereço sem criar passo no Voltar', async () => {
  abrir('/metas');
  const passos = window.history.length;
  fireEvent.change(await screen.findByLabelText('Filtrar por Pasta'), { target: { value: 'SES' } });
  expect(window.location.search).toBe('?pasta=SES');
  expect(window.history.length).toBe(passos);
});

test('dados desatualizados abrem por cima e o Voltar da página retorna à mesma tela', async () => {
  abrir('/indices/ips-2026');
  fireEvent.click((await screen.findAllByText('Ver quais'))[0]);
  expect(window.location.pathname).toBe('/dados-desatualizados');
  fireEvent.click(await screen.findByRole('button', { name: 'Voltar para onde eu estava' }));
  await waitFor(() => expect(window.location.pathname).toBe('/indices/ips-2026'));
});

test('endereço errado mostra um aviso, e não uma tela em branco', () => {
  abrir('/nao-existe');
  expect(screen.getByText('Esta página não existe')).toBeTruthy();
});

test('as abas de Pastas e metas têm endereço próprio', async () => {
  abrir('/pastas');
  fireEvent.click(await screen.findByRole('link', { name: 'Metas e projetos' }));
  expect(window.location.pathname).toBe('/metas');
  fireEvent.click(screen.getByRole('link', { name: 'Indicadores e ações' }));
  expect(window.location.pathname).toBe('/pastas/indicadores');
});

test('a lista de Pastas filtra por situação e abre a página da Pasta', async () => {
  // Aqui o servidor respondeu: sem resposta, a lista não tem situação para filtrar.
  vi.spyOn(leitura, 'carregarLeituraPastas').mockResolvedValue(buildPrefeitaOverviewLocalFallback());
  abrir('/pastas');
  fireEvent.click(await screen.findByRole('button', { name: /^Sem número atual/ }));
  fireEvent.click(await screen.findByRole('button', { name: /^SECOM,/ }));
  expect(window.location.pathname).toBe('/pastas/SECOM');
});

test('a página da Pasta abre no Resumo, e o endereço antigo da comparação segue valendo', async () => {
  abrir('/pastas/SES');
  expect((await screen.findByRole('tab', { selected: true })).textContent).toBe('Resumo');
  // Sem servidor, a tela não escolhe um próximo passo que pode estar errado.
  expect(await screen.findByText(/o próximo passo não aparece/)).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Indicadores' }));
  expect(window.location.search).toBe('?aba=arvore');
  cleanup();

  abrir('/pastas/SES?aba=comparar');
  expect((await screen.findByRole('tab', { selected: true })).textContent).toBe('Indicadores');
  expect(await screen.findByLabelText('Procurar um indicador')).toBeTruthy();
  expect(screen.getAllByText('Comparar com').length).toBeGreaterThan(0);
});
