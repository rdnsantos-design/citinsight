import {
  ANO_BASE_IBGE_PADRAO,
  BASES_PUBLICAS_ONDA1,
  INDICADORES_PUBLICOS,
  IndicadorPublicoMeta,
  MunicipioBenchmark,
} from '../data/citinsightData';
import type {
  ApiAuditoriaOnda1,
  ApiBaseAuditoria,
  ApiConfiancaAmostral,
  ApiMedicao,
  StatusAlvoGap,
} from '../services/api';

export type ConfiancaNivel = 'boa' | 'parcial' | 'baixa';
export type { StatusAlvoGap };

export interface ConfiancaAmostral extends ApiConfiancaAmostral {
  badgeClass: string;
  dotClass: string;
}

export interface EstatisticaFaixaIndicador {
  meta: IndicadorPublicoMeta;
  anoCompetencia: number;
  valorBase: number | null;
  media: number | null;
  mediana: number | null;
  p80: number | null;
  gapParaMediana: number | null;
  gapParaP80: number | null;
  statusAlvo: StatusAlvoGap;
  minimo: number | null;
  maximo: number | null;
  posicao: number | null;
  percentil: number | null;
  nMunicipiosCalculo: number;
  totalMunicipiosFaixa: number;
  coberturaPct: number;
  confianca: ConfiancaAmostral;
  cidadesComDado: Array<{
    codigo_ibge: string;
    nome: string;
    uf: string;
    populacao_estimada: number;
    valor: number;
    isBase: boolean;
  }>;
}

export const ROTULO_STATUS_ALVO: Record<StatusAlvoGap, string> = {
  ACIMA_DO_ALVO: 'No alvo',
  PROXIMO: 'Próximo do alvo',
  ABAIXO_DO_ALVO: 'Abaixo do alvo',
  SEM_DADOS: 'Sem dados',
};

export function calcularPercentilAlvo(
  valores: number[],
  percentil = 80,
  menorEMelhor = false
): number | null {
  if (valores.length < 2) return null;
  const ordenados = [...valores].sort((a, b) => (menorEMelhor ? b - a : a - b));
  const frac = Math.max(0, Math.min(100, percentil)) / 100;
  const pos = frac * (ordenados.length - 1);
  const idxInf = Math.floor(pos);
  const idxSup = Math.ceil(pos);
  if (idxInf === idxSup) {
    return Math.round(ordenados[idxInf] * 100) / 100;
  }
  const peso = pos - idxInf;
  const val = ordenados[idxInf] + peso * (ordenados[idxSup] - ordenados[idxInf]);
  return Math.round(val * 100) / 100;
}

export function calcularGapParaAlvo(
  valorBase: number | null,
  mediana: number | null,
  p80: number | null,
  menorEMelhor: boolean | undefined,
  nCalculo: number
): {
  p80: number | null;
  gapParaMediana: number | null;
  gapParaP80: number | null;
  statusAlvo: StatusAlvoGap;
} {
  const inverso = Boolean(menorEMelhor);
  if (
    nCalculo < 2 ||
    valorBase === null ||
    mediana === null ||
    p80 === null ||
    !Number.isFinite(valorBase) ||
    !Number.isFinite(mediana) ||
    !Number.isFinite(p80)
  ) {
    return {
      p80: nCalculo >= 2 ? p80 : null,
      gapParaMediana: null,
      gapParaP80: null,
      statusAlvo: 'SEM_DADOS',
    };
  }

  const gapMediana =
    Math.round((inverso ? mediana - valorBase : valorBase - mediana) * 100) / 100;
  const gapP80 = Math.round((inverso ? p80 - valorBase : valorBase - p80) * 100) / 100;

  const toleranciaP80 = Math.abs(p80) * 0.05;
  let statusAlvo: StatusAlvoGap = 'ABAIXO_DO_ALVO';
  if (gapP80 >= 0) {
    statusAlvo = 'ACIMA_DO_ALVO';
  } else if (gapMediana >= 0 || Math.abs(gapP80) <= toleranciaP80) {
    statusAlvo = 'PROXIMO';
  }

  return {
    p80: Math.round(p80 * 100) / 100,
    gapParaMediana: gapMediana,
    gapParaP80: gapP80,
    statusAlvo,
  };
}

