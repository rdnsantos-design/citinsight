import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Destaque } from '../components/prefeita/Destaque';
import { Prioridades } from '../components/prefeita/Prioridades';
import { QuadroPastas } from '../components/prefeita/QuadroPastas';
import * as store from '../data/implantacaoStore';
import type { ApiPrefeitaSemaforoPasta } from '../services/api';
import type { Implantacao } from '../services/metasApi';

const tema = (nome: string, posicao: number, extra: object = {}) => ({
  id: nome,
  nome,
  pastaSigla: 'SES',
  sugerida: false,
  congelado: false,
  indicador: null,
  nota: {
    posicao, totalCidades: 33, medido: 34.3, unidade: '%', ano: 'edição 2026', classe: 'Básico',
    municipal: true, quaseAtendido: false, antiga: false,
  },
  ...extra,
});
const comMeio = tema('Rua', 31, {
  indicador: {
    nome: 'Famílias', valor: 207.08, unidade: 'a cada 10 mil famílias', ano: '2025',
    comparacao: { posicao: 31, total: 33, mediana: 82.05 },
  },
});
const comImplantacao = (extra: object) =>
  vi.spyOn(store, 'useImplantacao').mockReturnValue({
    leitura: 'atualizada',
    implantacao: { candidatas: [], prioridades: [], ativadaEm: null, ...extra } as unknown as Implantacao,
  } as ReturnType<typeof store.useImplantacao>);

afterEach(() => vi.restoreAllMocks());

test('cada assunto traz o número com o ano, e a cidade do meio sem número diz por quê', () => {
  comImplantacao({ candidatas: [tema('Obesidade', 32), comMeio, tema('Boa', 3)] });
  render(<Prioridades onAbrir={vi.fn()} />);
  const [obesidade, rua, boa] = screen.getAllByRole('listitem');
  expect(obesidade.textContent).toContain('Joinville · edição 2026');
  expect(within(obesidade).getByText('34,3%').className).toContain('text-rose-700');
  expect(obesidade.textContent).toContain('Sem dadoSó há a posição');
  expect(rua.textContent).toContain('Cidade do meio · 2025');
  expect(within(rua).getByText('82,05')).toBeTruthy();
  // À frente da cidade do meio, o número não fica vermelho.
  expect(within(boa).getByText('34,3%').className).not.toContain('rose');
});

test('a abertura mostra o lugar no ranking e o passo do ano; cidade sem posição não ganha uma', () => {
  comImplantacao({});
  const abrir = vi.fn();
  const { rerender } = render(<Destaque onAbrirImplantacao={abrir} posicao={{ posicao: 19, total: 423 }} />);
  expect(screen.getByRole('heading').textContent).toMatch(/^19ª de 423 em competitividade\.Veja onde ainda dá para melhorar/);
  fireEvent.click(screen.getByRole('button', { name: 'Ver todos e escolher' }));
  expect(abrir).toHaveBeenCalledOnce();
  rerender(<Destaque onAbrirImplantacao={abrir} posicao={null} />);
  expect(screen.getByRole('heading').textContent).toMatch(/^Veja onde/);
  expect(screen.queryByText(/CLP/)).toBeNull();
});

test('Pasta sem dado fica neutra, com o motivo, e toda Pasta abre a página dela', () => {
  const pasta = (sigla: string, semaforo_status: string, indicadores: object[] = []) =>
    ({ sigla, semaforo_status, indicadores, semaforo_motivos: [], total_metas_vencidas: 0 }) as unknown as ApiPrefeitaSemaforoPasta;
  const abrir = vi.fn();
  render(
    <QuadroPastas
      carregada
      onAbrirPastas={vi.fn()}
      onSelectPasta={abrir}
      pastas={[
        pasta('GAP', 'SEM_DADOS'),
        pasta('SEPROT', 'SEM_DADOS', [{ desatualizado: true, ano_competencia: 2022, valor_base: 8 }]),
        pasta('SES', 'VERMELHO', [
          { ano_competencia: 2024, valor_base: 1 },
          { ano_competencia: 2025, valor_base: 2 },
          { ano_competencia: 2020, valor_base: 2, desatualizado: true },
        ]),
      ]}
    />
  );
  expect(screen.getByRole('button', { name: /^SES/ }).textContent).toContain('Dados de 2024 a 2025');
  expect(screen.getByRole('button', { name: /^GAP/ }).textContent).toContain('Sem dadoSem indicador para comparar');
  const seprot = screen.getByRole('button', { name: /^SEPROT/ });
  expect(seprot.textContent).toContain('O número é de 2022');
  expect(seprot.className).not.toMatch(/rose|emerald/);
  fireEvent.click(seprot);
  expect(abrir).toHaveBeenCalledWith('SEPROT');
});
