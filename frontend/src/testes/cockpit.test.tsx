import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { CartaoDecisao } from '../components/acompanhamento/CartaoDecisao';
import { PassoPrioridades } from '../components/implantacao/PassoPrioridades';
import { PainelAcompanhamento } from '../components/acompanhamento/PainelAcompanhamento';
import * as store from '../data/implantacaoStore';
import * as okrs from '../data/okrsLocalStore';
import { prioridadesParaIa } from '../utils/prioridadesDaPrefeita';
import type { Acompanhamento, CobrancaIA, Implantacao, LinhaResumo, PropostaOkr } from '../services/metasApi';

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
    valor: 90 - n, distancia: 80, importancia: 100, autonomia: 100, peso: 40, classe: 'Básico', municipal: true,
    posicao: 25, totalCidades: 33, quaseAtendido: false, antiga: false, medido: 10, unidade: '%',
  },
  autonomia: {
    nivel: 'Alta', motivo: 'A Prefeitura decide.', dependeDe: null, confianca: 'Alta',
    base: { texto: 'Lei de teste', url: 'https://exemplo.test/lei' },
  },
  avisos: null,
  ...extra,
});

const dados = (extra: object = {}) =>
  ({
    ciclo: '2027',
    versao: null,
    ativadaEm: null,
    pesosNota: { distancia: 40, importancia: 35, autonomia: 25 },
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
const nomes = (parte: string) =>
  within(screen.getByLabelText(parte))
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent?.replace(/ SES$/, ''));

/** Posição pior quanto maior o número do assunto. */
const comPosicao = (n: number, posicao: number | null, extra: object = {}) =>
  tema(n, { nota: { ...tema(n).nota, posicao, ...extra } });

test('do pior para o melhor, traz os cinco piores e, abaixo, os outros', () => {
  abrir(
    dados({
      candidatas: [
        comPosicao(1, 10),
        comPosicao(2, 30),
        comPosicao(3, null),
        comPosicao(4, 25),
        comPosicao(5, 33, { municipal: false }),
        comPosicao(6, 28),
        comPosicao(7, 29),
        comPosicao(8, 12),
        comPosicao(9, 20, { importancia: 100 }),
        comPosicao(10, 32, { classe: 'Interno', importancia: 33 }),
      ],
    })
  );
  fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'POSICAO' } });
  expect(nomes('Assuntos em destaque')).toEqual(
    ['Assunto 2', 'Assunto 7', 'Assunto 6', 'Assunto 4', 'Assunto 9']
  );
  // Quem ficou fora do destaque segue na lista, no lugar dele e com o motivo.
  expect(nomes('Todos os outros assuntos')).toEqual(
    ['Assunto 5', 'Assunto 10', 'Assunto 8', 'Assunto 1', 'Assunto 3']
  );
  expect(screen.getByText('A Prefeitura não controla.')).toBeTruthy();
  // Do melhor para o pior, quem não tem comparação continua no fim.
  fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: 'MELHOR' } });
  fireEvent.change(screen.getByLabelText('Buscar pelo nome'), { target: { value: 'assunto' } });
  expect(nomes('Assuntos encontrados')[0]).toBe('Assunto 1');
  expect(nomes('Assuntos encontrados').at(-1)).toBe('Assunto 3');
});

test('abre pelos três critérios juntos: posição ruim não basta para ir ao destaque', () => {
  const comNota = (n: number, valor: number | null, extra: object = {}) => comPosicao(n, 20, { valor, ...extra });
  abrir(
    dados({
      candidatas: [
        comNota(1, 50), comNota(2, 90), comNota(3, 80), comNota(4, 70), comNota(5, 60),
        comNota(6, 40, { posicao: 33 }), comNota(7, null, { posicao: 32 }), comNota(8, 99, { municipal: false }),
      ],
    })
  );
  expect(nomes('Assuntos em destaque')).toEqual([2, 3, 4, 5, 1].map((n) => `Assunto ${n}`));
  expect(nomes('Todos os outros assuntos')).toEqual([8, 6, 7].map((n) => `Assunto ${n}`));
  for (const [ordem, primeiro] of [['AUTONOMIA', 'Assunto 8'], ['PESO', 'Assunto 8']]) {
    fireEvent.change(screen.getByLabelText('Ordenar por'), { target: { value: ordem } });
    expect(nomes('Todos os outros assuntos')[0]).toBe(primeiro);
  }
});

