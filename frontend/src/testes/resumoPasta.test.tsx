import { expect, test } from 'vitest';
import type { OkrSalvoPasta } from '../data/okrsLocalStore';
import type { ApiPrefeitaSemaforoPasta } from '../services/api';
import type { CasoArrecadacao } from '../services/arrecadacaoApi';
import type { Cobranca, IndicadorParaProposta, PrioridadeImplantacao } from '../services/metasApi';
import {
  fraseDaSituacao,
  juntarIndicadores,
  precisaMedir,
  proximoPasso,
  ritmoDaMeta,
  valorComUnidade,
  type DadosDoPasso,
} from '../utils/resumoPasta';

type Indicador = ApiPrefeitaSemaforoPasta['indicadores'][number];

const HOJE = new Date('2027-04-15T12:00:00');

const comparado = (codigo: string, mais: Partial<Indicador> = {}): Indicador => ({
  indicador_codigo: codigo,
  nome: codigo,
  unidade: '%',
  menor_e_melhor: false,
  ano_competencia: 2025,
  valor_base: 50,
  mediana: 60,
  p80: 80,
  gap_para_mediana: null,
  gap_para_p80: null,
  status_alvo: 'ABAIXO_DO_ALVO',
  posicao: 20,
  n_municipios_calculo: 33,
  total_municipios_faixa: 33,
  ...mais,
});

const pasta = (indicadores: Indicador[], mais: Partial<ApiPrefeitaSemaforoPasta> = {}) =>
  ({
    sigla: 'SES',
    semaforo_status: 'VERMELHO',
    semaforo_motivos: [],
    total_metas_vencidas: 0,
    indicadores,
    ...mais,
  }) as ApiPrefeitaSemaforoPasta;

const medido = (id: string, mais: Partial<IndicadorParaProposta> = {}): IndicadorParaProposta => ({
  id,
  nome: id,
  unidade: '%',
  valor: 50,
  ano: '2025',
  sentido: 'maior_melhor',
  fonte: 'Fonte',
  comparacao: null,
  referencias: [],
  observacao: null,
  ...mais,
});

const meta = (mais: Partial<OkrSalvoPasta> = {}): OkrSalvoPasta => ({
  id: 'm1',
  versao: 1,
  pastaSigla: 'SES',
  pastaNome: 'Saúde',
  pastaTipo: 'DIRETA',
  objetivo: 'Melhorar.',
  cicloReferencia: '2027',
  prazo: '2027-12-31',
  status: 'EM_ANDAMENTO',
  origem: 'MANUAL',
  criadoEm: '2027-01-01T00:00:00Z',
  atualizadoEm: '2027-01-01T00:00:00Z',
  krs: [
    {
      id: 'k',
      descricao: 'Resultado',
      progressoPct: 25,
      valorInicial: 0,
      valorAlvo: 100,
      valorAtual: 25,
      medidoEm: '2027-03-31',
      unidadeAlvo: '%',
    },
  ],
  ...mais,
});

const cobranca: Cobranca = {
  id: 'c1',
  pastaSigla: 'SES',
  assunto: 'Vacinas',
  metaId: 'm1',
  responderAte: '2027-04-16',
  situacao: 'AGUARDANDO_PASTA',
  atrasada: false,
  criadaEm: '2027-04-10T00:00:00Z',
  encerradaEm: null,
  mensagens: [{ id: 'x', autor: 'IA', texto: 'Falta março.', criadaEm: '2027-04-10T00:00:00Z' }],
};

const passo = (mais: Partial<DadosDoPasso> = {}) =>
  proximoPasso({
    metas: [],
    cobrancas: [],
    cobrancasDeMedicao: new Set(),
    confirmar: [],
    comparados: [],
    soNumero: [],
    casosSemMeta: [],
    hoje: HOJE,
    ...mais,
  });

const TUDO: Partial<DadosDoPasso> = {
  cobrancas: [cobranca],
  confirmar: [{ prioridade: { id: 'p' } as PrioridadeImplantacao, nome: 'Creche' }],
  metas: [meta({ id: 'velha', prazo: '2020-01-01' })],
  ...juntarIndicadores(pasta([comparado('SEPROT-POPULACAO-ALTO-RISCO'), comparado('A')]), []),
};

test('o próximo passo segue a ordem combinada', () => {
  expect(passo(TUDO).titulo).toBe('Responder à prefeita até sexta-feira, 16 de abril');
  expect(passo({ ...TUDO, cobrancas: [] }).titulo).toBe('Confirmar a meta: creche');
  const semPedido = { ...TUDO, cobrancas: [], confirmar: [] };
  expect(passo(semPedido).principal.acao).toEqual({ tipo: 'ABRIR_META', metaId: 'velha' });
  expect(passo({ ...semPedido, metas: [] }).titulo).toBe(
    'Conferir quantas pessoas vivem em área de risco'
  );
});

