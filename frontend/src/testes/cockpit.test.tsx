import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { CartaoDecisao } from '../components/acompanhamento/CartaoDecisao';
import { PassoPrioridades } from '../components/implantacao/PassoPrioridades';
import { Placar } from '../components/prefeita/Placar';
import * as store from '../data/implantacaoStore';
import * as okrs from '../data/okrsLocalStore';
import type { Acompanhamento, CobrancaIA, Implantacao, LinhaResumo, PropostaOkr } from '../services/metasApi';
import { assuntosPrincipais } from '../utils/assuntosDaPrefeita';

const tema = (n: number, extra: object = {}) => ({
  id: `t${n}`,
  nome: `Assunto ${n}`,
  pastaSigla: 'SES',
  sugerida: n <= 5,
  motivoSugestao: n <= 5 ? 'Está entre as cinco maiores notas.' : 'Há 5 assuntos com nota maior.',
  congelado: false,
  medicao: 'Uma vez por mês',
  motivo: null,
  fonte: 'Teste',
  indicador: { nome: 'Número', valor: 10, unidade: '%', ano: '2025', comparacao: null },
  nota: {
    valor: 90 - n, distancia: 80, importancia: 100, peso: 40, classe: 'Básico', municipal: true,
    posicao: 25, totalCidades: 33, quaseAtendido: false, antiga: false, medido: 10, unidade: '%',
  },
  avisos: null,
  ...extra,
});

const dados = (extra: object = {}) =>
  ({
    ciclo: '2027',
    versao: null,
    ativadaEm: null,
    pesosNota: { distancia: 40, importancia: 35, peso: 25 },
    candidatas: [1, 2, 3, 4, 5, 6, 7].map((n) => tema(n)),
    prioridades: [],
    respostas: {},
    metodo: null,
    consultarAntes: [],
    resumo: 'SEGUNDA',
    ...extra,
  }) as unknown as Implantacao;

const abrir = (d = dados(), irPara = vi.fn()) => {
  render(
    <PassoPrioridades
      dados={d}
      ocupado={false}
      podeEditar
      irPara={irPara}
      executar={async (acao) => {
        await acao();
        return true;
      }}
    />
  );
  return irPara;
};
const clicar = (nome: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nome }));
const titulo = () => within(screen.getByLabelText('Assunto em decisão')).getByRole('heading').textContent;

test('mostra o critério primeiro, nada vem marcado e a IA só opina quando a prefeita pede', async () => {
  const proposta = {
    resultados: [
      { descricao: 'Chegar lá', valor_inicial: 10, valor_alvo: 20, unidade: '%', base_do_alvo: 'Base.' },
    ],
  } as unknown as PropostaOkr;
  const pedido = vi.spyOn(okrs, 'proporOkrComIA').mockResolvedValue(proposta);
  abrir();
  expect(titulo()).toBe('Como os assuntos foram ordenados');
  expect(screen.getByText('Escolha pelo menos uma prioridade')).toBeTruthy();
  clicar('Concordo com o critério');
  expect(titulo()).toBe('Assunto 1');
  expect(screen.queryByText(/A IA também escolheria/)).toBeNull();
  expect(pedido).not.toHaveBeenCalled();
  clicar('Ver a sugestão da IA');
  expect(screen.getByText(/A IA também escolheria/)).toBeTruthy();
  expect(await screen.findByText(/de 10% para 20%/)).toBeTruthy();
  // No assunto seguinte, a opinião volta a ficar escondida.
  clicar('Não agora');
  expect(titulo()).toBe('Assunto 2');
  expect(screen.queryByText(/A IA também escolheria/)).toBeNull();
  pedido.mockRestore();
});

test('grava as três respostas, e só cabem cinco prioridades', async () => {
  const salvar = vi.spyOn(store, 'salvarImplantacao').mockResolvedValue();
  const irPara = abrir();
  clicar('Quero discutir o critério');
  clicar('Discutir no colegiado');
  for (let i = 0; i < 5; i += 1) clicar('Concordo, é prioridade');
  expect(titulo()).toBe('Assunto 7');
  expect((screen.getByRole('button', { name: 'Concordo, é prioridade' }) as HTMLButtonElement).disabled).toBe(true);
  clicar('Não agora');
  expect(titulo()).toMatch(/já viu os 7 assuntos/);
  clicar('Continuar para as metas');
  await waitFor(() => expect(irPara).toHaveBeenCalledWith(1));
  const enviado = salvar.mock.calls[0][0];
  expect(enviado.prioridades?.map((p) => p.id)).toEqual(['t2', 't3', 't4', 't5', 't6']);
  expect(enviado.respostas).toEqual({ t1: 'COLEGIADO', t7: 'NAO' });
  expect(enviado.metodo).toBe('DISCUTIR');
  salvar.mockRestore();
});

