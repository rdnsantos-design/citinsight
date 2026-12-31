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

test('depois da escolha, os cinco piores continuam, com a marca no que é prioridade', () => {
  comImplantacao({
    candidatas: [tema('Obesidade', 32), comMeio, tema('Creche', 5)],
    prioridades: [{ id: 'Obesidade', situacao: 'INCOMPLETA' }, { id: 'Creche', situacao: 'CONFIRMADA' }],
  });
  const abrir = vi.fn();
  render(<Prioridades onAbrir={abrir} />);
  const linhas = screen.getAllByRole('listitem');
  expect(linhas.map((l) => l.textContent?.includes('Prioridade'))).toEqual([true, false, true]);
  expect(linhas[0].textContent).toContain('Meta: incompleta');
  expect(screen.getByText('2 de 5 prioridades escolhidas')).toBeTruthy();
  // Feita a escolha, a IA não sugere outra.
  expect(screen.queryByRole('button', { name: 'Ver a sugestão da IA' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Rever as escolhas' }));
  expect(abrir).toHaveBeenCalledOnce();
});

test('escolha fora dos cinco piores aparece em lista própria', () => {
  comImplantacao({
    candidatas: [30, 29, 28, 27, 26, 3].map((n) => tema(`P${n}`, n)),
    prioridades: [{ id: 'P3', situacao: 'PRONTA' }],
  });
  render(<Prioridades onAbrir={vi.fn()} />);
  expect(screen.getByText('Outras prioridades escolhidas')).toBeTruthy();
  expect(screen.getAllByRole('listitem')).toHaveLength(6);
  expect(screen.getAllByRole('listitem')[5].textContent).toContain('P3Prioridade');
});

test('a abertura mostra o lugar no ranking e o passo do ano; cidade sem posição não ganha uma', () => {
  comImplantacao({});
  const abrir = vi.fn();
  const { rerender } = render(<Destaque onAbrirAcompanhamento={vi.fn()} onAbrirImplantacao={abrir} posicao={{ posicao: 19, total: 423 }} />);
  expect(screen.getByRole('heading').textContent).toMatch(/^19ª de 423 em competitividade\.Veja onde ainda dá para melhorar/);
  fireEvent.click(screen.getByRole('button', { name: 'Ver todos e escolher' }));
  expect(abrir).toHaveBeenCalledOnce();
  rerender(<Destaque onAbrirAcompanhamento={vi.fn()} onAbrirImplantacao={abrir} posicao={null} />);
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
        pasta('SEPROT', 'SEM_DADOS', [{ nome: 'Área de risco', desatualizado: true, ano_competencia: 2022, valor_base: 8 }]),
        pasta('SES', 'VERMELHO', [
          { ano_competencia: 2024, valor_base: 1 },
          { ano_competencia: 2025, valor_base: 2 },
          { ano_competencia: 2020, valor_base: 2, desatualizado: true },
        ]),
      ]}
    />
  );
  expect(screen.getByRole('button', { name: /^SES/ }).textContent).toContain('Dados de 2024 a 2025');
  expect(screen.getByRole('button', { name: /^GAP/ }).textContent).toContain('GabineteNão é medido por indicador');
  const seprot = screen.getByRole('button', { name: /^SEPROT/ });
  expect(seprot.textContent).toContain('o número é de 2022');
  expect(seprot.className).not.toMatch(/rose|emerald/);
  fireEvent.click(seprot);
  expect(abrir).toHaveBeenCalledWith('SEPROT');
});
