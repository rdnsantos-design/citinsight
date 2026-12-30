import type { Acompanhamento, Implantacao, LinhaResumo } from '../services/metasApi';

/**
 * Exemplo para mostrar como o acompanhamento funciona antes de haver medição. Alvos, medições e respostas
 * são inventados; só o ponto de partida é dado público. Aparece apenas na aba "Ver exemplo simulado", sob a
 * faixa de simulação: nunca vai para a IA, para as metas nem para outra tela.
 */
const linha = (dados: Partial<LinhaResumo> & Pick<LinhaResumo, 'id' | 'nome' | 'pastaSigla' | 'situacao'>) => ({
  resultado: null,
  unidade: null,
  partida: null,
  medido: null,
  medidoEm: null,
  alvo: null,
  prazo: '2027-12-31',
  andouPct: null,
  esperadoPct: null,
  meses: [],
  ...dados,
});

const doisMeses = (janeiro: 'MEDIU' | 'ABAIXO' | 'FALTOU', fevereiro: 'MEDIU' | 'ABAIXO' | 'FALTOU') => [
  { mes: '2027-01', situacao: janeiro },
  { mes: '2027-02', situacao: fevereiro },
];

export const ACOMPANHAMENTO_SIMULADO: Acompanhamento = {
  ciclo: '2027',
  quando: 'SEGUNDA',
  proximoResumo: '2027-03-15',
  resumo: {
    data: '2027-03-08',
    feitos: [],
    decisoes: ['simulada-alfabetizacao'],
    quadro: [
      linha({
        id: 'simulada-rua',
        nome: 'Famílias em situação de rua',
        pastaSigla: 'SAS',
        situacao: 'NO_RITMO',
        resultado: 'Famílias em situação de rua a cada 10 mil do Cadastro Único',
        partida: 207.08,
        medido: 205.5,
        medidoEm: '2027-02-28',
        alvo: 200,
        andouPct: 22,
        esperadoPct: 16,
        meses: doisMeses('MEDIU', 'MEDIU'),
      }),
      linha({
        id: 'simulada-transito',
        nome: 'Mortes no trânsito',
        pastaSigla: 'DETRANS',
        situacao: 'FORA_DO_RITMO',
        resultado: 'Mortes por 100 mil habitantes',
        partida: 11.44,
        medido: 11.4,
        medidoEm: '2027-02-28',
        alvo: 10.5,
        andouPct: 4,
        esperadoPct: 16,
        meses: doisMeses('MEDIU', 'ABAIXO'),
      }),
      linha({
        id: 'simulada-alfabetizacao',
        nome: 'Crianças alfabetizadas ao fim do 2º ano',
        pastaSigla: 'SED',
        situacao: 'SEM_MEDICAO',
        unidade: '%',
        partida: 66,
        alvo: 75,
        meses: doisMeses('FALTOU', 'FALTOU'),
      }),
      linha({
        id: 'simulada-obesidade',
        nome: 'Obesidade',
        pastaSigla: 'SES',
        situacao: 'SEM_CONFIRMACAO',
        unidade: '%',
        prazo: null,
      }),
    ],
  },
  itens: [
    {
      chave: 'simulada-alfabetizacao',
      periodo: '2027-02',
      tipo: 'MEDICAO',
      pastaSigla: 'SED',
      nome: 'Crianças alfabetizadas ao fim do 2º ano',
      assunto: 'Medição de fevereiro',
      metaId: null,
      pendente: null,
      analises: [],
      fase: 'PREFEITA',
      motivo: 'SEM_RESPOSTA',
      cobrancas: 2,
    },
  ],
};

const termosObesidade = {
  objetivo: 'Reduzir a obesidade',
  prazo: '2027-12-31',
  medicao: 'Uma vez por ano',
  alvos: [{ descricao: 'Adultos com obesidade', de: 34.27, para: 33, unidade: '%' }],
};

export const IMPLANTACAO_SIMULADA: Implantacao = {
  ciclo: '2027',
  versao: 1,
  ativadaEm: '2027-01-04',
  pesosNota: null,
  candidatas: [],
  prioridades: [
    {
      id: 'simulada-obesidade',
      metaId: null,
      medicao: null,
      enviadaEm: '2027-01-05',
      situacao: 'AJUSTE',
      falta: [],
      termos: termosObesidade,
      termosEnviados: termosObesidade,
      resposta: { situacao: 'AJUSTE', texto: 'O alvo depende de ação longa. Propomos 34% em 2027.', em: '2027-01-08' },
    },
  ],
  consultarAntes: [],
  resumo: 'SEGUNDA',
};
