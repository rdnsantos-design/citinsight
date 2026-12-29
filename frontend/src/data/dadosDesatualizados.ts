import lista from '../../../backend/data/dados_desatualizados.json';
import type { IndiceHomeId } from './indicesCatalogoHome';

/** Dado à vista, mas velho demais para apoiar decisão. O servidor lê o mesmo arquivo. */
export interface DadoDesatualizado {
  id: string;
  /** CONGELADO: as ações param. SUBSTITUIDO: o site já usa um dado mais novo. */
  situacao: 'CONGELADO' | 'SUBSTITUIDO';
  assunto: string;
  pasta: string;
  valor: number;
  unidade: string;
  ano: string;
  fonte: string;
  indices: IndiceHomeId[];
  chaves: string[];
  motivo: string;
  comoResolver: string;
  /** Título do próximo passo da Pasta, quando é ela quem confere o número. */
  tarefa?: string;
  alternativa: string | null;
}

export const DADOS_DESATUALIZADOS = lista.itens as DadoDesatualizado[];
export const CONFERIDOS_EM = lista.atualizadoEm;

const POR_CHAVE = new Map(
  DADOS_DESATUALIZADOS.flatMap((item) => item.chaves.map((chave) => [chave, item] as const))
);

/** `chave`: ponto da árvore, indicador da Pasta, prioridade do ano ou linha de um comparativo. */
export const dadoDesatualizado = (chave: string | null | undefined): DadoDesatualizado | null =>
  (chave && POR_CHAVE.get(chave)) || null;

export function dadoCongelado(chave: string | null | undefined): DadoDesatualizado | null {
  const item = dadoDesatualizado(chave);
  return item?.situacao === 'CONGELADO' ? item : null;
}

export const desatualizadosDoIndice = (indiceId: string): DadoDesatualizado[] =>
  DADOS_DESATUALIZADOS.filter((item) => item.indices.some((id) => id === indiceId));
