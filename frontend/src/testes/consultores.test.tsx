import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { LowPolyAssistant } from '../components/assistant/LowPolyAssistant';
import { CONSULTORES_POR_PASTA, PASTAS_COM_CONSULTOR } from '../data/consultores';
import { obterModeloOkr } from '../data/okrsLocalStore';
import * as api from '../services/api';
import type { Implantacao } from '../services/metasApi';
import { prioridadesParaIa } from '../utils/prioridadesDaPrefeita';

test('cada arquivo de Pasta é encontrado sozinho, na ordem de sempre', () => {
  expect(PASTAS_COM_CONSULTOR).toEqual(expect.arrayContaining(['SAMA', 'SES', 'SED', 'SEINFRA', 'SITEC']));
  expect(PASTAS_COM_CONSULTOR[0]).toBe('SAMA');
  const ids = Object.values(CONSULTORES_POR_PASTA).flatMap((c) => c.matrizIpa.map((item) => item.id));
  for (const consultor of Object.values(CONSULTORES_POR_PASTA)) {
    expect(ids).toEqual(expect.arrayContaining(Object.keys(consultor.termosIpa ?? {})));
  }
  expect(obterModeloOkr('SEFAZ')?.pastaSigla).toBe('SEFAZ');
});

// O jsdom não rola a página.
Element.prototype.scrollIntoView = () => undefined;

const perguntar = async (sigla: string, passo?: { titulo: string; texto: string }) => {
  render(<LowPolyAssistant pastaSigla={sigla} proximoPasso={passo} />);
  fireEvent.change(await screen.findByLabelText(`Pergunte à IA da ${sigla}`, { selector: 'input' }), {
    target: { value: `Qual o diagnóstico da Pasta ${sigla}?` },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Perguntar' }));
};

test.each([
  ['SEFAZ', /a biblioteca desta Pasta tem \d+ fichas com fonte/],
  ['NOVA', /ainda não possui calibração dedicada/],
])('sem servidor, o resumo da %s diz a verdade sobre a biblioteca', async (sigla, texto) => {
  await perguntar(sigla);
  expect(await screen.findByText(texto)).toBeTruthy();
});

test('a IA recebe a nota de Joinville e a das cidades do porte no CSC e no CLP', async () => {
  const envio = vi.spyOn(api, 'enviarPerguntaAssistente').mockRejectedValue(new Error('sem servidor'));
  await perguntar('SEFAZ');
  const eixos = envio.mock.calls[0][0].comparativo_contexto?.eixos ?? [];
  const nota = (nome: string) => eixos.find((e) => e.eixo.includes(nome));
  expect(nota('CSC 2026')?.valor_cidade).toBe(55.9);
  expect(nota('CLP 2026')?.valor_cidade).toBe(59.3);
  expect(eixos.every((e) => e.valor_cidade !== null && e.valor_referencia !== null)).toBe(true);
  envio.mockRestore();
});

test('a IA da Pasta recebe o próximo passo da página, e não a nota de prioridade', async () => {
  const envio = vi.spyOn(api, 'enviarPerguntaAssistente').mockRejectedValue(new Error('sem servidor'));
  const passo = { titulo: 'Criar a meta sobre prevenção do suicídio', texto: 'Joinville está em 26º.' };
  await perguntar('SES', passo);
  expect(envio.mock.calls[0][0].proximo_passo).toEqual(passo);
  expect(await screen.findByText(/Próximo passo da Pasta: Criar a meta sobre prevenção/)).toBeTruthy();
  envio.mockRestore();
});

test('a IA da prefeita recebe a lista da tela e diz que sugestão não é escolha', () => {
  const tema = (id: string, sugerida: boolean) => ({
    id,
    pastaSigla: 'SES',
    nome: `Assunto ${id}`,
    nota: { posicao: 26, totalCidades: 33, medido: null },
    sugerida,
    congelado: false,
    indicador: null,
  });
  const implantacao = {
    candidatas: [tema('a', true), tema('b', false)],
    prioridades: [],
  } as unknown as Implantacao;
  const sugeridas = prioridadesParaIa(implantacao, null);
  expect(sugeridas?.titulo).toMatch(/^Prioridades sugeridas/);
  expect(sugeridas?.situacao).toMatch(/ainda não escolheu/);
  expect(sugeridas?.itens).toEqual(['Assunto a (Pasta SES): 26º de 33 cidades do mesmo porte.']);

  const escolhidas = prioridadesParaIa(
    { ...implantacao, prioridades: [{ id: 'b', situacao: 'CONFIRMADA' }] } as unknown as Implantacao,
    null
  );
  expect(escolhidas?.titulo).toMatch(/escolhidas pela prefeita$/);
  expect(escolhidas?.itens).toHaveLength(1);
  expect(prioridadesParaIa(null, null)).toBeNull();
});
