import dados from './servicosObservados.json';
import type { GrupoNaRota } from '../navegacao/rotas';

/**
 * Os 94 serviços que a pesquisa escolheu observar. O catálogo continua sendo `cartaServicos`:
 * aqui ficam só o grupo e o que já se consegue ler. Refeito por
 * `backend/scripts/importar_servicos_observados.py`. O detalhe fica em `servicosObservadosDetalhe.ts`.
 */
export type Grupo = 'NUCLEO' | 'APROFUNDADO' | 'SELECIONADO';
export type Leitura = 'PARTE' | 'CONFERIR' | 'FALTA' | 'SO_SELECIONADO';
export type Questao = 'quantidade' | 'tempo' | 'resultado' | 'experiencia';
export type BaseFepese =
  | 'BASE_RELACIONADA_DISPONIVEL'
  | 'BASE_RELACIONADA_EM_ANDAMENTO'
  | 'FONTE_PUBLICA_RELACIONADA_CONCLUIDA'
  | 'BASE_CANDIDATA_TRANSVERSAL'
  | 'APENAS_PERGUNTA_MAPEADA'
  | 'SOMENTE_CONTEXTO_RELACIONADO'
  | 'SEM_CORRESPONDENCIA_ESPECIFICA_LOCALIZADA'
  | 'NAO_VERIFICADO';

export interface Observado {
  id: string;
  grupo: Grupo;
  leitura: Leitura;
  /** Quantos números têm fonte, inclusive reclamações e totais da rede. */
  numeros: number;
  fepese: BaseFepese;
  /** Perguntas que algum número do próprio serviço responde, sempre em parte. */
  responde: Questao[];
  /** Só quando a página não está no catálogo. */
  nome?: string;
  pasta?: string;
}

export const OBSERVADOS = dados.servicos as Observado[];
const porId = new Map(OBSERVADOS.map((o) => [o.id, o]));
export const observadoPorId = (id: string) => porId.get(id);

export const NOME_GRUPO: Record<Grupo, string> = {
  NUCLEO: 'Núcleo',
  APROFUNDADO: 'Aprofundado',
  SELECIONADO: 'Selecionado',
};

export const NOME_LEITURA: Record<Leitura, string> = {
  PARTE: 'Já dá para ler uma parte',
  CONFERIR: 'Número a conferir com a Pasta',
  FALTA: 'Falta o dado principal',
  SO_SELECIONADO: 'Escolhido, ainda sem número',
};

export const QUESTOES: Record<Questao, string> = {
  quantidade: 'Quanto é feito?',
  tempo: 'Quanto a pessoa espera?',
  resultado: 'Dá resultado?',
  experiencia: 'O que a pessoa acha?',
};

export const GRUPO_DA_ROTA: Record<Exclude<GrupoNaRota, 'todos'>, Grupo> = {
  nucleo: 'NUCLEO',
  aprofundados: 'APROFUNDADO',
  selecionados: 'SELECIONADO',
};

export const contarObservados = (teste: (o: Observado) => boolean) => OBSERVADOS.filter(teste).length;

/** Parte do total que vem dos 94. Sem um dos dois lados não há resultado: devolve null, nunca zero. */
export function participacao(parte: number | null, total: number | null): number | null {
  if (parte === null || total === null || !(total > 0) || parte < 0 || parte > total) return null;
  return (parte / total) * 100;
}

export interface TesteDeConcentracao {
  pergunta: string;
  precisa: string;
  parte: number | null;
  total: number | null;
}

/** A escolha dos 94 é hipótese. Cada pergunta tem a própria conta, e nenhuma responde pela outra. */
export const TESTES_DE_CONCENTRACAO: TesteDeConcentracao[] = [
  {
    pergunta: 'O que o morador diz que mais importa está nos 94?',
    precisa: 'Pesquisa com moradores, com pergunta aberta sobre o serviço mais importante.',
    parte: null,
    total: null,
  },
  {
    pergunta: 'A maior parte dos atendimentos está nos 94?',
    precisa: 'Número de atendimentos dos 94 e dos outros serviços, contados do mesmo jeito.',
    parte: null,
    total: null,
  },
  {
    pergunta: 'Quantos moradores usam pelo menos um dos 94?',
    precisa: 'Pesquisa em que cada morador conta uma vez, incluindo quem tentou e não conseguiu.',
    parte: null,
    total: null,
  },
  {
    pergunta: 'Quem usa os 94 fica satisfeito?',
    precisa: 'Pesquisa de satisfação de cada serviço, separada da avaliação geral da Prefeitura.',
    parte: null,
    total: null,
  },
];