export function formatarDeltaUnidade(deltaAbs: number, unidade: string): string {
  if (unidade === 'R$/hab') {
    const decimals = deltaAbs >= 10 ? 0 : 2;
    return `R$ ${deltaAbs.toLocaleString('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}/hab`;
  }
  if (unidade === '%') {
    return `${deltaAbs.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} p.p.`;
  }
  if (unidade === 'pontos') {
    return `${deltaAbs.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} pts`;
  }
  if (unidade === 'horas') {
    return `${deltaAbs.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} h`;
  }
  if (unidade === 'acessos/100 hab') {
    return `${deltaAbs.toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} ac./100 hab`;
  }
  return `${deltaAbs.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })}${unidade ? ` ${unidade}` : ''}`;
}

export function formatarEsforcoAlvo(
  gap: number | null,
  alvo: 'Mediana' | 'P80',
  unidade: string,
  menorEMelhor?: boolean
): string {
  const inverso = Boolean(menorEMelhor);
  if (gap === null || !Number.isFinite(gap)) {
    return 'Sem amostra comparativa';
  }
  const artigo = alvo === 'Mediana' ? 'a cidade do meio' : 'as 20% melhores';
  const prep = alvo === 'Mediana' ? 'da cidade do meio' : 'das 20% melhores';
  const absGap = Math.abs(gap);

  if (absGap < 0.005) {
    return `No nível ${prep}`;
  }
  if (gap > 0) {
    return inverso
      ? `Melhor que ${artigo} em -${formatarDeltaUnidade(absGap, unidade)}`
      : `Acima ${prep} em +${formatarDeltaUnidade(absGap, unidade)}`;
  }
  return inverso
    ? `Reduzir ${formatarDeltaUnidade(absGap, unidade)} para alcançar ${artigo}`
    : `Faltam +${formatarDeltaUnidade(absGap, unidade)} para alcançar ${artigo}`;
}

export function classificarConfiancaAmostral(
  nValidos: number,
  totalReferencia: number
): ConfiancaAmostral {
  const coberturaPct =
    totalReferencia > 0 ? Math.round((nValidos / totalReferencia) * 1000) / 10 : 0;

  if (nValidos >= 3 && coberturaPct >= 90) {
    return {
      nivel: 'boa',
      rotulo: 'Amostra boa',
      seguro_fepese: true,
      cobertura_pct: coberturaPct,
      nota_fepese: 'Seguro citar média, cidade do meio e posição na conversa com a FEPESE.',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dotClass: 'bg-emerald-600',
    };
  }

  if (nValidos >= 3 && coberturaPct >= 50) {
    return {
      nivel: 'parcial',
      rotulo: 'Amostra parcial',
      seguro_fepese: false,
      cobertura_pct: coberturaPct,
      nota_fepese: `Citar com ressalva explícita da amostra (${nValidos}/${totalReferencia}).`,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      dotClass: 'bg-amber-500',
    };
  }

  return {
    nivel: 'baixa',
    rotulo: 'Cobertura baixa/pendente',
    seguro_fepese: false,
    cobertura_pct: coberturaPct,
    nota_fepese:
      nValidos > 0
        ? 'Não generalizar como média da faixa — usar apenas valor individual ou ampliar coleta.'
        : 'Sem registros carregados para este indicador — coleta pendente.',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-600',
  };
}

