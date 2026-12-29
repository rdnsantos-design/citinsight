import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import App from '../App';
import { getIpsPlanilhaRanking, getIpsPlanilhaResumo } from '../services/api';
import * as cobrancas from '../components/cobrancas/PainelCobrancas';

afterEach(() => vi.restoreAllMocks());

const menu = () => within(screen.getByRole('navigation', { name: 'Navegação principal' }));

test.each([
  'Visão da Prefeita',
  'Visão do Secretário',
  'Rankings e Temas em Comum',
  'Metas e Projetos',
  'Arrecadação',
  'Todas as Pastas (25)',
  'Ouvidoria (Voz do Cidadão)',
  'Comparar Cidades',
])('%s abre mesmo com o servidor fora do ar', async (nome) => {
  render(<App />);
  fireEvent.click(menu().getByText(nome));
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
  expect(menu().getByText('Arrecadação')).toBeTruthy();
  expect(screen.getAllByText(/Todos os Índices Acompanhados/).length).toBeGreaterThan(0);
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