test('a lista filtra por Pasta, impacto, situação e nome, e os filtros se somam', () => {
  const caj = { pastaSigla: 'CAJ' };
  const media = { autonomia: { ...tema(1).autonomia, nivel: 'Média', dependeDe: 'o Estado' } };
  abrir(
    dados({
      candidatas: [
        { ...comPosicao(6, 10), nome: 'Mortes no trânsito', ...media },
        { ...comPosicao(7, 9, { distancia: 20, peso: 10 }), ...caj, nome: 'Água' },
        { ...comPosicao(8, 8, { classe: 'Desempenho', peso: null }), ...caj, nome: 'Perdas' },
        { ...comPosicao(9, 7, { municipal: false }), nome: 'Ensino médio' },
      ],
    })
  );
  const quais = () => nomes('Assuntos encontrados');
  const escolher = (campo: string, value: string) =>
    fireEvent.change(screen.getByLabelText(campo), { target: { value } });
  escolher('Pasta', 'CAJ');
  // Com filtro, a lista é uma só: o destaque sai da frente.
  expect(screen.queryByLabelText('Assuntos em destaque')).toBeNull();
  expect(quais()).toEqual(['Água', 'Perdas']);
  escolher('Impacto para o cidadão', 'Desempenho');
  expect(quais()).toEqual(['Perdas']);
  expect(screen.getByText(/^1 assunto de 4\./)).toBeTruthy();
  const sozinho = (campo: string, valor: string) => {
    clicar('Limpar filtros');
    escolher(campo, valor);
    return quais();
  };
  expect(sozinho('Situação', 'CONTROLA')).toEqual(['Mortes no trânsito', 'Água', 'Perdas']);
  expect(sozinho('Atraso', 'Baixo')).toEqual(['Água']);
  expect(sozinho('Autonomia da Prefeitura', 'Média')).toEqual(['Mortes no trânsito']);
  expect(sozinho('Peso nos índices', 'BAIXO')).toEqual(['Água']);
  expect(sozinho('Peso nos índices', 'FORA')).toEqual(['Perdas']);
  expect(sozinho('Buscar pelo nome', 'TRANSITO')).toEqual(['Mortes no trânsito']);
  clicar('Limpar filtros');
  expect(screen.getByLabelText('Assuntos em destaque')).toBeTruthy();
});

test('os três critérios aparecem em cada assunto, com o que sugerem fazer', () => {
  abrir(
    dados({
      candidatas: [
        tema(1),
        tema(2, {
          autonomia: { ...tema(2).autonomia, nivel: 'Média', motivo: 'Divide.', dependeDe: 'o Estado' },
        }),
        tema(3, { autonomia: null }),
      ],
    })
  );
  const [um, dois, tres] = screen.getAllByLabelText('Os três critérios').map((ul) => ul.parentElement as HTMLElement);
  expect(um.textContent).toContain('Atraso: alto');
  expect(um.textContent).toContain('Autonomia da Prefeitura: alta');
  expect(um.textContent).toContain('Nota 89,0 de 100. Bom candidato a prioridade');
  expect(dois.textContent).toContain('Pede meta em conjunto com o Estado');
  expect(tres.textContent).toContain('Autonomia da Prefeitura: sem dado');
  expect(tres.textContent).not.toContain('Bom candidato');
  clicar('Ver mais: Assunto 1');
  expect(screen.getByRole('link', { name: 'Lei de teste' })).toBeTruthy();
  expect(screen.getByText(/Peso nos índices, fora da nota: 40 de 100/)).toBeTruthy();
});

test('cada assunto mostra o impacto para o cidadão, e a falta de classe não vira nota', () => {
  abrir(dados({ candidatas: [comPosicao(1, 30), comPosicao(2, 20, { classe: null })] }));
  expect(screen.getByText('Impacto para o cidadão: alto')).toBeTruthy();
  expect(screen.getByText(/Impacto para o cidadão: sem dado/)).toBeTruthy();
});

test('nada vem marcado e a IA só opina quando a prefeita pede', async () => {
  const proposta = {
    resultados: [
      { descricao: 'Chegar lá', valor_inicial: 10, valor_alvo: 20, unidade: '%', base_do_alvo: 'Base.' },
    ],
  } as unknown as PropostaOkr;
  const pedido = vi.spyOn(okrs, 'proporOkrComIA').mockResolvedValue(proposta);
  abrir();
  expect(screen.getByText(/Nada vem marcado/)).toBeTruthy();
  expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
  clicar('Ver mais: Assunto 1');
  expect(screen.queryByText(/A IA também escolheria/)).toBeNull();
  expect(pedido).not.toHaveBeenCalled();
  clicar('Ver o que a IA diz deste assunto');
  expect(screen.getByText(/A IA também escolheria/)).toBeTruthy();
  expect(await screen.findByText(/de 10% para 20%/)).toBeTruthy();
  pedido.mockRestore();
});

