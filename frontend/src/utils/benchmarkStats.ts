import {
  INDICADORES_PUBLICOS,
  IndicadorPublicoMeta,
  MunicipioBenchmark,
} from '../data/citinsightData';

export interface EstatisticaFaixaIndicador {
  meta: IndicadorPublicoMeta;
  valorBase: number | null;
  media: number | null;
  mediana: number | null;
  minimo: number | null;
  maximo: number | null;
  posicao: number | null;
  percentil: number | null;
  nMunicipiosCalculo: number;
  totalMunicipiosFaixa: number;
  coberturaPct: number;
  cidadesComDado: Array<{
    codigo_ibge: string;
    nome: string;
    uf: string;
    populacao_estimada: number;
    valor: number;
    isBase: boolean;
  }>;
}

function calcularMediana(valores: number[]): number {
  const sorted = [...valores].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

export function filtrarPorFaixaPopulacional(
  municipios: MunicipioBenchmark[],
  popMin: number,
  popMax: number
): MunicipioBenchmark[] {
  return municipios
    .filter((m) => m.populacao_estimada >= popMin && m.populacao_estimada <= popMax)
    .sort((a, b) => b.populacao_estimada - a.populacao_estimada);
}

export function calcularEstatisticasFaixa(
  municipiosFaixa: MunicipioBenchmark[],
  municipioBase: MunicipioBenchmark | undefined
): EstatisticaFaixaIndicador[] {
  const totalFaixa = municipiosFaixa.length;
  const codigoBase = municipioBase?.codigo_ibge ?? '';
  const baseNaFaixa = municipiosFaixa.some((m) => m.codigo_ibge === codigoBase);

  return INDICADORES_PUBLICOS.map((meta) => {
    const validos = municipiosFaixa
      .map((m) => ({ municipio: m, valor: m[meta.key] }))
      .filter(
        (entry): entry is { municipio: MunicipioBenchmark; valor: number } =>
          entry.valor !== null && Number.isFinite(entry.valor)
      );

    const nCalculo = validos.length;
    const coberturaPct = totalFaixa > 0 ? Math.round((nCalculo / totalFaixa) * 1000) / 10 : 0;
    const valorBaseRaw = municipioBase ? municipioBase[meta.key] : null;

    if (nCalculo === 0) {
      return {
        meta,
        valorBase: valorBaseRaw,
        media: null,
        mediana: null,
        minimo: null,
        maximo: null,
        posicao: null,
        percentil: null,
        nMunicipiosCalculo: 0,
        totalMunicipiosFaixa: totalFaixa,
        coberturaPct: 0,
        cidadesComDado: [],
      };
    }

    const nums = validos.map((v) => v.valor);
    const media = nums.reduce((acc, v) => acc + v, 0) / nCalculo;
    const mediana = calcularMediana(nums);
    const minimo = Math.min(...nums);
    const maximo = Math.max(...nums);

    const ordenados = [...validos].sort((a, b) =>
      meta.menorEMelhor ? a.valor - b.valor : b.valor - a.valor
    );

    let posicao: number | null = null;
    let percentil: number | null = null;

    if (baseNaFaixa && valorBaseRaw !== null && Number.isFinite(valorBaseRaw)) {
      const melhores = ordenados.filter((item) =>
        meta.menorEMelhor ? item.valor < valorBaseRaw : item.valor > valorBaseRaw
      ).length;
      posicao = melhores + 1;
      percentil =
        nCalculo === 1
          ? 100
          : Math.round(((nCalculo - posicao) / (nCalculo - 1)) * 1000) / 10;
    }

    return {
      meta,
      valorBase: valorBaseRaw,
      media,
      mediana,
      minimo,
      maximo,
      posicao,
      percentil,
      nMunicipiosCalculo: nCalculo,
      totalMunicipiosFaixa: totalFaixa,
      coberturaPct,
      cidadesComDado: ordenados.map((item) => ({
        codigo_ibge: item.municipio.codigo_ibge,
        nome: item.municipio.nome,
        uf: item.municipio.uf,
        populacao_estimada: item.municipio.populacao_estimada,
        valor: item.valor,
        isBase: item.municipio.codigo_ibge === codigoBase,
      })),
    };
  });
}