export function resolverAnosPorIndicador(medicoes: ApiMedicao[]): Record<string, number> {
  const mapa: Record<string, number> = {};
  for (const med of medicoes) {
    if (!Number.isFinite(med.ano_referencia)) continue;
    mapa[med.indicador_codigo] = Math.max(mapa[med.indicador_codigo] ?? 0, med.ano_referencia);
  }
  return mapa;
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
  municipioBase: MunicipioBenchmark | undefined,
  anosPorIndicador: Record<string, number> = {}
): EstatisticaFaixaIndicador[] {
  const totalFaixa = municipiosFaixa.length;
  const codigoBase = municipioBase?.codigo_ibge ?? '';
  const baseNaFaixa = municipiosFaixa.some((m) => m.codigo_ibge === codigoBase);

  return INDICADORES_PUBLICOS.map((meta) => {
    const anoCompetencia = anosPorIndicador[meta.codigoApi] ?? meta.anoCompetencia;
    const validos = municipiosFaixa
      .map((m) => ({ municipio: m, valor: m[meta.key] }))
      .filter(
        (entry): entry is { municipio: MunicipioBenchmark; valor: number } =>
          entry.valor !== null && Number.isFinite(entry.valor)
      );

    const nCalculo = validos.length;
    const confianca = classificarConfiancaAmostral(nCalculo, totalFaixa);
    const valorBaseRaw = municipioBase ? municipioBase[meta.key] : null;

    if (nCalculo === 0) {
      return {
        meta,
        anoCompetencia,
        valorBase: valorBaseRaw,
        media: null,
        mediana: null,
        p80: null,
        gapParaMediana: null,
        gapParaP80: null,
        statusAlvo: 'SEM_DADOS',
        minimo: null,
        maximo: null,
        posicao: null,
        percentil: null,
        nMunicipiosCalculo: 0,
        totalMunicipiosFaixa: totalFaixa,
        coberturaPct: 0,
        confianca,
        cidadesComDado: [],
      };
    }

    const nums = validos.map((v) => v.valor);
    const media = nums.reduce((acc, v) => acc + v, 0) / nCalculo;
    const mediana = calcularMediana(nums);
    const p80Raw = calcularPercentilAlvo(nums, 80, meta.menorEMelhor);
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

    const gapAlvo = calcularGapParaAlvo(
      valorBaseRaw,
      mediana,
      p80Raw,
      meta.menorEMelhor,
      nCalculo
    );

    return {
      meta,
      anoCompetencia,
      valorBase: valorBaseRaw,
      media,
      mediana,
      p80: gapAlvo.p80,
      gapParaMediana: gapAlvo.gapParaMediana,
      gapParaP80: gapAlvo.gapParaP80,
      statusAlvo: gapAlvo.statusAlvo,
      minimo,
      maximo,
      posicao,
      percentil,
      nMunicipiosCalculo: nCalculo,
      totalMunicipiosFaixa: totalFaixa,
      coberturaPct: confianca.cobertura_pct,
      confianca,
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

export function gerarAuditoriaOnda1Local(
  municipios: MunicipioBenchmark[],
  medicoes: ApiMedicao[]
): ApiAuditoriaOnda1 {
  const totalMunicipios = municipios.length;
  const bases: ApiBaseAuditoria[] = BASES_PUBLICAS_ONDA1.map((base) => {
    let registrosCount = 0;
    let municipiosDistintos = 0;
    let anosCompetencia: number[] = [];
    let ultimaAtualizacao: string | null = null;

    if (base.tabelaPopulacao) {
      const validos = municipios.filter((m) => m.populacao_estimada > 0);
      registrosCount = validos.length;
      municipiosDistintos = validos.length;
      anosCompetencia = Array.from(new Set(validos.map((m) => m.ano_populacao_ibge))).sort(
        (a, b) => a - b
      );
      const popMeds = medicoes.filter((m) => m.indicador_codigo === 'POPULACAO_ESTIMADA');
      ultimaAtualizacao = popMeds.length > 0 ? popMeds[0].atualizado_em : null;
    } else {
      const indSet = new Set(base.indicadores);
      const medsBase = medicoes.filter((m) => indSet.has(m.indicador_codigo));
      registrosCount = medsBase.length;
      municipiosDistintos = new Set(medsBase.map((m) => m.codigo_ibge)).size;
      anosCompetencia = Array.from(new Set(medsBase.map((m) => m.ano_referencia))).sort(
        (a, b) => a - b
      );
      ultimaAtualizacao =
        medsBase.length > 0
          ? medsBase.reduce(
              (latest, item) => (item.atualizado_em > latest ? item.atualizado_em : latest),
              medsBase[0].atualizado_em
            )
          : null;
    }

    const confianca = classificarConfiancaAmostral(municipiosDistintos, totalMunicipios);
    return {
      id: base.id,
      nome: base.nome,
      orgao: base.orgao,
      torre: base.torre,
      coletor: base.coletor,
      status: registrosCount > 0 ? 'carregada' : 'vazia',
      registros_banco: registrosCount,
      municipios_com_dado: municipiosDistintos,
      total_municipios_banco: totalMunicipios,
      cobertura_pct: confianca.cobertura_pct,
      anos_competencia: anosCompetencia,
      ultima_atualizacao: ultimaAtualizacao,
      confianca_amostral: {
        nivel: confianca.nivel,
        rotulo: confianca.rotulo,
        seguro_fepese: confianca.seguro_fepese,
        cobertura_pct: confianca.cobertura_pct,
        nota_fepese: confianca.nota_fepese,
      },
      escopo_observacao: base.escopoObservacao,
    };
  });

  return {
    origem_auditoria: 'cache_local',
    gerado_em: new Date().toISOString(),
    ano_base_ibge: ANO_BASE_IBGE_PADRAO,
    total_municipios_banco: totalMunicipios,
    resumo_bases: {
      total: bases.length,
      carregadas: bases.filter((b) => b.status === 'carregada').length,
      em_coleta: 0,
      vazias: bases.filter((b) => b.status === 'vazia').length,
    },
    bases,
  };
}

export interface PontoSerieHistorica {
  ano: number;
  valorBase: number | null;
  mediaFaixa: number | null;
  medianaFaixa: number | null;
  posicao: number | null;
  percentil: number | null;
  nMunicipiosCalculo: number;
  totalMunicipiosFaixa: number;
  confianca: ConfiancaAmostral;
  valoresPares: Record<string, number | null>;
}

export function calcularSerieHistoricaLocal(
  municipiosFaixa: MunicipioBenchmark[],
  medicoes: ApiMedicao[],
  meta: IndicadorPublicoMeta,
  codigoBase: string,
  codigosPares: string[],
  anoInicio = 2019,
  anoFim = 2025
): PontoSerieHistorica[] {
  const codigosFaixa = new Set(municipiosFaixa.map((m) => m.codigo_ibge));
  const totalFaixa = municipiosFaixa.length;
  const paresUnicos = codigosPares.filter((c) => c !== codigoBase);

  const porAno = new Map<number, Map<string, number>>();
  for (const med of medicoes) {
    if (med.indicador_codigo !== meta.codigoApi) continue;
    if (med.ano_referencia < anoInicio || med.ano_referencia > anoFim) continue;
    if (!Number.isFinite(med.valor)) continue;
    let mapaAno = porAno.get(med.ano_referencia);
    if (!mapaAno) {
      mapaAno = new Map<string, number>();
      porAno.set(med.ano_referencia, mapaAno);
    }
    mapaAno.set(med.codigo_ibge, med.valor);
  }

  const pontos: PontoSerieHistorica[] = [];
  for (let ano = anoInicio; ano <= anoFim; ano += 1) {
    const mapaAno = porAno.get(ano) ?? new Map<string, number>();
    const validosFaixa: Array<{ cod: string; valor: number }> = [];
    for (const cod of codigosFaixa) {
      const val = mapaAno.get(cod);
      if (val !== undefined && Number.isFinite(val)) {
        validosFaixa.push({ cod, valor: val });
      }
    }

    const nCalculo = validosFaixa.length;
    const confianca = classificarConfiancaAmostral(nCalculo, totalFaixa);
    const valorBase = mapaAno.get(codigoBase) ?? null;

    let mediaFaixa: number | null = null;
    let medianaFaixa: number | null = null;
    let posicao: number | null = null;
    let percentil: number | null = null;

    if (nCalculo > 0) {
      const nums = validosFaixa.map((v) => v.valor);
      mediaFaixa = nums.reduce((acc, v) => acc + v, 0) / nCalculo;
      medianaFaixa = calcularMediana(nums);

      if (codigosFaixa.has(codigoBase) && valorBase !== null) {
        const melhores = validosFaixa.filter((item) =>
          meta.menorEMelhor ? item.valor < valorBase : item.valor > valorBase
        ).length;
        posicao = melhores + 1;
        percentil =
          nCalculo === 1 ? 100 : Math.round(((nCalculo - posicao) / (nCalculo - 1)) * 1000) / 10;
      }
    }

    const valoresPares: Record<string, number | null> = {};
    for (const codPar of paresUnicos) {
      valoresPares[codPar] = mapaAno.get(codPar) ?? null;
    }

    pontos.push({
      ano,
      valorBase,
      mediaFaixa,
      medianaFaixa,
      posicao,
      percentil,
      nMunicipiosCalculo: nCalculo,
      totalMunicipiosFaixa: totalFaixa,
      confianca,
      valoresPares,
    });
  }

  return pontos;
}
