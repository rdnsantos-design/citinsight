import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Destaque } from '../components/prefeita/Destaque';
import * as cobrancas from '../data/cobrancasStore';
import * as acompanhamento from '../data/acompanhamentoStore';
import * as implantacao from '../data/implantacaoStore';
import type { Acompanhamento, Implantacao } from '../services/metasApi';
import { AcompanhamentoView } from '../views/AcompanhamentoView';

const comDados = (dados: object | null, resumo: Acompanhamento | null = null) => {
  vi.spyOn(implantacao, 'useImplantacao').mockReturnValue({
    implantacao: dados as unknown as Implantacao, leitura: 'atualizada',
  });
  vi.spyOn(acompanhamento, 'useAcompanhamento').mockReturnValue(resumo);
};
const abrir = (onAbrirImplantacao = vi.fn()) => {
  render(<AcompanhamentoView onAbrirImplantacao={onAbrirImplantacao} onSelectPasta={vi.fn()} />);
  return onAbrirImplantacao;
};
const tema = { id: 'a', nome: 'Creche', pastaSigla: 'SED' };
const termos = {
  objetivo: 'x', prazo: '2027-12-31', medicao: 'x', alvos: [{ descricao: 'Crianças na fila', de: 4713, para: 3500, unidade: 'crianças' }],
};

beforeEach(() => {
  vi.spyOn(cobrancas, 'useCobrancas').mockReturnValue({ cobrancas: [], leitura: 'atualizada' });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test('sem prioridade escolhida, a tela diz o primeiro passo e não mostra número', () => {
  comDados({ prioridades: [], candidatas: [] });
  const onAbrir = abrir();
  expect(screen.getByText('Nada para decidir agora.')).toBeTruthy();
  expect(screen.queryByText(/SIMULAÇÃO/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Escolher as prioridades' }));
  expect(onAbrir).toHaveBeenCalled();
});

test('antes do primeiro resumo, a meta confirmada aparece sem medição', () => {
  comDados({
    candidatas: [tema],
    prioridades: [{ id: 'a', metaId: 'm1', situacao: 'CONFIRMADA', termos, resposta: null }],
  });
  abrir();
  const meta = within(screen.getByRole('list', { name: 'Metas em acompanhamento' })).getByRole('listitem');
  expect(meta.textContent).toContain('Ainda não começou');
  expect(meta.textContent).toContain('4.713');
  expect(meta.textContent).toContain('Última mediçãoSem dado');
  fireEvent.click(within(meta).getByRole('button', { name: 'Pedir medição: Creche' }));
  expect(screen.getByRole('dialog').textContent).toContain('Cobrar a Pasta SED');
});

test('pedido já aberto não é feito de novo', () => {
  vi.spyOn(cobrancas, 'useCobrancas').mockReturnValue({
    cobrancas: [{ id: 'c', situacao: 'AGUARDANDO_PASTA', pastaSigla: 'SED', metaId: 'm1', assunto: 'x', mensagens: [] }],
    leitura: 'atualizada',
  } as unknown as ReturnType<typeof cobrancas.useCobrancas>);
  comDados({ candidatas: [tema], prioridades: [{ id: 'a', metaId: 'm1', situacao: 'CONFIRMADA', termos, resposta: null }] });
  abrir();
  const botao = screen.getByRole('button', { name: 'Pedido no sistema: Creche' }) as HTMLButtonElement;
  expect(botao.disabled).toBe(true);
});

test('o exemplo simulado tem aviso, não mistura dados reais e não grava nada', () => {
  comDados({ candidatas: [tema], prioridades: [{ id: 'a', metaId: null, situacao: 'CONFIRMADA', termos, resposta: null }] });
  abrir();
  fireEvent.click(screen.getByRole('button', { name: 'Ver exemplo simulado' }));
  expect(screen.getByRole('note').textContent).toContain('SIMULAÇÃO');
  expect(screen.queryByText('Creche')).toBeNull();
  expect(screen.getAllByText('simulada')).toHaveLength(2);
  const presos = screen.getAllByRole('button', { name: /Pedir medição|Pedido no sistema|Decidir sobre|Rever a meta/ });
  expect(presos).toHaveLength(5);
  expect(presos.every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Situação atual' }));
  expect(screen.queryByText(/SIMULAÇÃO/)).toBeNull();
});

test('a abertura diz quantas decisões esperam e leva ao acompanhamento', () => {
  comDados({ candidatas: [], prioridades: [] }, {
    ciclo: '2027', proximoResumo: '2027-03-15',
    resumo: { data: '2027-03-08', quadro: [], feitos: [], decisoes: [] },
    itens: [{ fase: 'PREFEITA', chave: 'x' }, { fase: 'PASTA', chave: 'y' }],
  } as unknown as Acompanhamento);
  const onAbrir = vi.fn();
  render(<Destaque onAbrirImplantacao={vi.fn()} onAbrirAcompanhamento={onAbrir} posicao={null} />);
  expect(screen.getByRole('heading').textContent).toBe('1 decisão espera por você.');
  fireEvent.click(screen.getByRole('button', { name: 'Decidir' }));
  expect(onAbrir).toHaveBeenCalled();
});
