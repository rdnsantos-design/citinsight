import dados from './propostasDeIndicadores.json';

/**
 * Indicadores que nós propomos para o que falta: os assuntos dos índices sem pergunta da FEPESE e as perguntas
 * que a FEPESE só mapeou. Nada aqui foi confirmado pela Pasta, então não entra na conta dos operacionais.
 */
export type OrigemProposta = 'PUBLICO' | 'RECEBIDA' | 'ACESSO_PEDIDO' | 'PASTA' | 'ESTUDO';

export interface PropostaDeIndicador {
  pasta: string;
  tipo: 'CRIAR' | 'ENTREGA_UNICA' | 'USAR_OUTRO' | 'ESTUDO';
  indicador: string;
  calculo: string;
  unidade: string;
  direcao: string;
  frequencia: string;
  origem: OrigemProposta;
  fonte: string;
  quemInforma: string;
  porque: string | null;
  cuidado: string | null;
  /** Número público mais próximo, com o ano e a fonte. */
  numero: { texto: string; fonte: string } | null;
}

export interface PropostaDaPergunta extends PropostaDeIndicador {
  codigo: string;
  pergunta: string;
}

type SemIndicador = { assunto: string; pasta: string; motivo: string } & (
  | { tipo: 'SO_ACOMPANHAR'; seQuiserMedir: string | null }
  | { tipo: 'OUTROS_DECIDEM'; dependeDe: string }
);
export type PropostaDoAssunto = (PropostaDeIndicador & { assunto: string }) | SemIndicador;
export type Sugestao = 'INDICADOR' | 'SO_ACOMPANHAR' | 'OUTROS_DECIDEM';

const DOS_ASSUNTOS = dados.assuntos as unknown as PropostaDoAssunto[];
export const PROPOSTAS_DAS_PERGUNTAS = dados.perguntas as PropostaDaPergunta[];

export const temIndicador = (p: PropostaDoAssunto): p is PropostaDeIndicador & { assunto: string } =>
  'indicador' in p;
export const sugestaoDe = (p: PropostaDoAssunto): Sugestao => (temIndicador(p) ? 'INDICADOR' : p.tipo);

const POR_ASSUNTO = new Map(DOS_ASSUNTOS.map((p) => [`${p.pasta}|${p.assunto}`, p]));
export const propostaDoAssunto = (pasta: string, assunto: string) => POR_ASSUNTO.get(`${pasta}|${assunto}`);

export const contarSugestao = (sugestao: Sugestao) =>
  DOS_ASSUNTOS.filter((p) => sugestaoDe(p) === sugestao).length;
export const contarOrigem = (origem: OrigemProposta) =>
  PROPOSTAS_DAS_PERGUNTAS.filter((p) => p.origem === origem).length;

export const COM_NUMERO_PUBLICO = [...DOS_ASSUNTOS.filter(temIndicador), ...PROPOSTAS_DAS_PERGUNTAS].filter(
  (p) => p.numero
).length;

export const NOME_SUGESTAO: Record<Sugestao, string> = {
  INDICADOR: 'Proposta de indicador',
  SO_ACOMPANHAR: 'Só acompanhar o índice',
  OUTROS_DECIDEM: 'O resultado depende de outros',
};

export const NOME_ORIGEM: Record<OrigemProposta, string> = {
  PUBLICO: 'Dado público',
  RECEBIDA: 'Base que a FEPESE já recebeu',
  ACESSO_PEDIDO: 'A FEPESE pediu acesso e ainda não recebeu',
  PASTA: 'A Pasta precisa fornecer ou registrar',
  ESTUDO: 'Estudo pontual, e não acompanhamento',
};
