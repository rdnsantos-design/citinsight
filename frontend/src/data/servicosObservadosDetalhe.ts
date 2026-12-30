import dados from './servicosObservadosDetalhe.json';
import type { SituacaoOperacional } from './caminhoDoIndice';
import { observadoPorId, type BaseFepese, type Observado, type Questao } from './servicosObservados';

/** Arquivo grande: só a página do serviço importa este módulo. */
export type TipoDeNumero = 'PARTE' | 'REDE' | 'CONTEXTO' | 'SINAL' | 'DESPESA';

export interface NumeroObservado {
  id: string;
  servicos: string[];
  titulo: string;
  valor: number;
  unidade: string;
  quando: string | null;
  ano: number;
  tipo: TipoDeNumero;
  mede: Questao | null;
  cuidado: string;
  fonte: string;
  pagina: string | null;
  /** Falso: o valor veio da pesquisa e ainda não o abrimos na fonte. */
  conferido: boolean;
}

export interface Serie {
  servico: string;
  titulo: string;
  unidade: string;
  fonte: string;
  valores: number[];
}

interface TextoComNumeros {
  mostra: string;
  naoMostra: string;
  medidas: Record<Exclude<Questao, 'experiencia'>, string>;
  perguntas: { codigo?: string; texto: string; situacao: SituacaoOperacional | null }[];
}
interface TextoSelecionado {
  porque: string;
  cuidado: string;
}

export interface ServicoObservado {
  observado: Observado;
  texto: TextoComNumeros | TextoSelecionado;
  numeros: NumeroObservado[];
  serie: Serie | undefined;
}

export const FONTES = dados.fontes as Record<string, { nome: string; url: string | null }>;
export const NUMEROS = dados.numeros as NumeroObservado[];
const TEXTOS = dados.servicos as Record<string, TextoComNumeros | TextoSelecionado>;
const SERIES = dados.series as Serie[];

export const NOME_TIPO: Record<TipoDeNumero, string> = {
  PARTE: 'Mede uma parte do serviço',
  REDE: 'Número da rede toda, maior que este serviço',
  CONTEXTO: 'Só ajuda a entender o assunto',
  SINAL: 'Reclamações e pedidos, não serviço feito',
  DESPESA: 'Despesa pública, não custo do serviço',
};

export const TEXTO_FEPESE: Record<BaseFepese, string> = {
  BASE_RELACIONADA_DISPONIVEL: 'A FEPESE diz ter uma base sobre este assunto.',
  BASE_RELACIONADA_EM_ANDAMENTO: 'A FEPESE diz estar preparando uma base sobre este assunto.',
  FONTE_PUBLICA_RELACIONADA_CONCLUIDA: 'A FEPESE diz já ter tratado uma fonte pública sobre este assunto.',
  BASE_CANDIDATA_TRANSVERSAL: 'Uma base geral da FEPESE pode servir. Falta conferir.',
  APENAS_PERGUNTA_MAPEADA: 'A FEPESE tem a pergunta, mas não achamos a base.',
  SOMENTE_CONTEXTO_RELACIONADO: 'A FEPESE só trata de um assunto próximo.',
  SEM_CORRESPONDENCIA_ESPECIFICA_LOCALIZADA: 'Não achamos nada da FEPESE sobre este serviço.',
  NAO_VERIFICADO: 'Ainda não verificamos o que a FEPESE tem sobre este serviço.',
};

export function servicoObservado(id: string): ServicoObservado | null {
  const observado = observadoPorId(id);
  if (!observado) return null;
  return {
    observado,
    texto: TEXTOS[id],
    numeros: NUMEROS.filter((n) => n.servicos.includes(id)),
    serie: SERIES.find((s) => s.servico === id),
  };
}
