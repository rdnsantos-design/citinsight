import ipsServicos from '../../../backend/data/ips_servicos_cidadao.json';
import ligacoes from './ligacoesCarta.json';
import type { ServicoCidadao } from '../navegacao/rotas';
import type { SituacaoCaso } from '../services/arrecadacaoApi';
import type { SituacaoOperacional } from './caminhoDoIndice';
import {
  COMPARATIVO_CLP_2026,
  montarLinhas,
  type IndicadorComparativo,
  type LinhaComparativo,
} from './comparativoIndicadores';
import { DADOS_OFICIAIS_RECENTES } from './dadosOficiaisRecentes';

/** Os textos foram escritos para esta cidade. */
export const CIDADE_DOS_ESTUDOS = '4209102';
export const ESCRITO_EM = '2026-12-29';
/** Abaixo disso a comparação aparece sem posição. */
export const MINIMO_PARA_POSICAO = 17;

export const PERGUNTAS = {
  acesso: 'Quem precisa consegue entrar?',
  espera: 'Quanto se espera?',
  resultado: 'O serviço funciona para quem usa?',
  resolucao: 'Quando alguém reclama, o problema é resolvido?',
  diferenca: 'Quem fica para trás?',
  percepcao: 'O que o cidadão acha do serviço?',
} as const;
export type PerguntaId = keyof typeof PERGUNTAS;

export const PERGUNTAS_FEPESE = ligacoes.perguntas as Record<
  string,
  { texto: string; situacao: SituacaoOperacional }
>;

interface Fonte {
  nome: string;
  url: string;
}

/** Medida com o mesmo cálculo nas outras cidades: posição e cidade do meio são calculadas aqui. */
export interface MedidaComparada {
  tipo: 'comparada';
  nome: string;
  linha: LinhaComparativo;
  limite: string;
}

/** Número que só existe em Joinville. */
export interface MedidaLocal {
  tipo: 'local';
  nome: string;
  valor: number;
  unidade: string;
  ano: string;
  fonte: Fonte;
  limite: string;
  /** Partes que somam o valor. */
  partes?: { nome: string; valor: number }[];
}

export type Medida = MedidaComparada | MedidaLocal;

/** `fepese` são os códigos das perguntas da FEPESE que medem o mesmo, por hipótese nossa. */
export type Resposta = { pergunta: PerguntaId; fepese?: string[] } & (
  | { medidas: Medida[] }
  | { medidas: []; falta: string; ondeBuscar: string }
);

export interface Servico {
  id: ServicoCidadao;
  nome: string;
  pasta: string;
  resumo: string;
  /** O que decide o serviço além da Pasta. */
  controle: string;
  respostas: Resposta[];
  /** Assunto da Ouvidoria que trata deste serviço; null quando o relatório não o separa. */
  assuntoOuvidoria: string | null;
  /** Números que discordam, mantidos lado a lado. */
  divergencias: { texto: string; fonte?: Fonte }[];
  caso: CasoCidadao;
}

export interface CasoCidadao {
  titulo: string;
  situacao: SituacaoCaso;
  pergunta: string;
  certeza: string;
  condicoesIguais: string;
  explicacoes: { texto: string; apoio: 'tem_indicio' | 'sem_dado'; fonte?: Fonte }[];
  falta: string[];
  proximoPasso: string;
  refuta: string;
  medida: string;
  praticas: { cidade: string; texto: string; limite: string; fonte: Fonte }[];
  meta: { objetivo: string; resultados: string[] };
}

type ArquivoIps = typeof ipsServicos;

function doIps(codigo: keyof ArquivoIps, nome: string, unidade: string): IndicadorComparativo {
  const valores = ipsServicos[codigo] as Record<string, number | null>;
  return {
    nome,
    descricao: '',
    dimensao: 'Saúde',
    pilar: 'Saúde',
    pasta: 'SES',
    polaridade: 'menor_melhor',
    unidade,
    fonte: 'IPS Brasil 2026, com dados do DataSUS',
    ano: 'edição 2026',
    aviso: null,
    correcoes: {},
    valores: COMPARATIVO_CLP_2026.cidades.map((c) => valores[c.ibge] ?? null),
    anterior: null,
    semEvolucao: null,
  };
}