test('a segunda opinião lista o que a IA escolheria e não marca nada', () => {
  abrir();
  expect(screen.queryByText('Rascunho')).toBeNull();
  clicar('Ver a sugestão da IA');
  const opiniao = within(screen.getByRole('region', { name: 'Segunda opinião' }));
  expect(opiniao.getByText('Rascunho')).toBeTruthy();
  expect(opiniao.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
});

const marcar = (n: number) => fireEvent.click(screen.getByRole('checkbox', { name: `É prioridade: Assunto ${n}` }));
const revisar = () =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Salvar prioridades e continuar' })[0]);
const continuar = () => {
  revisar();
  clicar('Confirmar e continuar');
};

test('grava as três respostas e o critério, e só cabem cinco prioridades', async () => {
  const salvar = vi.spyOn(store, 'salvarImplantacao').mockResolvedValue();
  const irPara = abrir();
  clicar('Quero discutir o critério');
  clicar('Ver mais: Assunto 1');
  clicar('Discutir no colegiado');
  for (const n of [2, 3, 4, 5, 6]) marcar(n);
  const setimo = screen.getByRole('checkbox', { name: 'É prioridade: Assunto 7' }) as HTMLInputElement;
  expect(setimo.disabled).toBe(true);
  clicar('Tirar Assunto 6');
  expect(setimo.disabled).toBe(false);
  continuar();
  await waitFor(() => expect(irPara).toHaveBeenCalledWith(1));
  const enviado = salvar.mock.calls[0][0];
  expect(enviado.prioridades?.map((p) => p.id)).toEqual(['t2', 't3', 't4', 't5']);
  expect(enviado.respostas).toEqual({ t1: 'COLEGIADO' });
  expect(enviado.metodo).toBe('DISCUTIR');
  salvar.mockRestore();
});

test('só grava depois da revisão, e voltar não perde a escolha', () => {
  const salvar = vi.spyOn(store, 'salvarImplantacao').mockResolvedValue();
  abrir();
  marcar(1);
  revisar();
  const revisao = within(screen.getByRole('dialog', { name: 'Revise antes de salvar' }));
  expect(revisao.getByRole('listitem').textContent).toContain('Assunto 1');
  expect(document.activeElement?.textContent).toBe('Voltar e editar');
  fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('1 de 5')).toBeTruthy();
  expect(salvar).not.toHaveBeenCalled();
  salvar.mockRestore();
});

test('assunto com o dado congelado não pode ser marcado', () => {
  abrir(dados({ candidatas: [tema(1), tema(2, { congelado: true })] }));
  expect((screen.getByRole('checkbox', { name: 'É prioridade: Assunto 2' }) as HTMLInputElement).disabled).toBe(true);
});

test('com as prioridades salvas, a tela avisa e leva às metas sem gravar de novo', () => {
  const salvar = vi.spyOn(store, 'salvarImplantacao').mockResolvedValue();
  const irPara = abrir(dados({ versao: 1, prioridades: [{ id: 't1', metaId: null, medicao: null, resposta: null }] }));
  expect(screen.getByText('Prioridades salvas.')).toBeTruthy();
  clicar('Ir para as metas');
  expect(irPara).toHaveBeenCalledWith(1);
  marcar(2);
  expect(screen.queryByText('Prioridades salvas.')).toBeNull();
  expect(salvar).not.toHaveBeenCalled();
  salvar.mockRestore();
});

test('quem sai no meio encontra as respostas guardadas', () => {
  const { unmount } = render(
    <PassoPrioridades dados={dados()} ocupado={false} podeEditar irPara={vi.fn()} executar={vi.fn()} />
  );
  marcar(1);
  unmount();
  abrir();
  expect(screen.getByText('1 de 5')).toBeTruthy();
});

test('um servidor da versão anterior não recebe campos que não conhece', async () => {
  const salvar = vi.spyOn(store, 'salvarImplantacao').mockResolvedValue();
  abrir(dados({ respostas: undefined, metodo: undefined }));
  marcar(1);
  continuar();
  await waitFor(() => expect(salvar).toHaveBeenCalled());
  expect(Object.keys(salvar.mock.calls[0][0])).toEqual(['prioridades']);
  salvar.mockRestore();
});

