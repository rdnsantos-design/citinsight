import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import App from '../App';
import { getIpsPlanilhaRanking, getIpsPlanilhaResumo } from '../services/api';
import * as cobrancas from '../components/cobrancas/PainelCobrancas';

afterEach(() => vi.restoreAllMocks());

const parte = (nome: string) => within(screen.getByRole('navigation', { name: nome }));

test.each([
  ['Gestão', 'Gestão', 'Visão da Prefeita'],
  ['Gestão', 'Gestão', 'Prioridades do ano'],
  ['Gestão', 'Gestão', 'Pastas e metas'],
  ['Gestão', 'Gestão', 'Colegiado'],
  ['Arrecadação', 'Arrecadação', 'Oportunidades'],
  ['Arrecadação', 'Arrecadação', 'Fontes e qualidade'],
  ['Cidadão', 'Cidadão', 'Serviços'],
  ['Cidadão', 'Cidadão', 'Percepção da população'],
  ['Cidadão', 'Cidadão', 'Ouvidoria'],
  ['Arrecadação', 'Consultar', 'Índices'],
  ['Gestão', 'Consultar', 'Comparar cidades'],
  ['Cidadão', 'Consultar', 'Eleições'],
  ['Cidadão', 'Sobre os dados', 'Status do banco'],
])('em %s, %s: %s abre mesmo com o servidor fora do ar', async (modulo, menu, nome) => {
  render(<App />);
  fireEvent.click(parte('Módulos').getByText(modulo));
  fireEvent.click(parte(menu).getByText(nome));
  expect(parte('Módulos').getByRole('link', { current: true }).textContent).toContain(modulo);
  expect(parte(menu).getByRole('link', { current: 'page' }).textContent).toBe(nome);
  const principal = within(screen.getByRole('main'));
  expect((await principal.findAllByRole('heading')).length).toBeGreaterThan(0);
  expect(principal.queryByText(/Não foi possível mostrar/)).toBeNull();
});

test('erro nas cobranças não derruba a Visão da Prefeita', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(cobrancas, 'PainelCobrancas').mockImplementation(() => {
    throw new Error('falha de teste');
  });
  render(<App />);
  expect(await screen.findByText('Não foi possível mostrar as cobranças')).toBeTruthy();
  expect(parte('Módulos').getByText('Arrecadação')).toBeTruthy();
  expect(screen.getByText(/Situação das 24 Pastas/)).toBeTruthy();
});

test('sem servidor, as edições anteriores do IPS continuam disponíveis', async () => {
  const [resumo2024, ranking2025] = await Promise.all([
    getIpsPlanilhaResumo({ ano: 2024 }),
    getIpsPlanilhaRanking({ ano: 2025 }),
  ]);
  expect(resumo2024.origem).toBe('snapshot');
  expect(resumo2024.data.ano_selecionado).toBe(2024);
  expect(resumo2024.data.municipio_foco.ips_score).toBe(64.89);
  expect(ranking2025.data.ano).toBe(2025);
});

test('sem servidor, a situação das Pastas não aparece como falta de número', async () => {
  render(<App />);
  expect(await screen.findByText(/A situação das Pastas ainda não carregou/)).toBeTruthy();
  expect(screen.queryByText(/sem número próprio|sem comparação/i)).toBeNull();
  fireEvent.click(parte('Gestão').getByText('Pastas e metas'));
  expect(await screen.findByRole('heading', { name: /ainda não carregou/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: /^SED,/ })).toBeTruthy();
  expect(screen.queryByText(/sem número próprio|sem comparação/i)).toBeNull();
});