test('quem sai no meio volta para o assunto seguinte, com as respostas guardadas', () => {
  const { unmount } = render(
    <PassoPrioridades dados={dados()} ocupado={false} podeEditar irPara={vi.fn()} executar={vi.fn()} />
  );
  clicar('Concordo com o critério');
  clicar('Concordo, é prioridade');
  unmount();
  abrir();
  expect(titulo()).toBe('Assunto 2');
  expect(screen.getByText('1 prioridade escolhida')).toBeTruthy();
});

test('um servidor da versão anterior não recebe campos que não conhece', async () => {
  const salvar = vi.spyOn(store, 'salvarImplantacao').mockResolvedValue();
  abrir(dados({ respostas: undefined, metodo: undefined }));
  clicar('Concordo com o critério');
  clicar('Concordo, é prioridade');
  clicar('Continuar para as metas');
  await waitFor(() => expect(salvar).toHaveBeenCalled());
  expect(Object.keys(salvar.mock.calls[0][0])).toEqual(['prioridades']);
  salvar.mockRestore();
});

test('a fila deixa de fora o que não pede decisão e inclui o que tem aviso', () => {
  const nota = tema(1).nota;
  const lista = [
    ...Array.from({ length: 14 }, (_, i) => tema(i + 1)),
    tema(20, { avisos: { queda: { de: 1, para: 2 } } }),
    tema(21, { nota: { ...nota, municipal: false } }),
    tema(22, { congelado: true, avisos: { queda: { de: 1, para: 2 } } }),
    tema(23, { nota: { ...nota, valor: null } }),
  ] as unknown as Implantacao['candidatas'];
  expect(assuntosPrincipais(lista).map((c) => c.id)).toEqual([
    ...Array.from({ length: 12 }, (_, i) => `t${i + 1}`),
    't20',
  ]);
});

const linha = (extra: Partial<LinhaResumo>): LinhaResumo =>
  ({
    id: 'a', nome: 'Creche', pastaSigla: 'SED', resultado: 'Crianças na fila', unidade: 'crianças',
    partida: 4713, medido: 4500, medidoEm: '2027-03-20', alvo: 3500, prazo: '2027-12-31',
    andouPct: 18, esperadoPct: 21, ultimaMedicao: '2027-03-20', mesFaltando: null,
    situacao: 'NO_RITMO', meses: [], ...extra,
  }) as LinhaResumo;

const placar = (quadro: LinhaResumo[], itens: object[] = []) => {
  const resumo = { data: '2027-04-05', quadro, feitos: [], decisoes: [] };
  const acompanhamento = {
    ciclo: '2027', quando: 'SEGUNDA', proximoResumo: '2027-04-12', resumo, itens,
  } as unknown as Acompanhamento;
  render(<Placar acompanhamento={acompanhamento} resumo={resumo} onAbrir={() => undefined} />);
};

test('o placar põe a decisão no assunto dela, no alto, e não inventa ritmo sem medição', () => {
  placar(
    [
      linha({}),
      linha({
        id: 'b', nome: 'Esgoto', pastaSigla: 'CAJ', medido: null, medidoEm: null, andouPct: null,
        esperadoPct: null, situacao: 'AGUARDA_MEDICAO',
      }),
      linha({
        id: 'c', nome: 'Trânsito', pastaSigla: 'DETRANS', andouPct: 10, esperadoPct: 25,
        situacao: 'FORA_DO_RITMO', meses: [{ mes: '2027-01', situacao: 'FALTOU' }],
      }),
    ],
    [
      {
        chave: 'x', nome: 'Trânsito', pastaSigla: 'DETRANS', fase: 'PREFEITA', motivo: 'RESPONDEU',
        analises: [], pendente: null, cobrancas: 1, assunto: 'Ritmo',
      },
    ]
  );
  const linhas = screen.getAllByRole('listitem');
  expect(linhas[0].textContent).toContain('Trânsito');
  expect(within(linhas[0]).getByRole('button', { name: 'Decidir sobre Trânsito' })).toBeTruthy();
  expect(within(linhas[0]).getByText('0,4')).toBeTruthy();
  expect(within(linhas[0]).getByLabelText('Mês a mês. jan: sem medição')).toBeTruthy();
  expect(linhas[2].textContent).toContain('Sem dado');
  expect(within(linhas[2]).getByLabelText('Caminho até o alvo: sem dado')).toBeTruthy();
});

test('na decisão, as perguntas da IA só aparecem quando a prefeita pede', () => {
  const item = {
    chave: 'x', nome: 'Creche', pastaSigla: 'SED', fase: 'PREFEITA', motivo: 'RESPONDEU',
    pendente: null, cobrancas: 1, assunto: 'Ritmo',
    analises: [
      {
        origem: 'IA', completa: true, faltou: [], pontos: [], casos: [], mensagemId: 'm',
        perguntas: ['Quantas vagas abrem em maio?'], resumo: 'A Pasta explicou.', em: '2027-04-05',
      },
    ],
  } as unknown as CobrancaIA;
  render(<CartaoDecisao item={item} />);
  expect(screen.queryByText('Quantas vagas abrem em maio?')).toBeNull();
  clicar('Ver a sugestão da IA');
  expect(screen.getByText('Quantas vagas abrem em maio?')).toBeTruthy();
});
