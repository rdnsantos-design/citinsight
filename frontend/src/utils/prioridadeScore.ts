import { CLP_2025_JOINVILLE, type PilarClp2025 } from '../data/clp2025Data';
import { CONSULTORES_POR_PASTA } from '../data/consultores';
import {
  OUVIDORIA_2025_RESUMO,
  reclamacoesParaIndicadores,
  type DemandaParaIndicador,
} from '../data/ouvidoria2025Data';
import type { IpaItem } from '../types/pastaConsultor';

export type FaixaPrioridade = 'CRITICA' | 'ALTA' | 'MEDIA' | 'MONITORAR' | 'SEM_DADOS';

export interface PesosPrioridade {
  performance: number;
  ipa: number;
  ouvidoria: number;
}

export interface ScorePrioridadeInput {
  gapPerformance: number | null;
  importanciaIpa: number | null;
  pressaoOuvidoria: number | null;
}

export interface ScorePrioridadeResult {
  scoreFinal: number | null;
  pesosAplicados: PesosPrioridade;
  ouvidoriaNull: boolean;
  faixaPrioridade: FaixaPrioridade;
}

export interface VinculoOuvidoriaScore {
  volumeOuvidoria: number | null;
  pressaoOuvidoria: number | null;
  demandasOrigem: string[];
  recortePorBairro: null;
}

export interface IndicadorPrioridadeRankingItem {
  id: string;
  indicador: string;
  pastaSigla: string;
  pastaTitularRaw: string;
  pastaNome: string;
  origem: string;
  posicaoOficial: string;
  quadranteIpa: IpaItem['quadrante'] | null;
  gapPerformance: number | null;
  importanciaIpa: number | null;
  volumeOuvidoria: number | null;
  pressaoOuvidoria: number | null;
  demandasOuvidoria: string[];
  scoreFinal: number | null;
  pesosAplicados: PesosPrioridade;
  ouvidoriaNull: boolean;
  faixaPrioridade: FaixaPrioridade;
  fonteCalculo: 'CONSULTOR_IPA' | 'CLP_2025_PILAR';
}

export const PESOS_COM_OUVIDORIA: Readonly<PesosPrioridade> = {
  performance: 0.45,
  ipa: 0.3,
  ouvidoria: 0.25,
};

export const PESOS_SEM_OUVIDORIA: Readonly<PesosPrioridade> = {
  performance: 0.6,
  ipa: 0.4,
  ouvidoria: 0,
};

export const ROTULO_FAIXA_PRIORIDADE: Record<FaixaPrioridade, string> = {
  CRITICA: 'Crítica',
  ALTA: 'Alta',
  MEDIA: 'Média',
  MONITORAR: 'Monitorar',
  SEM_DADOS: 'Sem dados',
};

export const MAX_VOLUME_OUVIDORIA_2025: number = Math.max(
  0,
  ...reclamacoesParaIndicadores.map((d) => d.quantidade)
);

const MAX_PESO_CLP_2025: number = Math.max(
  1,
  ...CLP_2025_JOINVILLE.pilares.map((p) => p.pesoPct)
);

const DEMANDAS_POR_ID = new Map<string, DemandaParaIndicador>(
  reclamacoesParaIndicadores.map((d) => [d.id, d])
);