test('a primeira medição diz o que falta de verdade', () => {
  const kr = { ...meta().krs[0], valorAtual: null, medidoEm: null, progressoPct: null };
  const maio = { hoje: new Date('2027-05-15T12:00:00') };
  const comPartida = passo({ ...maio, metas: [meta({ krs: [kr] })] });
  expect(comPartida.titulo).toBe('Registrar a primeira medição');
  expect(comPartida.texto).toContain('O ponto de partida já está registrado');
  const outro = { ...kr, id: 'k2', descricao: 'Horas de espera', valorInicial: null };
  expect(passo({ metas: [meta({ krs: [meta().krs[0], outro] })] }).texto).toContain(
    'Falta o primeiro número de um resultado: horas de espera.'
  );
});

test('cobrança de medição leva ao número, e não ao texto', () => {
  const p = passo({ cobrancas: [cobranca], cobrancasDeMedicao: new Set(['c1']) });
  expect(p.principal.acao).toEqual({ tipo: 'ABRIR_META', metaId: 'm1' });
  expect(p.texto).toContain('Enviada pela IA em nome da prefeita.');
});

test('sem pendência, sugere o indicador mais abaixo do alvo que ainda não tem meta', () => {
  const { comparados } = juntarIndicadores(
    pasta([
      comparado('BOM', { status_alvo: 'ACIMA_DO_ALVO', posicao: 1 }),
      comparado('PIOR', { posicao: 30 }),
      comparado('RUIM', { posicao: 20 }),
    ]),
    [medido('ruim')]
  );
  expect(comparados.map((i) => i.chave)).toEqual(['pior', 'ruim', 'bom']);
  expect(passo({ comparados }).principal.rotulo).toBe('Criar a meta');
  const comMeta = passo({ comparados, metas: [meta({ indicadorEstrategicoId: 'pior' })] });
  expect(comMeta.titulo).toBe('Criar a meta sobre RUIM');
  expect(comMeta.principal.rotulo).toBe('Criar com a IA');
});

test('caso de Arrecadação que é só uma pergunta não vira o próximo passo', () => {
  const caso = (id: string, evidencia: string) =>
    ({ id, titulo: id, situacao: 'falta_dado', proximo_passo: 'Ver.', meta: null, cp01: { evidencia } }) as unknown as CasoArrecadacao;
  expect(passo({ casosSemMeta: [caso('iptu', 'E0'), caso('taxas', 'E1')] }).principal.acao).toEqual({
    tipo: 'ABRIR_CASO',
    casoId: 'taxas',
  });
});

test('Pasta sem nenhum número e Pasta em dia têm o próprio texto', () => {
  expect(passo().titulo).toBe('Escolher o primeiro número da Pasta');
  expect(passo({ metas: [meta()] }).titulo).toBe('Nada pendente agora');
});

test('ritmo usa a mesma folga da cobrança e não julga sem medição', () => {
  expect(ritmoDaMeta(meta({ prazo: '2099-12-31' }))).toBe('NO_RITMO');
  const kr = meta().krs[0];
  expect(ritmoDaMeta(meta({ prazo: '2099-12-31', criadoEm: '2000-01-01', krs: [{ ...kr, progressoPct: 5 }] }))).toBe(
    'FORA_DO_RITMO'
  );
  const semMedir = [{ ...kr, valorAtual: null, medidoEm: null, progressoPct: null }];
  expect(ritmoDaMeta(meta({ prazo: '2099-12-31', krs: semMedir }))).toBe('SEM_MEDICAO');
  expect(precisaMedir(meta(), HOJE)).toBe(false);
  expect(precisaMedir(meta(), new Date('2027-05-15T12:00:00'))).toBe(true);
  expect(precisaMedir(meta({ status: 'CONCLUIDO' }), new Date('2027-05-15T12:00:00'))).toBe(false);
});

test('valor ausente não vira zero e a meta publicada só avisa quando não foi cumprida', () => {
  expect(juntarIndicadores(pasta([comparado('X', { valor_base: null })]), []).comparados).toEqual([]);
  const { soNumero } = juntarIndicadores(null, [
    medido('a', { valor: 66, meta: { texto: '', valor: 70 } }),
    medido('b', { valor: 30, sentido: 'menor_melhor', meta: { texto: '', valor: 33.6 } }),
  ]);
  expect(soNumero.map((i) => i.naoCumpriu)).toEqual(['Não cumpriu a meta de 70%.', null]);
  expect(valorComUnidade(701.22, 'R$/hab')).toMatch(/^R\$\s701,22 por habitante$/);
});

test('a frase da situação diz por que não há cor', () => {
  const semDados = { semaforo_status: 'SEM_DADOS' as const };
  expect(fraseDaSituacao(pasta([], semDados))).toContain('ainda não há número para comparar');
  expect(
    fraseDaSituacao(pasta([comparado('X', { ano_competencia: 2022, desatualizado: true })], semDados))
  ).toContain('é de 2022 e não vale para a cor');
});