function linhaDe(
  dados: Parameters<typeof montarLinhas>[0],
  escolher: (i: IndicadorComparativo) => boolean
): LinhaComparativo {
  const indicador = dados.indicadores.find(escolher);
  if (!indicador) throw new Error('Medida do módulo Cidadão ausente no comparativo');
  return montarLinhas({ ...dados, indicadores: [indicador] }, CIDADE_DOS_ESTUDOS)[0];
}

const doClp = (nome: string) => linhaDe(COMPARATIVO_CLP_2026, (i) => i.nome === nome);
const recente = (nome: string) => linhaDe(DADOS_OFICIAIS_RECENTES, (i) => i.nome === nome);
const ips = (...args: Parameters<typeof doIps>) =>
  montarLinhas({ ...COMPARATIVO_CLP_2026, indicadores: [doIps(...args)] }, CIDADE_DOS_ESTUDOS)[0];

const DIAGNOSTICO_EDUCACAO: Fonte = {
  nome: 'Prefeitura de Joinville, Diagnóstico da Educação Pública (versão preliminar, 2026), p. 7',
  url: 'https://www.joinville.sc.gov.br/wp-content/uploads/2026/10/Documento-Referencia-Diagnostico-da-Educacao-Publica-de-Joinville.pdf',
};
const GESTAO_SAUDE: Fonte = {
  nome: 'Prefeitura de Joinville, Relatório de Gestão em Saúde 2025, p. 34 do documento',
  url: 'https://www.joinville.sc.gov.br/wp-content/uploads/2026/05/Relatorio-de-Gestao-em-Saude-do-Municipio-de-Joinville-2025.pdf',
};
const NOTICIA_ILUMINACAO: Fonte = {
  nome: 'Prefeitura de Joinville, notícia de 23 de junho de 2026',
  url: 'https://www.joinville.sc.gov.br/noticias/modernizacao-da-iluminacao-publica-transforma-ruas-e-amplia-seguranca-e-qualidade-de-vida-em-joinville/',
};
const CRECHES_TODOS: Fonte = {
  nome: 'Todos Pela Educação, 2021',
  url: 'https://educacaoquedacerto.todospelaeducacao.org.br/wp-content/uploads/2021/11/educacaoquedacerto-creches-todospelaeducacao-digital.pdf',
};

const naCarta = (ficha: string): Fonte => ({
  nome: 'Carta de Serviços',
  url: `https://www.joinville.sc.gov.br/servicos/${ficha}/`,
});

