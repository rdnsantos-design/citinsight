import idgm2024Raw from './idgm2024Ranking.json';
import { COMPARATIVO_CLP_2026 } from './comparativoIndicadores';

/** Ranking geral do IDGM 2024: as 100 maiores cidades, copiado das duas tabelas do relatório da Macroplan. */
export const IDGM_2024_TOTAL = idgm2024Raw.cidades.length;

const chave = (nome: string, uf: string) => `${nome}|${uf}`;

const CIDADES_DO_PORTE = new Set(
  COMPARATIVO_CLP_2026.cidades.filter((c) => c.mesmoPorte).map((c) => chave(c.nome, c.uf))
);
const NOTAS_DO_PORTE = idgm2024Raw.cidades
  .filter((c) => CIDADES_DO_PORTE.has(chave(c.nome, c.uf)))
  .map((c) => c.nota)
  .sort((a, b) => b - a);

export const formatarNotaIdgm = (nota: number) =>
  nota.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** Mediana das cidades de 500 mil a 1 milhão de habitantes; são 33, então é a do meio. */
export const IDGM_2024_MEDIANA_PORTE = NOTAS_DO_PORTE[Math.floor(NOTAS_DO_PORTE.length / 2)];
export const IDGM_2024_TOTAL_PORTE = NOTAS_DO_PORTE.length;

/** Nota e posições da cidade; null quando ela não está entre as 100 do relatório. */
export function idgm2024DaCidade(nome: string, uf: string) {
  const cidade = idgm2024Raw.cidades.find((c) => c.nome === nome && c.uf === uf);
  if (!cidade) return null;
  return {
    nota: cidade.nota,
    posicao: cidade.posicao,
    posicaoFaixa: CIDADES_DO_PORTE.has(chave(nome, uf))
      ? {
          posicao: NOTAS_DO_PORTE.filter((n) => n > cidade.nota).length + 1,
          total: NOTAS_DO_PORTE.length,
        }
      : null,
  };
}