const linha = (extra: Partial<LinhaResumo>): LinhaResumo =>
  ({
    id: 'a', nome: 'Creche', pastaSigla: 'SED', resultado: 'Crianças na fila', unidade: 'crianças',
    partida: 4713, medido: 4500, medidoEm: '2027-03-20', alvo: 3500, prazo: '2027-12-31',
    andouPct: 18, esperadoPct: 21, ultimaMedicao: '2027-03-20', mesFaltando: null,
    situacao: 'NO_RITMO', meses: [], ...extra,
  }) as LinhaResumo;

const placar = (
  quadro: LinhaResumo[],
  itens: object[] = [],
  implantacao: Implantacao | null = null,
  onAbrir = () => undefined as void
) => {
  const resumo = { data: '2027-04-05', quadro, feitos: [], decisoes: [] };
  const acompanhamento = {
    ciclo: '2027', quando: 'SEGUNDA', proximoResumo: '2027-04-12', resumo, itens,
  } as unknown as Acompanhamento;
  render(<PainelAcompanhamento acompanhamento={acompanhamento} implantacao={implantacao} onAbrirMetas={onAbrir} />);
};

test('o acompanhamento põe a decisão no alto e não inventa ritmo sem medição', () => {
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
  expect(screen.getByRole('button', { name: 'Decidir sobre Trânsito' })).toBeTruthy();
  expect(screen.getByText('Trânsito: a Pasta respondeu')).toBeTruthy();
  const [, esgoto, transito] = screen.getAllByRole('listitem');
  expect(within(transito).getByText('0,4')).toBeTruthy();
  expect(within(transito).getByLabelText('Mês a mês. jan: sem medição')).toBeTruthy();
  expect(esgoto.textContent).toContain('Sem dado');
  expect(within(esgoto).getByLabelText('Caminho até o alvo: sem dado')).toBeTruthy();
});

test('o pedido de ajuste da Pasta conta como decisão e leva à meta, sem dizer que falta o dado', () => {
  const onAbrir = vi.fn();
  const semNumero = {
    partida: null, medido: null, medidoEm: null, alvo: null, prazo: null, andouPct: null, esperadoPct: null,
  };
  const implantacao = dados({
    prioridades: [
      {
        id: 'a', situacao: 'AJUSTE', resposta: { situacao: 'AJUSTE', texto: 'O prazo é curto.', em: '2027-01-08' },
        termos: {
          objetivo: 'x', prazo: '2027-12-31', medicao: 'x',
          alvos: [{ descricao: 'x', de: 66, para: 75, unidade: '%' }],
        },
      },
    ],
  });
  const quadro = [linha({ id: 'z', nome: 'Outro' }), linha({ ...semNumero, situacao: 'SEM_CONFIRMACAO' })];
  placar(quadro, [], implantacao, onAbrir);
  expect(screen.getByText('Creche: a Pasta pediu ajuste na meta')).toBeTruthy();
  expect(screen.getByText(/O prazo é curto\./)).toBeTruthy();
  const creche = screen.getAllByRole('listitem')[1];
  expect(creche.textContent).toContain('Ponto de partida66%');
  expect(creche.textContent).toContain('Alvo proposto75%');
  expect(creche.textContent).not.toContain('confirmada pela Pasta');
  clicar('Rever a meta de Creche');
  expect(onAbrir).toHaveBeenCalled();

  const acompanhamento = { ciclo: '2027', itens: [], resumo: { quadro } } as unknown as Acompanhamento;
  const paraIa = prioridadesParaIa(implantacao, acompanhamento);
  expect(paraIa?.situacao).toContain('já foram escolhidas');
  expect(paraIa?.situacao).toContain('Creche (Pasta SED): a Pasta pediu ajuste na meta');
  expect(paraIa?.itens[1]).toBe('Creche (Pasta SED): A Pasta pediu ajuste.');
});

test('mês medido em outro resultado não aparece como se nada tivesse chegado', () => {
  placar([
    linha({
      medido: null, medidoEm: null, andouPct: null, esperadoPct: null, situacao: 'AGUARDA_MEDICAO',
      meses: [{ mes: '2027-02', situacao: 'MEDIU' }],
    }),
  ]);
  expect(screen.getByText('A Pasta mediu outro resultado desta meta.')).toBeTruthy();
  expect(screen.getByText('Falta medir o número do alvo')).toBeTruthy();
});

test('antes da escolha, a IA sabe quais são os cinco piores e que a lista dela é outra conta', () => {
  const situacao = prioridadesParaIa(dados({ candidatas: [comPosicao(1, 10), comPosicao(6, 30)] }), null)?.situacao;
  expect(situacao).toContain('Assunto 6 (Pasta SES); Assunto 1 (Pasta SES)');
  expect(situacao).toContain('vem de outra conta');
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
