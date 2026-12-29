import clp2026Raw from './clp2026Comparativo.json';
import csc2026Raw from './csc2026Comparativo.json';

export interface CidadeComparativo {
  ibge: string;
  nome: string;
  uf: string;
  populacao: number;
  mesmoPorte: boolean;
  notaGeral: number | null;
  colocacaoGeral: number | null;
}

export interface CorrecaoFonte {
  valorNoIndice: number | null;
  motivo: string;
  url: string;
}

export interface IndicadorComparativo {
  nome: string;
  descricao: string;
  dimensao: string;
  pilar: string;
  pasta: string;
  polaridade: 'maior_melhor' | 'menor_melhor';
  unidade: string;
  fonte: string;
  ano: string;
  aviso: string | null;
  /** Por código IBGE: valor que a fonte original corrigiu depois. */
  correcoes: Record<string, CorrecaoFonte>;
  /** Mesma ordem de `cidades`; null = dado ausente. */
  valores: Array<number | null>;
  /** Edição anterior do índice, só quando o método é o mesmo e o dado é de outro ano. */
  anterior: { ano: string; valores: Array<number | null> } | null;
  semEvolucao: string | null;
  /** Gasto, por exemplo: a posição vai do maior ao menor, sem dizer o que é melhor. */
  semJuizo?: boolean;
  /** O registro muda entre cidades: mostra os valores, sem posição, mediana nem melhor do grupo. */
  naoComparavel?: boolean;
}

export interface ComparativoIndice {
  indice: string;
  fonte: string;
  cidades: CidadeComparativo[];
  indicadores: IndicadorComparativo[];
  omitidos: string | null;
}

export interface CidadeValor {
  cidade: CidadeComparativo;
  valor: number;
  posicao: number;
}

export interface LinhaComparativo {
  indicador: IndicadorComparativo;
  valorFoco: number | null;
  valorAnteriorFoco: number | null;
  /** 1 = melhor. null quando a cidade em foco não tem dado. */
  posicaoFoco: number | null;
  /** Cidades do mesmo porte com dado (n) e no grupo (N). */
  comDado: number;
  totalGrupo: number;
  mediana: number | null;
  ranking: CidadeValor[];
}

export const COMPARATIVO_CLP_2026 = clp2026Raw as unknown as ComparativoIndice;
export const COMPARATIVO_CSC_2026 = csc2026Raw as unknown as ComparativoIndice;

const IBGE_JOINVILLE = '4209102';

function calcularMediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 1
    ? ordenados[meio]
    : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

/** Posições e mediana só contam as cidades do mesmo porte; empates dividem a posição. */
export function montarLinhas(
  dados: ComparativoIndice,
  ibgeFoco: string = IBGE_JOINVILLE
): LinhaComparativo[] {
  const indiceFoco = dados.cidades.findIndex((c) => c.ibge === ibgeFoco);
  const totalGrupo = dados.cidades.filter((c) => c.mesmoPorte).length;

  return dados.indicadores.map((indicador) => {
    const doGrupo: Array<{ cidade: CidadeComparativo; valor: number }> = [];
    dados.cidades.forEach((cidade, i) => {
      const valor = indicador.valores[i];
      if (cidade.mesmoPorte && valor !== null) doGrupo.push({ cidade, valor });
    });
    const melhorQue = (a: number, b: number) =>
      indicador.polaridade === 'maior_melhor' ? a > b : a < b;
    const posicaoDe = (valor: number) =>
      doGrupo.filter((item) => melhorQue(item.valor, valor)).length + 1;

    const ranking = doGrupo
      .map((item) => ({ ...item, posicao: posicaoDe(item.valor) }))
      .sort(
        (a, b) =>
          (indicador.naoComparavel ? 0 : a.posicao - b.posicao) ||
          a.cidade.nome.localeCompare(b.cidade.nome)
      );

    const valorFoco = indiceFoco >= 0 ? indicador.valores[indiceFoco] : null;
    return {
      indicador,
      valorFoco,
      valorAnteriorFoco: indiceFoco >= 0 ? (indicador.anterior?.valores[indiceFoco] ?? null) : null,
      posicaoFoco:
        valorFoco === null || indicador.naoComparavel ? null : posicaoDe(valorFoco),
      comDado: doGrupo.length,
      totalGrupo,
      mediana: indicador.naoComparavel
        ? null
        : calcularMediana(doGrupo.map((item) => item.valor)),
      ranking,
    };
  });
}

export function valorDaCidade(
  dados: ComparativoIndice,
  indicador: IndicadorComparativo,
  ibge: string
): number | null {
  const i = dados.cidades.findIndex((c) => c.ibge === ibge);
  return i >= 0 ? indicador.valores[i] : null;
}

export function notaGeralNoIndice(
  dados: ComparativoIndice,
  nome: string,
  uf: string
): number | null {
  return dados.cidades.find((c) => c.nome === nome && c.uf === uf)?.notaGeral ?? null;
}

/** Nota e colocação geral da cidade e o lugar dela entre as do mesmo porte (null fora da faixa). */
export function posicoesNoIndice(
  dados: ComparativoIndice,
  nome: string,
  uf: string
): {
  nota: number | null;
  geral: number | null;
  faixa: { posicao: number; total: number } | null;
} | null {
  const cidade = dados.cidades.find((c) => c.nome === nome && c.uf === uf);
  if (!cidade) return null;
  const { colocacaoGeral, mesmoPorte, notaGeral } = cidade;
  if (colocacaoGeral === null || !mesmoPorte) {
    return { nota: notaGeral, geral: colocacaoGeral, faixa: null };
  }
  const colocacoes = dados.cidades
    .filter((c) => c.mesmoPorte)
    .map((c) => c.colocacaoGeral)
    .filter((c): c is number => c !== null);
  return {
    nota: notaGeral,
    geral: colocacaoGeral,
    faixa: {
      posicao: colocacoes.filter((c) => c < colocacaoGeral).length + 1,
      total: colocacoes.length,
    },
  };
}

/** Valor já formatado, ou null quando o índice não traz esse indicador ou essa cidade. */
export function textoValorNoIndice(
  dados: ComparativoIndice,
  nomeIndicador: string,
  nomeCidade: string,
  uf: string
): string | null {
  const indicador = dados.indicadores.find((i) => i.nome === nomeIndicador);
  const cidade = dados.cidades.findIndex((c) => c.nome === nomeCidade && c.uf === uf);
  if (!indicador || cidade < 0 || indicador.valores[cidade] === null) return null;
  return formatarValorComparativo(indicador.valores[cidade], indicador.unidade);
}

export function formatarValorComparativo(valor: number | null, unidade: string): string {
  if (valor === null) return 'sem dado';
  const absoluto = Math.abs(valor);
  const casas = absoluto >= 1000 ? 0 : absoluto >= 1 || absoluto === 0 ? 1 : absoluto >= 0.01 ? 2 : 4;
  const numero = valor.toLocaleString('pt-BR', { maximumFractionDigits: casas });
  if (unidade === '%') return `${numero}%`;
  if (unidade.startsWith('R$')) return `R$ ${numero}`;
  if (unidade.startsWith('US$')) return `US$ ${numero}`;
  return numero;
}
