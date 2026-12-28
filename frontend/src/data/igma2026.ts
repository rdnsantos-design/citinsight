import dados from '../../../backend/data/igma_2026.json';

/** Só Joinville. Valores copiados da tela do IGMA; `null` quando a plataforma mostra "n/d". */
export interface IndicadorIgma {
  id: string;
  nome: string;
  pilar: string;
  esfera: string;
  valor: number | null;
  unidade: string;
  posicaoBrasil: number | null;
  posicaoSc: number | null;
  /** O IGMA mede o estado inteiro: não há posição entre cidades. */
  medeEstadoInteiro: boolean;
  melhorQuando: 'maior' | 'menor';
  impacto: string;
  fonteOriginal: string;
  pasta: string;
  competencia: 'MUNICIPAL' | 'COMPARTILHADA' | 'EXTERNA';
  orgaoExterno: string | null;
  situacao: 'JA_TEMOS' | 'PARECIDO' | 'NOVO';
  /** O que o CitInsight já tem sobre o mesmo assunto. */
  noCitInsight: string | null;
}

export interface NotaIgma {
  nome: string;
  nota: number;
  posicaoBrasil: number;
  posicaoSc: number;
  posicaoFaixa: { posicao: number; total: number };
  notasPorAno: Record<string, number>;
}

export const IGMA_2026 = {
  ...dados,
  geral: dados.geral as NotaIgma,
  pilares: dados.pilares as NotaIgma[],
  indicadores: dados.indicadores as IndicadorIgma[],
};

const numero = (valor: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CAPAG: Record<number, string> = { 4: 'A', 3: 'B', 2: 'C', 1: 'D' };

export function textoValorIgma({ valor, unidade }: IndicadorIgma): string {
  if (valor === null) return 'Sem dado no IGMA';
  if (unidade.startsWith('Sim=1')) return valor === 1 ? 'Sim' : 'Não';
  if (unidade.startsWith('A=4')) return `Classe ${CAPAG[valor]}`;
  if (unidade.startsWith('A=20')) return `${numero(valor)} pontos`;
  if (unidade === '%') return `${numero(valor)}%`;
  if (unidade === 'R$') return `R$ ${numero(valor)}`;
  if (unidade.startsWith('R$/')) return `R$ ${numero(valor)} por ${unidade.slice(3)}`;
  if (unidade === 'Nota' || unidade === 'Número') return numero(valor);
  return `${numero(valor)} ${unidade.toLowerCase()}`;
}

export function textoPosicaoIgma(ind: IndicadorIgma): string | null {
  if (ind.medeEstadoInteiro) return 'Mede o estado inteiro, sem posição entre cidades';
  if (ind.posicaoBrasil === null) return null;
  const brasil = `${ind.posicaoBrasil.toLocaleString('pt-BR')}º de ${IGMA_2026.totalBrasil.toLocaleString('pt-BR')} no Brasil`;
  return ind.posicaoSc === null ? brasil : `${brasil} · ${ind.posicaoSc}º de ${IGMA_2026.totalSc} em SC`;
}

/** Índices do CitInsight que trazem a mesma medida, pelo texto do cruzamento. */
export function indicesComMesmaMedida(ind: IndicadorIgma): string[] {
  if (ind.situacao !== 'JA_TEMOS' || !ind.noCitInsight) return [];
  const nomes: [string, string][] = [
    ['IPS', 'IPS Brasil 2026'],
    ['CSC', 'CSC 2026'],
    ['CLP', 'CLP 2026'],
    ['IEGM', 'IEGM TCE-SC'],
  ];
  return nomes.filter(([sigla]) => ind.noCitInsight!.includes(sigla)).map(([, nome]) => nome);
}
