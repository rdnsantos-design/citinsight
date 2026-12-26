import iegmMunicipal from '../../../backend/data/iegm_municipal.json';

/** Nota do IEGM por município, dos dados abertos do IRB. Gerado por backend/scripts/gerar_iegm_municipal.py. */
export type DimensaoIegm = keyof (typeof iegmMunicipal.joinville)['2024'];

export const IEGM_MUNICIPAL_FONTE = iegmMunicipal.fonte;
/** Quantas cidades existem na faixa de 500 mil a 1 milhão, com ou sem dado do IEGM. */
export const IEGM_CIDADES_DO_PORTE = iegmMunicipal.cidades_do_porte;
export const IEGM_JOINVILLE_2023 = iegmMunicipal.joinville['2023'];
export const IEGM_JOINVILLE_2024 = iegmMunicipal.joinville['2024'];

const PORTE_2024 = iegmMunicipal.cidades_2024.filter((c) => c.mesmoPorte);

const formatarNota = (nota: number) =>
  nota.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

export const textoNotaIegm = (d: { nota: number; faixa: string }) =>
  `${formatarNota(d.nota)} · Faixa ${d.faixa}`;

/** Ex.: "0,43 · Faixa C · 99º de 295 em SC". */
export function textoDimensaoJoinville(codigo: DimensaoIegm): string {
  const d = IEGM_JOINVILLE_2024[codigo];
  return `${textoNotaIegm(d)} · ${d.sc.posicao}º de ${d.sc.total} em SC`;
}

/** Nota da dimensão na escala de 0 a 100 usada na matriz do consultor. */
export const desempenhoIegm = (codigo: DimensaoIegm): number =>
  Math.round(IEGM_JOINVILLE_2024[codigo].nota * 100);

/** Nota de 2024 da cidade e lugar dela entre as do mesmo porte com dado; null quando não há registro. */
export function iegm2024DaCidade(nome: string, uf: string) {
  const cidade = iegmMunicipal.cidades_2024.find((c) => c.nome === nome && c.uf === uf);
  if (!cidade) return null;
  return {
    nota: cidade.nota,
    faixa: cidade.faixa,
    posicaoFaixa: cidade.mesmoPorte
      ? {
          posicao: PORTE_2024.filter((c) => c.nota > cidade.nota).length + 1,
          total: PORTE_2024.length,
        }
      : null,
  };
}
