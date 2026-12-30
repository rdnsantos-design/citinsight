import type { CandidataPrioridade } from '../services/metasApi';
import { IMPACTO } from './impactoNoCidadao';
import { posicaoDoTema } from './prioridadesDaPrefeita';

export type Nivel = 'Alto' | 'Médio' | 'Baixo';
export const NIVEIS: Nivel[] = ['Alto', 'Médio', 'Baixo'];

/** Em três partes iguais da escala de 0 a 100. */
const nivel = (pontos: number): Nivel => (pontos >= 67 ? 'Alto' : pontos >= 33 ? 'Médio' : 'Baixo');

/** De 0 a 100: a parte das cidades do porte que está melhor do que Joinville. null: sem comparação. */
export function atrasoDoTema(tema: CandidataPrioridade): number | null {
  if (tema.nota?.distancia != null) return tema.nota.distancia;
  const { posicao, total } = posicaoDoTema(tema);
  return posicao !== null && total !== null && total > 1 ? ((posicao - 1) / (total - 1)) * 100 : null;
}

export function nivelDoAtraso(tema: CandidataPrioridade): Nivel | null {
  const atraso = atrasoDoTema(tema);
  return atraso === null ? null : nivel(atraso);
}

export type FaixaDePeso = 'ALTO' | 'MEDIO' | 'BAIXO' | 'FORA';
export const FAIXAS_DE_PESO: ReadonlyArray<[FaixaDePeso, string]> = [
  ['ALTO', 'Alto (40 ou mais)'],
  ['MEDIO', 'Médio (20 a 39)'],
  ['BAIXO', 'Baixo (menos de 20)'],
  ['FORA', 'Fora dos índices ou sem dado'],
];

/** Peso médio do assunto no CLP, no IPS e no CSC. Poucos passam de 60, por isso as faixas são mais baixas. */
export function faixaDePeso({ nota }: CandidataPrioridade): FaixaDePeso {
  if (!nota?.peso) return 'FORA';
  return nota.peso >= 40 ? 'ALTO' : nota.peso >= 20 ? 'MEDIO' : 'BAIXO';
}

/** O que os três critérios, juntos, sugerem fazer. É regra fixa, sem IA. null: falta algum critério. */
export function leituraDoTema(tema: CandidataPrioridade): string | null {
  const { nota, autonomia } = tema;
  const atraso = nivelDoAtraso(tema);
  if (!autonomia || !atraso || !nota?.classe) return null;
  if (!nota.municipal) return 'Fora do controle da Prefeitura: serve para acompanhar e cobrar.';
  if (nota.quaseAtendido) return 'Quase todos já são atendidos: é assunto para manter.';
  if (atraso === 'Baixo') return 'Joinville já está entre as primeiras: é assunto para manter e acompanhar.';
  const com = autonomia.dependeDe ?? 'outros órgãos';
  if (autonomia.nivel === 'Baixa')
    return `Pede cobrança e parceria com ${com}: a meta deve ser sobre o que a Prefeitura faz, e não sobre o resultado todo.`;
  if (autonomia.nivel === 'Média') return `Pede meta em conjunto com ${com}, com a parte da Prefeitura separada.`;
  return IMPACTO[nota.classe].nivel > 1
    ? 'Bom candidato a prioridade: há atraso, o cidadão sente e a Prefeitura pode assumir o resultado.'
    : 'A Prefeitura resolve sozinha, mas o cidadão quase não percebe: cabe na rotina da Pasta.';
}
