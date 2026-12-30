import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PassoMetas } from '../components/implantacao/PassoMetas';
import * as okrs from '../data/okrsLocalStore';
import * as store from '../data/implantacaoStore';
import type { Implantacao, PropostaOkr } from '../services/metasApi';

const tema = (id: string, comFicha: boolean) => ({
  id, nome: `Assunto ${id}`, pastaSigla: 'SES', congelado: false, sugerida: false,
  indicador: comFicha
    ? { nome: 'Número', valor: 14.2, unidade: '%', ano: '2024', comparacao: { posicao: 25, total: 33, mediana: 10.8 } }
    : null,
  nota: null,
});
const prioridade = (id: string, extra: object = {}) => ({
  id, metaId: null, medicao: null, enviadaEm: null, situacao: 'INCOMPLETA', falta: ['a meta'],
  termos: null, termosEnviados: null, resposta: null, ...extra,
});
const proposta = {
  objetivo: 'Reduzir o problema.',
  resultados: [{ descricao: 'Chegar lá', valor_inicial: 14.2, valor_alvo: 11.5, unidade: '%', base_do_alvo: 'Metade da distância.' }],
  acoes: [{ acao: 'Mapear os locais.', fontes: [] }],
  numeros_a_conferir: ['37'],
} as unknown as PropostaOkr;

const abrir = (candidatas: object[], prioridades: object[]) =>
  render(
    <PassoMetas
      dados={{ ciclo: '2027', candidatas, prioridades } as unknown as Implantacao}
      ocupado={false}
      podeEditar
      irPara={vi.fn()}
      executar={async (acao) => {
        await acao();
        return true;
      }}
    />
  );
const clicar = (nome: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nome }));

afterEach(() => vi.restoreAllMocks());

test('a IA só escreve quando pedem, e o rascunho não grava nada', async () => {
  const pedir = vi.spyOn(okrs, 'proporOkrComIA').mockResolvedValue(proposta);
  const gravar = vi.spyOn(store, 'mudarPrioridade').mockResolvedValue();
  abrir([tema('a', true)], [prioridade('a')]);
  const painel = screen.getByRole('region', { name: 'Meta de Assunto a' });
  expect(painel.textContent).toContain('Hoje em Joinville · 2024');
  expect(painel.textContent).toContain('dez/2027');
  expect(pedir).not.toHaveBeenCalled();
  expect(screen.queryByText('Rascunho')).toBeNull();

  clicar('Pedir rascunho à IA');
  expect(await screen.findByText('Rascunho')).toBeTruthy();
  expect(painel.textContent).toContain('De 14,2% para 11,5%');
  expect(painel.textContent).toContain('a conferir: 37');
  expect(gravar).not.toHaveBeenCalled();

  clicar('Revisar e criar a meta');
  const formulario = within(screen.getByRole('dialog'));
  expect((formulario.getByLabelText('Objetivo') as HTMLTextAreaElement).value).toBe('Reduzir o problema.');
});

test('se a IA falha, a tela oferece escrever à mão ou tentar de novo', async () => {
  const pedir = vi.spyOn(okrs, 'proporOkrComIA').mockRejectedValue(new Error('Sem crédito.'));
  abrir([tema('b', true)], [prioridade('b')]);
  clicar('Pedir rascunho à IA');
  const aviso = within(await screen.findByRole('alert'));
  expect(aviso.getByText('A IA não respondeu')).toBeTruthy();
  expect(aviso.getByRole('button', { name: 'Escrever a meta' })).toBeTruthy();
  clicar('Tentar de novo');
  await waitFor(() => expect(pedir).toHaveBeenCalledTimes(2));
});

test('sem ficha não há pedido à IA, e o número que falta aparece como sem dado', () => {
  abrir([tema('c', false)], [prioridade('c')]);
  expect(screen.queryByRole('button', { name: 'Pedir rascunho à IA' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Escrever a meta' })).toBeTruthy();
  expect(screen.getByRole('region').textContent).toContain('Sem dado');
});

test('abre no pedido de ajuste da Pasta, e trocar de assunto troca o painel', () => {
  const termos = { objetivo: 'Meta pronta', alvos: [], prazo: '2027-10-31', medicao: 'x' };
  abrir(
    [tema('d', true), tema('e', true)],
    [
      prioridade('d'),
      prioridade('e', { termos, falta: [], situacao: 'AJUSTE', resposta: { situacao: 'AJUSTE', texto: 'Prazo curto.', em: '2027-01-08' } }),
    ]
  );
  const painel = screen.getByRole('region', { name: 'Meta de Assunto e' });
  expect(painel.textContent).toContain('Prazo curto.');
  expect(painel.textContent).toContain('out/2027');
  clicar(/^Assunto d/);
  expect(screen.getByRole('region', { name: 'Meta de Assunto d' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Meta de Assunto e' })).toBeNull();
});

test('trocar de assunto não perde o rascunho da IA', async () => {
  vi.spyOn(okrs, 'proporOkrComIA').mockResolvedValue(proposta);
  abrir([tema('g', true), tema('h', true)], [prioridade('g'), prioridade('h')]);
  clicar('Pedir rascunho à IA');
  await screen.findByText('Rascunho');
  clicar(/^Assunto h/);
  clicar(/^Assunto g/);
  expect(screen.getByRole('region').textContent).toContain('Reduzir o problema.');
});

test('a forma de medir é gravada ao sair do campo, só se mudou', () => {
  const gravar = vi.spyOn(store, 'mudarPrioridade').mockResolvedValue();
  abrir([tema('f', true)], [prioridade('f')]);
  const campo = screen.getByLabelText(/^Como será medido/);
  fireEvent.blur(campo);
  expect(gravar).not.toHaveBeenCalled();
  fireEvent.change(campo, { target: { value: 'Todo mês' } });
  fireEvent.blur(campo);
  expect(gravar).toHaveBeenCalledWith('f', { medicao: 'Todo mês' });
});