function clamp(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

function arredondar1Casa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

/**
 * Normaliza volume de Ouvidoria em escala 0–100 via log1p.
 * Nunca transforma null ou <= 0 em zero: retorna null para preservar ausência de dado.
 */
export function normalizarLogOuvidoria(
  volume: number | null,
  maxVolume: number
): number | null {
  if (
    volume === null ||
    !Number.isFinite(volume) ||
    volume <= 0 ||
    !Number.isFinite(maxVolume) ||
    maxVolume <= 0
  ) {
    return null;
  }

  const normalizado = (Math.log1p(volume) / Math.log1p(maxVolume)) * 100;
  return arredondar1Casa(clamp(normalizado, 0, 100));
}

/**
 * Calcula o Score de Prioridade Executiva (0–100) usando a fórmula auditável:
 * - Com Ouvidoria disponível: 0,45 * GapPerformance + 0,30 * ImportanciaIPA + 0,25 * PressaoOuvidoria
 * - Com Ouvidoria null: redistribuição automática 0,60 * GapPerformance + 0,40 * ImportanciaIPA
 * Se GapPerformance ou ImportanciaIPA forem null, retorna scoreFinal: null e faixa 'SEM_DADOS'.
 */
export function calcularScorePrioridade({
  gapPerformance,
  importanciaIpa,
  pressaoOuvidoria,
}: ScorePrioridadeInput): ScorePrioridadeResult {
  const ouvidoriaNull =
    pressaoOuvidoria === null || !Number.isFinite(pressaoOuvidoria);

  const pesosAplicados: PesosPrioridade = ouvidoriaNull
    ? { ...PESOS_SEM_OUVIDORIA }
    : { ...PESOS_COM_OUVIDORIA };

  if (
    gapPerformance === null ||
    !Number.isFinite(gapPerformance) ||
    importanciaIpa === null ||
    !Number.isFinite(importanciaIpa)
  ) {
    return {
      scoreFinal: null,
      pesosAplicados,
      ouvidoriaNull,
      faixaPrioridade: 'SEM_DADOS',
    };
  }

  const gap = clamp(gapPerformance, 0, 100);
  const imp = clamp(importanciaIpa, 0, 100);

  const bruto = ouvidoriaNull
    ? pesosAplicados.performance * gap + pesosAplicados.ipa * imp
    : pesosAplicados.performance * gap +
      pesosAplicados.ipa * imp +
      pesosAplicados.ouvidoria * clamp(pressaoOuvidoria as number, 0, 100);

  const scoreFinal = arredondar1Casa(clamp(bruto, 0, 100));

  let faixaPrioridade: FaixaPrioridade;
  if (scoreFinal >= 75) {
    faixaPrioridade = 'CRITICA';
  } else if (scoreFinal >= 60) {
    faixaPrioridade = 'ALTA';
  } else if (scoreFinal >= 40) {
    faixaPrioridade = 'MEDIA';
  } else {
    faixaPrioridade = 'MONITORAR';
  }

  return {
    scoreFinal,
    pesosAplicados,
    ouvidoriaNull,
    faixaPrioridade,
  };
}

export function formatarSeloPesos(pesos: PesosPrioridade, ouvidoriaNull: boolean): string {
  if (ouvidoriaNull || pesos.ouvidoria === 0) {
    return '60/40 · Ouvidoria null';
  }
  return '45/30/25';
}

export function formatarScorePrioridade(score: number | null): string {
  if (score === null) return '—';
  return score.toFixed(1).replace('.', ',');
}

/**
 * Vínculo auditado entre itens da Matriz IPA de cada Pasta e as demandas reais
 * do Relatório Anual da Ouvidoria 2025 (ouvidoria2025Data.ts).
 * Itens ausentes deste mapa mantêm explicitamente volumeOuvidoria = null (redistribuição 60/40).
 */
const VINCULO_OUVIDORIA_POR_IPA_ID: Record<string, readonly string[]> = {
  // SAMA
  'sama-residuos-solidos': ['map-coleta-lixo'],
  'sama-licenciamento-ambiental': ['map-alvara-obra'],
  // SES
  'ses-acesso-saude-aps': ['map-consulta-esp', 'map-qualidade-ses'],
  'ses-qualidade-saude': ['map-qualidade-ses'],
  // SED
  'sed-acesso-educacao-creche': ['map-qualidade-sed'],
  'sed-ideb-qualidade': ['map-qualidade-sed'],
  // SEINFRA
  'seinfra-iluminacao-publica': ['map-lampada'],
  'seinfra-asfalto-pavimentacao': ['map-asfalto'],
  'seinfra-drenagem-boca-lobo': ['map-boca-lobo'],
  'seinfra-patrolamento-saibramento': ['map-patrolamento'],
};

/**
 * Vínculo auditado de demandas da Ouvidoria 2025 para pilares CLP 2025 adicionais
 * (Pastas ainda fora dos 5 consultores calibrados).
 */
const VINCULO_OUVIDORIA_POR_PILAR_CLP_ID: Record<string, readonly string[]> = {
  seguranca: ['map-transito', 'map-sinalizacao'],
};

const PILARES_CLP_COBERTOS_POR_CONSULTOR = new Set<string>([
  'acesso-saude',
  'qualidade-saude',
  'acesso-educacao',
  'qualidade-educacao',
  'saneamento',
  'meio-ambiente',
  'capital-humano',
  'telecomunicacoes',
]);

const NOMES_PASTAS_CLP: Record<string, string> = {
  SEFAZ: 'Pasta da Fazenda',
  SEGOV: 'Pasta de Governo',
  SEPROT: 'Pasta de Proteção Civil e Segurança Pública',
  DETRANS: 'Departamento de Trânsito',
  SDE: 'Pasta de Desenvolvimento Econômico e Inovação',
};

function resolverVinculoOuvidoria(demandaIds: readonly string[] | undefined): VinculoOuvidoriaScore {
  if (!demandaIds || demandaIds.length === 0) {
    return {
      volumeOuvidoria: null,
      pressaoOuvidoria: null,
      demandasOrigem: [],
      recortePorBairro: OUVIDORIA_2025_RESUMO.recortePorBairro,
    };
  }

  const demandas = demandaIds
    .map((id) => DEMANDAS_POR_ID.get(id))
    .filter((d): d is DemandaParaIndicador => Boolean(d));

  if (demandas.length === 0) {
    return {
      volumeOuvidoria: null,
      pressaoOuvidoria: null,
      demandasOrigem: [],
      recortePorBairro: OUVIDORIA_2025_RESUMO.recortePorBairro,
    };
  }

  const volumeTotal = demandas.reduce((acc, d) => acc + d.quantidade, 0);
  return {
    volumeOuvidoria: volumeTotal > 0 ? volumeTotal : null,
    pressaoOuvidoria: normalizarLogOuvidoria(
      volumeTotal > 0 ? volumeTotal : null,
      MAX_VOLUME_OUVIDORIA_2025
    ),
    demandasOrigem: demandas.map((d) => `${d.demanda} (${d.quantidade.toLocaleString('pt-BR')})`),
    recortePorBairro: OUVIDORIA_2025_RESUMO.recortePorBairro,
  };
}

export interface PrioridadeIpaItemDetalhe extends ScorePrioridadeResult {
  gapPerformance: number | null;
  importanciaIpa: number | null;
  volumeOuvidoria: number | null;
  pressaoOuvidoria: number | null;
  demandasOuvidoria: string[];
}

/**
 * Calcula o Score de Prioridade (0–100) diretamente para qualquer IpaItem de uma Pasta,
 * preservando null explícito em desempenho/importância/Ouvidoria.
 */
export function calcularPrioridadeParaIpaItem(item: IpaItem): PrioridadeIpaItemDetalhe {
  const gapPerformance =
    item.desempenho !== null && Number.isFinite(item.desempenho)
      ? arredondar1Casa(clamp(100 - item.desempenho, 0, 100))
      : null;

  const importanciaIpa =
    item.importancia !== null && Number.isFinite(item.importancia)
      ? arredondar1Casa(clamp(item.importancia, 0, 100))
      : null;

  const vinculo = resolverVinculoOuvidoria(VINCULO_OUVIDORIA_POR_IPA_ID[item.id]);

  const resultado = calcularScorePrioridade({
    gapPerformance,
    importanciaIpa,
    pressaoOuvidoria: vinculo.pressaoOuvidoria,
  });

  return {
    ...resultado,
    gapPerformance,
    importanciaIpa,
    volumeOuvidoria: vinculo.volumeOuvidoria,
    pressaoOuvidoria: vinculo.pressaoOuvidoria,
    demandasOuvidoria: vinculo.demandasOrigem,
  };
}

function extrairPosicaoOficialCurta(origem: string): string {
  const match = origem.match(/(\d+º)/);
  if (match) return origem;
  return origem;
}

function construirItemDePilarClp(pilar: PilarClp2025): IndicadorPrioridadeRankingItem {
  const pastaPrimaria = pilar.pastaPrincipal.split('/')[0].trim().toUpperCase();
  const gapPerformance = arredondar1Casa(
    clamp(
      ((pilar.colocacao - 1) / Math.max(1, CLP_2025_JOINVILLE.totalMunicipios - 1)) * 100,
      0,
      100
    )
  );
  const importanciaIpa = arredondar1Casa(
    clamp((pilar.pesoPct / MAX_PESO_CLP_2025) * 100, 0, 100)
  );
  const vinculo = resolverVinculoOuvidoria(VINCULO_OUVIDORIA_POR_PILAR_CLP_ID[pilar.id]);
  const resultado = calcularScorePrioridade({
    gapPerformance,
    importanciaIpa,
    pressaoOuvidoria: vinculo.pressaoOuvidoria,
  });

  const deltaLabel = pilar.delta > 0 ? `+${pilar.delta}` : `${pilar.delta}`;

  return {
    id: `clp-pilar-${pilar.id}`,
    indicador: `CLP 2025 · Pilar ${pilar.nome}`,
    pastaSigla: pastaPrimaria,
    pastaTitularRaw: pilar.pastaPrincipal,
    pastaNome: NOMES_PASTAS_CLP[pastaPrimaria] ?? `Pasta ${pastaPrimaria}`,
    origem: `CLP 2025 (${pilar.colocacao}º/${CLP_2025_JOINVILLE.totalMunicipios} · peso ${pilar.pesoPct
      .toFixed(2)
      .replace('.', ',')}%)`,
    posicaoOficial: `${pilar.colocacao}º no CLP 2025 (Δ ${deltaLabel})`,
    quadranteIpa: null,
    gapPerformance,
    importanciaIpa,
    volumeOuvidoria: vinculo.volumeOuvidoria,
    pressaoOuvidoria: vinculo.pressaoOuvidoria,
    demandasOuvidoria: vinculo.demandasOrigem,
    ...resultado,
    fonteCalculo: 'CLP_2025_PILAR',
  };
}

function construirRankingPrioridadeIndicadores(): readonly IndicadorPrioridadeRankingItem[] {
  const itensConsultores: IndicadorPrioridadeRankingItem[] = Object.values(
    CONSULTORES_POR_PASTA
  ).flatMap((consultor) =>
    consultor.matrizIpa.map((item) => {
      const detalhe = calcularPrioridadeParaIpaItem(item);
      return {
        id: item.id,
        indicador: item.indicador,
        pastaSigla: consultor.pastaSigla,
        pastaTitularRaw: consultor.pastaSigla,
        pastaNome: consultor.pastaNome,
        origem: item.origem,
        posicaoOficial: extrairPosicaoOficialCurta(item.origem),
        quadranteIpa: item.quadrante,
        gapPerformance: detalhe.gapPerformance,
        importanciaIpa: detalhe.importanciaIpa,
        volumeOuvidoria: detalhe.volumeOuvidoria,
        pressaoOuvidoria: detalhe.pressaoOuvidoria,
        demandasOuvidoria: detalhe.demandasOuvidoria,
        scoreFinal: detalhe.scoreFinal,
        pesosAplicados: detalhe.pesosAplicados,
        ouvidoriaNull: detalhe.ouvidoriaNull,
        faixaPrioridade: detalhe.faixaPrioridade,
        fonteCalculo: 'CONSULTOR_IPA',
      };
    })
  );

  const itensClpAdicionais: IndicadorPrioridadeRankingItem[] = CLP_2025_JOINVILLE.pilares
    .filter((pilar) => !PILARES_CLP_COBERTOS_POR_CONSULTOR.has(pilar.id))
    .map(construirItemDePilarClp);

  return [...itensConsultores, ...itensClpAdicionais].sort((a, b) => {
    if (a.scoreFinal === null && b.scoreFinal === null) {
      return (b.pressaoOuvidoria ?? -1) - (a.pressaoOuvidoria ?? -1);
    }
    if (a.scoreFinal === null) return 1;
    if (b.scoreFinal === null) return -1;
    if (b.scoreFinal !== a.scoreFinal) return b.scoreFinal - a.scoreFinal;
    return (b.importanciaIpa ?? -1) - (a.importanciaIpa ?? -1);
  });
}

/**
 * Ranking pré-calculado e ordenado de todos os indicadores estratégicos auditados de Joinville
 * (IBGE 4209102), pronto para consumo na Visão da Prefeita e nos painéis das Pastas.
 */
export const RANKING_PRIORIDADE_INDICADORES: readonly IndicadorPrioridadeRankingItem[] =
  construirRankingPrioridadeIndicadores();

export const TOP_5_PRIORIDADES_CIDADE: readonly IndicadorPrioridadeRankingItem[] =
  RANKING_PRIORIDADE_INDICADORES.filter((item) => item.scoreFinal !== null).slice(0, 5);