export const SERVICOS: readonly Servico[] = [
  {
    id: 'posto-de-saude',
    nome: 'Ser atendido no posto de saúde',
    pasta: 'SES',
    resumo:
      'As equipes alcançam quase toda a população, mas Joinville interna mais do que a maioria das cidades por problemas que o posto poderia tratar. As mortes por esses mesmos problemas são menos comuns do que na cidade do meio.',
    controle: 'O posto é da Prefeitura. Parte dos hospitais é do Estado ou particular.',
    respostas: [
      {
        pergunta: 'acesso',
        fepese: ['SES 24'],
        medidas: [
          {
            tipo: 'comparada',
            nome: 'População que as equipes do posto podem atender',
            linha: doClp('Cobertura da atenção primária'),
            limite: 'Conta equipes, e não consultas feitas. Pode passar de 100%.',
          },
          {
            tipo: 'local',
            nome: 'Consultas marcadas no posto em que a pessoa faltou',
            valor: 19.18,
            unidade: '%',
            ano: '2025',
            fonte: GESTAO_SAUDE,
            limite: 'A meta da Prefeitura era ficar em até 20%. Não achamos o mesmo cálculo em outras cidades.',
          },
        ],
      },
      {
        pergunta: 'espera',
        medidas: [],
        falta: 'Não há número público de quantos dias se espera por uma consulta no posto.',
        ondeBuscar: 'SES: data do pedido e data da consulta, em totais por unidade.',
      },
      {
        pergunta: 'resultado',
        fepese: ['SES 12', 'SES 13', 'SES 14'],
        medidas: [
          {
            tipo: 'comparada',
            nome: 'Internações que o posto poderia evitar',
            linha: ips('internacoes_evitaveis', 'Internações evitáveis', 'por 100 mil hab.'),
            limite:
              'Só internações pelo SUS. Cidade em que mais gente usa plano de saúde tende a registrar menos.',
          },
          {
            tipo: 'comparada',
            nome: 'Mortes por problemas que o posto poderia tratar',
            linha: ips('mortes_evitaveis', 'Mortes evitáveis', 'por 100 mil hab.'),
            limite: 'O índice já ajusta este número pela idade da população.',
          },
        ],
      },
      {
        pergunta: 'resolucao',
        medidas: [],
        falta: 'O relatório da Ouvidoria diz se houve resposta, e não se o problema foi resolvido.',
        ondeBuscar: 'Ouvidoria: motivo e solução das reclamações sobre postos, em totais.',
      },
      {
        pergunta: 'diferenca',
        medidas: [],
        falta: 'Não há número público por unidade de saúde ou bairro.',
        ondeBuscar: 'SES: consultas, faltas e internações por unidade, em totais.',
      },
      {
        pergunta: 'percepcao',
        medidas: [],
        falta: 'Não achamos pesquisa de satisfação de quem usa o posto.',
        ondeBuscar: 'SES: resultado da avaliação dos serviços, se existir.',
      },
    ],
    assuntoOuvidoria: null,
    divergencias: [
      {
        texto:
          'A Carta de Serviços não informa quanto tempo leva para conseguir a consulta.',
        fonte: naCarta('obter-consulta-medica-na-atencao-basica'),
      },
      {
        texto:
          'Faltas de 2025: o relatório de gestão diz 19,18%. A pesquisa do módulo achou 220.186 faltas e 1.108.319 agendamentos, que dariam 19,87%. Não sabemos qual conta foi feita. Vale o percentual publicado, sem corrigir.',
        fonte: GESTAO_SAUDE,
      },
    ],
    caso: {
      titulo: 'Internações que o posto de saúde poderia evitar',
      situacao: 'em_investigacao',
      pergunta:
        'Por que Joinville interna mais por problemas que o posto poderia tratar, se as equipes alcançam quase toda a população?',
      certeza: 'Há um sinal nos números. A causa não foi confirmada.',
      condicoesIguais:
        'Ainda não é possível. Falta igualar a idade da população e a parcela que usa o SUS em cada cidade.',
      explicacoes: [
        {
          texto:
            'Internar cedo pode evitar mortes: Joinville interna mais, mas morre menos gente por essas causas do que na cidade do meio.',
          apoio: 'tem_indicio',
        },
        {
          texto: 'A equipe existe, mas a consulta pode demorar ou não acontecer a tempo.',
          apoio: 'sem_dado',
        },
        {
          texto: 'O hospital pode internar casos que outras cidades tratam sem internar.',
          apoio: 'sem_dado',
        },
        {
          texto: 'A idade da população e o uso de plano de saúde podem explicar parte da diferença.',
          apoio: 'sem_dado',
        },
      ],
      falta: [
        'Internações separadas por doença, idade e unidade de origem, em totais.',
        'Dias entre pedir e ser atendido no posto.',
      ],
      proximoPasso:
        'Separar as internações por doença e idade, com o dado público do SUS, em Joinville e em três cidades do grupo.',
      refuta:
        'Com a mesma idade da população e a mesma parcela de usuários do SUS, a diferença desaparece.',
      medida: 'Internações que o posto poderia evitar, por 100 mil habitantes.',
      praticas: [
        {
          cidade: 'Florianópolis',
          texto:
            'Centros de saúde que atendem no mesmo dia ou em poucos dias tiveram nota de qualidade 7,04. Os outros ficaram entre 5,87 e 6,29.',
          limite: 'Retrato de 2012 em 11 centros de saúde. Não mediu internação.',
          fonte: {
            nome: 'Revista de Saúde Pública, 2019',
            url: 'https://scielosp.org/pdf/rsp/2019.v53/38/pt',
          },
        },
        {
          cidade: 'Vários países',
          texto:
            'Com lembrete por mensagem, 78,6% das pessoas foram à consulta. Sem lembrete, 67,8%.',
          limite: 'Estudos anteriores a 2013. A Prefeitura já cita avisos por aplicativo no seu plano.',
          fonte: {
            nome: 'Cochrane, 2013',
            url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6485985',
          },
        },
      ],
      meta: {
        objetivo:
          'Descobrir por que as internações que o posto poderia evitar são mais altas do que na cidade do meio',
        resultados: ['Internações evitáveis separadas por doença, idade e unidade de origem'],
      },
    },
  },
  {
    id: 'creche',
    nome: 'Conseguir vaga em creche',
    pasta: 'SED',
    resumo:
      'Joinville atende uma parte maior das crianças pequenas do que a cidade do meio, mas ainda há fila, e metade dela está na região Sul.',
    controle: 'Municipal, com unidades próprias e conveniadas.',
    respostas: [
      {
        pergunta: 'acesso',
        fepese: ['SED 44', 'SED 60', 'SED 50'],
        medidas: [
          {
            tipo: 'comparada',
            nome: 'Crianças de 0 a 3 anos na creche',
            linha: recente('Crianças de 0 a 3 anos na creche'),
            limite: 'É do Censo de 2022 e conta qualquer rede, também a particular.',
          },
          {
            tipo: 'comparada',
            nome: 'Crianças de 0 a 5 anos na educação infantil',
            linha: doClp('Taxa de atendimento - Educação infantil'),
            limite: 'Junta creche e pré-escola. É mais novo que o Censo.',
          },
        ],
      },
      {
        pergunta: 'espera',
        fepese: ['SED 43', 'SED 45'],
        medidas: [
          {
            tipo: 'local',
            nome: 'Crianças na fila por creche',
            valor: 4713,
            unidade: 'crianças',
            ano: '2026',
            fonte: DIAGNOSTICO_EDUCACAO,
            limite: 'O documento não diz o mês. Mostra quantas esperam, e não por quanto tempo.',
          },
        ],
      },
      {
        pergunta: 'resultado',
        medidas: [],
        falta: 'Não há medida pública da qualidade do atendimento nas creches.',
        ondeBuscar: 'SED: avaliação das unidades próprias e conveniadas.',
      },
      {
        pergunta: 'resolucao',
        medidas: [],
        falta: 'O relatório da Ouvidoria não separa as reclamações sobre creche.',
        ondeBuscar: 'Ouvidoria: reclamações sobre vaga em creche e solução dada, em totais.',
      },
      {
        pergunta: 'diferenca',
        fepese: ['SED 46', 'SED 57'],
        medidas: [
          {
            tipo: 'local',
            nome: 'Fila por região da cidade',
            valor: 4713,
            unidade: 'crianças',
            ano: '2026',
            fonte: DIAGNOSTICO_EDUCACAO,
            limite:
              'Região com mais crianças tende a ter fila maior. Falta o total de crianças de cada região para comparar.',
            partes: [
              { nome: 'Sul', valor: 2368 },
              { nome: 'Leste', valor: 1244 },
              { nome: 'Oeste', valor: 537 },
              { nome: 'Norte', valor: 448 },
              { nome: 'Centro-Norte', valor: 116 },
            ],
          },
        ],
      },
      {
        pergunta: 'percepcao',
        medidas: [],
        falta: 'Não achamos pesquisa com as famílias, atendidas ou na fila.',
        ondeBuscar: 'SED: pesquisa com famílias, se existir.',
      },
    ],
    assuntoOuvidoria: null,
    divergencias: [
      {
        texto:
          'A Carta de Serviços não informa quanto tempo leva para conseguir a vaga.',
        fonte: naCarta('efetuar-matricula-na-educacao-infantil-de-0-a-3-anos'),
      },
      {
        texto:
          'Fila de 2025: as regiões somam 7.072 crianças, mas o total publicado é 6.072. Por isso, não mostramos a divisão por região desse ano. Em 2026, a soma fecha.',
        fonte: DIAGNOSTICO_EDUCACAO,
      },
      {
        texto:
          'Em julho de 2026, o Ministério Público citou 5.565 crianças na fila e 1.611 vagas sem uso. A data e o critério podem ser outros: não dá para dizer que a fila caiu ou subiu.',
        fonte: {
          nome: 'Notícia do site Chuville',
          url: 'https://chuville.com/noticia/mpsc-cobra-mudancas-nas-matriculas-de-creches-em-joinville',
        },
      },
    ],
    caso: {
      titulo: 'Fila de creche com vagas sem uso',
      situacao: 'em_investigacao',
      pergunta: 'Por que há crianças na fila e vagas sem uso ao mesmo tempo?',
      certeza: 'Há um sinal nos números. A causa não foi confirmada.',
      condicoesIguais:
        'Ainda não é possível para a fila. Cada cidade conta a sua de um jeito, e não achamos uma lista única.',
      explicacoes: [
        {
          texto:
            'A vaga livre pode estar em outro bairro, turno ou idade. Metade da fila está na região Sul.',
          apoio: 'tem_indicio',
        },
        {
          texto: 'O cadastro pode ter crianças que já foram atendidas ou mudaram de cidade.',
          apoio: 'sem_dado',
        },
        {
          texto:
            'A vaga pode ficar parada até a família ser chamada. O cadastro para 2027 mudou: a vaga que sobra aparece na internet, e a família tem dois dias úteis para ir à unidade.',
          apoio: 'sem_dado',
          fonte: naCarta('efetuar-matricula-na-educacao-infantil-de-0-a-3-anos'),
        },
        { texto: 'Pode faltar creche na região Sul, mesmo com sobra em outras.', apoio: 'sem_dado' },
      ],
      falta: [
        'Fila e vagas sem uso na mesma data, por região, idade e turno, em totais.',
        'Dias entre abrir a vaga e a criança começar.',
      ],
      proximoPasso:
        'Pedir à SED a fila e as vagas sem uso na mesma data, por região, idade e turno, só em totais.',
      refuta: 'As vagas sem uso são poucas ou estão nas mesmas regiões, idades e turnos da fila.',
      medida: 'Crianças na fila e dias até a matrícula, por região, todo mês.',
      praticas: [
        {
          cidade: 'Londrina',
          texto:
            'Criou uma fila única para toda a rede, com critérios públicos. A fila caiu de cerca de 12 mil crianças em 2016 para 2,3 mil em junho de 2021.',
          limite: 'A cidade também abriu vagas em conveniadas. O resultado não vem só da fila única.',
          fonte: CRECHES_TODOS,
        },
        {
          cidade: 'São Paulo',
          texto:
            'Usa um cadastro único e escolhe a vaga pela distância de casa. A fila caiu de cerca de 200 mil crianças em 2006 para 540 em dezembro de 2020.',
          limite: 'Cidade muito maior. O número de 2020 é do período da pandemia.',
          fonte: CRECHES_TODOS,
        },
      ],
      meta: {
        objetivo: 'Descobrir por que há fila de creche e vagas sem uso ao mesmo tempo',
        resultados: ['Fila e vagas sem uso conferidas na mesma data, por região, idade e turno'],
      },
    },
  },
  {
    id: 'iluminacao',
    nome: 'Trocar a lâmpada da rua',
    pasta: 'SEINFRA',
    resumo:
      'É a maior reclamação da Ouvidoria. A Prefeitura informa que quase todos os pedidos por telefone são resolvidos em dois dias, mas nenhum índice compara este serviço entre cidades.',
    controle: 'Empresa contratada pela Prefeitura desde novembro de 2025. A SEINFRA acompanha.',
    respostas: [
      {
        pergunta: 'acesso',
        medidas: [],
        falta: 'Não há número público de ruas ou trechos sem luz.',
        ondeBuscar: 'SEINFRA: cadastro dos pontos de luz, por bairro.',
      },
      {
        pergunta: 'espera',
        medidas: [
          {
            tipo: 'local',
            nome: 'Pedidos por telefone resolvidos em até 48 horas',
            valor: (15577 / 16263) * 100,
            unidade: '%',
            ano: 'até 22 de junho de 2026',
            fonte: NOTICIA_ILUMINACAO,
            limite:
              'São 15.577 de 16.263 pedidos. Vem da divulgação da Prefeitura, e não da medição do contrato. Não inclui pedidos por aplicativo ou site.',
          },
        ],
      },
      {
        pergunta: 'resultado',
        medidas: [],
        falta: 'Não há número público de lâmpadas apagadas nem de consertos que voltam a falhar.',
        ondeBuscar: 'SEINFRA: relatório de desempenho do contrato de iluminação.',
      },
      {
        pergunta: 'resolucao',
        medidas: [],
        falta: 'O relatório da Ouvidoria diz se houve resposta, e não se a luz voltou.',
        ondeBuscar: 'Ouvidoria e SEINFRA: reclamações ligadas ao conserto feito, em totais.',
      },
      {
        pergunta: 'diferenca',
        medidas: [],
        falta: 'Não há prazo de conserto publicado por bairro.',
        ondeBuscar: 'SEINFRA: pedidos e prazo por bairro, em totais.',
      },
      {
        pergunta: 'percepcao',
        medidas: [],
        falta: 'Não achamos pesquisa de satisfação sobre a iluminação das ruas.',
        ondeBuscar: 'SEINFRA: verificar se o contrato prevê pesquisa com moradores.',
      },
    ],
    assuntoOuvidoria: 'Troca de lâmpada',
    divergencias: [
      {
        texto:
          'A Carta de Serviços não informa prazo para o conserto, embora a Prefeitura divulgue resultado em 48 horas.',
        fonte: naCarta('reclamar-ou-sugerir-manutencao-de-iluminacao-publica'),
      },
      {
        texto:
          'A pesquisa do módulo localizou os dez índices de desempenho do contrato, mas não os resultados. O relatório do agente que cuida do pagamento trata de dinheiro, e não substitui essa medição.',
      },
    ],
    caso: {
      titulo: 'Troca de lâmpada é a maior reclamação',
      situacao: 'falta_dado',
      pergunta:
        'A nova empresa de iluminação fez as reclamações caírem, ou só os pedidos por telefone andam rápido?',
      certeza:
        'Há muita reclamação, mas nenhum número que mostre se o serviço é pior do que em outras cidades.',
      condicoesIguais: 'Ainda não é possível. Não achamos a mesma medida em outras cidades.',
      explicacoes: [
        {
          texto:
            'As reclamações conhecidas são quase todas de antes da troca de empresa, em novembro de 2025.',
          apoio: 'tem_indicio',
        },
        { texto: 'O mesmo ponto pode falhar mais de uma vez.', apoio: 'sem_dado' },
        {
          texto: 'Pedidos por aplicativo, site ou Ouvidoria podem demorar mais do que por telefone.',
          apoio: 'sem_dado',
        },
        {
          texto: 'Quem não tem resposta no pedido pode voltar a reclamar na Ouvidoria.',
          apoio: 'sem_dado',
        },
      ],
      falta: [
        'Resultados mensais dos índices do contrato.',
        'Reclamações de 2026 na Ouvidoria, mês a mês.',
        'Prazo por canal de atendimento e pontos com falha repetida.',
      ],
      proximoPasso:
        'Comparar as reclamações de lâmpada de 2026 com as de 2025, assim que o relatório da Ouvidoria sair.',
      refuta:
        'As reclamações caem em 2026, e o prazo é parecido em todos os canais e bairros.',
      medida: 'Reclamações de lâmpada por mês e parte dos pontos apagados.',
      praticas: [
        {
          cidade: 'Belo Horizonte',
          texto:
            'Com a rede entregue a uma empresa, as falhas caíram de 7% para 0,5%, e o conserto passou de 7 a 10 dias para 12 a 48 horas.',
          limite:
            'Quem informa é a associação dessas empresas, que tem interesse no resultado. Não achamos avaliação independente.',
          fonte: {
            nome: 'Notícia do site Vida Moderna, 2026',
            url: 'https://www.vidamoderna.com.br/336128-concessoes-de-iluminacao-publica-comprovam-beneficios/',
          },
        },
      ],
      meta: {
        objetivo: 'Descobrir se a troca de lâmpada melhorou para o morador com a nova empresa',
        resultados: ['Prazo de conserto conhecido em todos os canais de atendimento'],
      },
    },
  },
];

export const servicoPorId = (id: ServicoCidadao): Servico | undefined =>
  SERVICOS.find((s) => s.id === id);

export const perguntasRespondidas = (servico: Servico): number =>
  servico.respostas.filter((r) => r.medidas.length > 0).length;

/** A medida comparada em que a cidade está pior no grupo; null quando nada se compara. */
export function piorMedida(servico: Servico): MedidaComparada | null {
  const comparadas = servico.respostas
    .flatMap((r): Medida[] => r.medidas)
    .filter(
      (m): m is MedidaComparada =>
        m.tipo === 'comparada' &&
        m.linha.posicaoFoco !== null &&
        m.linha.comDado >= MINIMO_PARA_POSICAO
    );
  const lugar = (m: MedidaComparada) => (m.linha.posicaoFoco ?? 0) / m.linha.comDado;
  return comparadas.sort((a, b) => lugar(b) - lugar(a))[0] ?? null;
}
