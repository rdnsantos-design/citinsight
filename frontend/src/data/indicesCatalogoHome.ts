import planilhasIndicesSnapshot from './planilhasIndicesSnapshot.json';
import {
  CSC_INDICADORES_2026,
  CSC_JOINVILLE_RESUMO,
  CSC_METODOLOGIA,
} from './cscRankingData';
import { MATRIZ_UNIFICADA_RESUMO } from './matrizUnificadaData';
import type {
  ApiIegmResumoResponse,
  ApiIpsIndicador,
  ApiIpsResumoResponse,
} from '../services/api';
import type { AbaIndices } from '../views/IndicesView';

export type IndiceHomeId =
  | 'ips-2026'
  | 'csc-2026'
  | 'iegm-2024'
  | 'idgm-2024'
  | 'clp-2025'
  | 'igma'
  | 'remf';

export type IndiceStatusIntegracao =
  | 'integrado_simulavel'
  | 'integrado_sem_nota_municipal'
  | 'integrado_uf_tribunal'
  | 'snapshot_oficial'
  | 'em_integracao'
  | 'pendente';

export interface IndiceHomeCatalogoItem {
  id: IndiceHomeId;
  nome: string;
  sigla: string;
  edicao: string;
  fonte: string;
  escopo: 'Nacional' | 'Nacional / Global' | 'Estadual (SC · UF_TRIBUNAL)';
  statusIntegracao: IndiceStatusIntegracao;
  statusLabel: string;
  posicaoResumo: string;
  scoreOficial: number | null;
  scoreTextoOficial: string;
  escalaTexto: string;
  destaques: string[];
  avisoMetodologico: string | null;
  abaIndicesDestino?: AbaIndices;
  suportaWhatIf: boolean;
  totalIndicadoresMapeados: number;
}

export interface TermometroPorteDados {
  valorOficial: number;
  mediana: number | null;
  p80: number | null;
  rank: number | null;
  total: number;
  minEscala: number;
  maxEscala: number;
  polaridade: 'maior_melhor' | 'menor_melhor';
}

export interface TermometroBrasilDados {
  valorOficial: number;
  medianaBrasil: number | null;
  posicaoGeral: number | null;
  totalGeral: number;
  minEscala: number;
  maxEscala: number;
  polaridade: 'maior_melhor' | 'menor_melhor';
}

export interface IndicadorIndiceDetalhe {
  id: string;
  codigo: string;
  nome: string;
  grupo: string;
  subgrupo: string | null;
  pastaPrincipal: string;
  pastasCorresponsaveis: string[];
  fonte: string;
  anoReferencia: string;
  unidade: string;
  polaridade: 'maior_melhor' | 'menor_melhor';
  sobreposto: boolean;
  indicesSobrepostos: string[];
  simulavel: boolean;
  motivoNaoSimulavel?: string;
  valorOficial: number | null;
  valorOficialTexto: string;
  referenciaAuxiliar?: string | null;
  sliderMin?: number;
  sliderMax?: number;
  sliderStep?: number;
  termometroPorte?: TermometroPorteDados | null;
  termometroBrasil?: TermometroBrasilDados | null;
}

export interface SimulacaoIpsDimensao {
  codigo: string;
  nome: string;
  sigla: string;
  valorOficial: number;
  valorSimulado: number;
  delta: number;
}

export interface SimulacaoIpsResultado {
  scoreOficial: number;
  scoreSimulado: number;
  deltaScore: number;
  qtdAlterados: number;
  dimensoes: SimulacaoIpsDimensao[];
}

export interface TermometroAvaliacao {
  faixaTexto: string;
  tom: 'emerald' | 'amber' | 'rose' | 'slate';
  posOficialPct: number;
  posSimuladoPct: number | null;
  posMedianaPct: number | null;
  posP80Pct: number | null;
}

interface PlanilhasSnapshotShape {
  ips: {
    resumos_por_ano: Record<string, ApiIpsResumoResponse>;
    indicadores_pares_por_ano: Record<string, Record<string, Record<string, number | null>>>;
  };
  iegm: ApiIegmResumoResponse;
}

const SNAPSHOT = planilhasIndicesSnapshot as unknown as PlanilhasSnapshotShape;
const IPS_2026 = SNAPSHOT.ips.resumos_por_ano['2026'];
const IPS_PARES_2026 = SNAPSHOT.ips.indicadores_pares_por_ano['2026'] ?? {};
const IEGM = SNAPSHOT.iegm;
const IEGM_SC_2024 = IEGM.sc_evolucao.find((e) => e.exercicio === 2024);

const IPS_SCORE_OFICIAL_2026 = IPS_2026?.municipio_foco.ips_score ?? 69.93;
const IPS_RANK_BR = IPS_2026?.municipio_foco.rankings.brasil.posicao ?? 35;
const IPS_TOTAL_BR = IPS_2026?.municipio_foco.rankings.brasil.total ?? 5570;
const IPS_RANK_SC = IPS_2026?.municipio_foco.rankings.uf.posicao ?? 2;
const IPS_RANK_PORTE = IPS_2026?.municipio_foco.rankings.porte_500k_1m.posicao ?? 2;
const IPS_TOTAL_PORTE = IPS_2026?.municipio_foco.rankings.porte_500k_1m.total ?? 33;
const IPS_EVOLUCAO_2026 = IPS_2026?.evolucao_edicoes.find((e) => e.ano === 2026);
const IPS_INDICADORES_ATIVOS = (IPS_2026?.indicadores ?? []).filter((ind) => ind.ativo_2026);

const TEMA_POR_IPS_CODIGO = new Map<string, (typeof MATRIZ_UNIFICADA_RESUMO.temas)[number]>();
const TEMA_POR_CSC_ID = new Map<string, (typeof MATRIZ_UNIFICADA_RESUMO.temas)[number]>();
const TEMA_POR_IEGM_CODIGO = new Map<string, (typeof MATRIZ_UNIFICADA_RESUMO.temas)[number]>();

for (const tema of MATRIZ_UNIFICADA_RESUMO.temas) {
  for (const ind of tema.ips) {
    TEMA_POR_IPS_CODIGO.set(ind.codigo, tema);
  }
  for (const ind of tema.csc) {
    TEMA_POR_CSC_ID.set(ind.id, tema);
  }
  for (const dim of tema.iegm) {
    if (!TEMA_POR_IEGM_CODIGO.has(dim.codigo)) {
      TEMA_POR_IEGM_CODIGO.set(dim.codigo, tema);
    }
  }
}

export function formatarNumeroPtBr(valor: number | null | undefined, casas = 2): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export function formatarValorIndicador(valor: number | null, unidade: string): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  const casas = Math.abs(valor) >= 100 ? 1 : Math.abs(valor) < 1 && valor !== 0 ? 2 : 2;
  const num = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(valor) && Math.abs(valor) >= 10 ? 0 : 1,
    maximumFractionDigits: casas,
  });
  if (!unidade || unidade === 'índice' || unidade === 'nota') return num;
  if (unidade === '%') return `${num}%`;
  if (unidade.startsWith('R$')) return `R$ ${num}`;
  return `${num} ${unidade}`;
}

export const INDICES_HOME_CATALOGO: IndiceHomeCatalogoItem[] = [
  {
    id: 'ips-2026',
    nome: 'IPS Brasil 2026',
    sigla: 'IPS',
    edicao: '2026',
    fonte: 'Imazon / IPS Brasil (2024–2026)',
    escopo: 'Nacional / Global',
    statusIntegracao: 'integrado_simulavel',
    statusLabel: 'Integrado · Simulação What-If ativa',
    posicaoResumo: `#${IPS_RANK_BR} BR · #${IPS_RANK_SC} SC · #${IPS_RANK_PORTE} Porte 500k–1M`,
    scoreOficial: IPS_SCORE_OFICIAL_2026,
    scoreTextoOficial: `${formatarNumeroPtBr(IPS_SCORE_OFICIAL_2026, 2)} pts`,
    escalaTexto: 'Escala 0 a 100',
    destaques: [
      `${IPS_INDICADORES_ATIVOS.length} indicadores oficiais ativos em 2026`,
      IPS_EVOLUCAO_2026?.delta_anterior !== null && IPS_EVOLUCAO_2026?.delta_anterior !== undefined
        ? `${IPS_EVOLUCAO_2026.delta_anterior >= 0 ? '+' : ''}${formatarNumeroPtBr(
            IPS_EVOLUCAO_2026.delta_anterior,
            2
          )} pts vs. 2025`
        : 'Série 2024–2026 auditada',
      `#${IPS_RANK_PORTE} de ${IPS_TOTAL_PORTE} cidades (500k–1M hab.)`,
    ],
    avisoMetodologico: null,
    abaIndicesDestino: 'ips',
    suportaWhatIf: true,
    totalIndicadoresMapeados: IPS_INDICADORES_ATIVOS.length,
  },
  {
    id: 'csc-2026',
    nome: 'Ranking CSC 2026',
    sigla: 'CSC',
    edicao: '2026',
    fonte: 'Necta / SPIn / Scipopulis (PDFs 2024 & 2026)',
    escopo: 'Nacional',
    statusIntegracao: 'integrado_sem_nota_municipal',
    statusLabel: 'Integrado · Nota municipal restrita',
    posicaoResumo: `#${CSC_JOINVILLE_RESUMO.posicao2026} BR · ${CSC_JOINVILLE_RESUMO.posicaoSc2026}º SC · +${CSC_JOINVILLE_RESUMO.deltaPosicao2024_2026} pos. vs 2024`,
    scoreOficial: null,
    scoreTextoOficial: 'Restrita / PDF sem nota',
    escalaTexto: `Escala 0 a 100 · ${CSC_METODOLOGIA.edicao2026.totalIndicadores} indicadores / ${CSC_METODOLOGIA.edicao2026.totalEixos} eixos`,
    destaques: [
      `#${CSC_JOINVILLE_RESUMO.posicao2024} em 2024 (${formatarNumeroPtBr(
        CSC_JOINVILLE_RESUMO.nota2024,
        3
      )} pts na escala antiga)`,
      `${CSC_JOINVILLE_RESUMO.totalScTop100_2026} municípios de SC no Top 100 nacional`,
      '75 fichas técnicas ISO/ABNT mapeadas por Pasta',
    ],
    avisoMetodologico:
      'O relatório oficial do Ranking CSC 2026 divulga apenas a classificação Top 100 (Joinville #28 BR) e as 75 fichas metodológicas, sem publicar as notas individuais por município ou indicador no PDF. Nenhuma nota foi estimada ou inventada.',
    abaIndicesDestino: 'csc',
    suportaWhatIf: false,
    totalIndicadoresMapeados: CSC_INDICADORES_2026.length,
  },
  {
    id: 'iegm-2024',
    nome: 'IEGM / TCE-SC 2024',
    sigla: 'IEGM',
    edicao: '2024',
    fonte: 'TCE-SC / IRB (CSV Brasil 2021–2024)',
    escopo: 'Estadual (SC · UF_TRIBUNAL)',
    statusIntegracao: 'integrado_uf_tribunal',
    statusLabel: 'Integrado · Escopo UF_TRIBUNAL',
    posicaoResumo: `#${IEGM_SC_2024?.posicao_nacional ?? 4} nacional (de ${
      IEGM_SC_2024?.total_tribunais ?? 19
    } tribunais) · Faixa ${IEGM_SC_2024?.iegm_faixa ?? 'C'}`,
    scoreOficial: IEGM_SC_2024?.iegm_nota ?? 0.47,
    scoreTextoOficial: `${formatarNumeroPtBr(IEGM_SC_2024?.iegm_nota ?? 0.47, 2)} · Faixa ${
      IEGM_SC_2024?.iegm_faixa ?? 'C'
    }`,
    escalaTexto: 'Escala 0,00 a 1,00 · 7 dimensões (i-Educ, i-Saúde, i-Fiscal, i-GovTI...)',
    destaques: [
      `Aviso UF_TRIBUNAL: média estadual TCE-SC (${IEGM_SC_2024?.qtd_municipios ?? 295} municípios)`,
      'Sem desagregação municipal individual de Joinville nos CSVs oficiais',
      '7 dimensões vinculadas às Pastas de Joinville (inclui i-GovTI · SITEC)',
    ],
    avisoMetodologico: IEGM.aviso_transparencia,
    abaIndicesDestino: 'iegm',
    suportaWhatIf: false,
    totalIndicadoresMapeados: IEGM.sc_dimensoes_2023_2024.length,
  },
  {
    id: 'idgm-2024',
    nome: 'IDGM 2024 (Macroplan)',
    sigla: 'IDGM',
    edicao: '2024',
    fonte: 'Macroplan — Desafios da Gestão Municipal (DGM 2024)',
    escopo: 'Nacional',
    statusIntegracao: 'snapshot_oficial',
    statusLabel: 'Snapshot oficial resumido',
    posicaoResumo: '#22 BR · 2º em Saúde · 1º em IDEB EF II',
    scoreOficial: 0.681,
    scoreTextoOficial: '0,681',
    escalaTexto: 'Escala 0,000 a 1,000 · 100 maiores municípios brasileiros',
    destaques: [
      '2º lugar nacional em Saúde (DGM 2024)',
      '1º lugar nacional no IDEB Anos Finais (EF II)',
      'Microdados completos por indicador pendentes de importação CSV',
    ],
    avisoMetodologico:
      'Exibindo exclusivamente o snapshot oficial auditado do relatório DGM 2024 (Macroplan) para Joinville (#22 BR · nota 0,681 · 2º em Saúde · 1º em IDEB EF II). A base tabular completa dos 15 indicadores do DGM ainda não foi importada; nenhum valor municipal adicional foi inventado.',
    abaIndicesDestino: 'importar',
    suportaWhatIf: false,
    totalIndicadoresMapeados: 4,
  },
  {
    id: 'clp-2025',
    nome: 'CLP 2025 (Competitividade)',
    sigla: 'CLP',
    edicao: '2025',
    fonte: 'Centro de Liderança Pública (Ranking de Competitividade)',
    escopo: 'Nacional',
    statusIntegracao: 'em_integracao',
    statusLabel: 'Base recebida / em integração',
    posicaoResumo: 'Base recebida / em integração',
    scoreOficial: null,
    scoreTextoOficial: 'Base recebida / em integração',
    escalaTexto: '65 indicadores em 13 pilares temáticos',
    destaques: [
      'Arquivo oficial recebido e em etapa de validação/mapeamento de colunas',
      'Nenhuma nota ou posição fictícia exibida antes da auditoria final',
    ],
    avisoMetodologico:
      'A base oficial do Ranking de Competitividade dos Municípios (CLP 2025) foi recebida e encontra-se em integração. Nenhum valor numérico ou posição foi preenchido provisoriamente.',
    abaIndicesDestino: 'importar',
    suportaWhatIf: false,
    totalIndicadoresMapeados: 0,
  },
  {
    id: 'igma',
    nome: 'IGMA (Instituto Aquila)',
    sigla: 'IGMA',
    edicao: 'Ciclo vigente',
    fonte: 'Instituto Aquila / Band Cidades Excelentes',
    escopo: 'Nacional',
    statusIntegracao: 'pendente',
    statusLabel: 'Pendente de carga oficial',
    posicaoResumo: 'Pendente de carga oficial',
    scoreOficial: null,
    scoreTextoOficial: 'Pendente de carga oficial',
    escalaTexto: '6 pilares (Governança, Educação, Saúde, Infraestrutura, Sustentabilidade, Desenvolvimento)',
    destaques: [
      'Aguardando carga da planilha/extrato oficial do portal IGMA',
      'Zero dados sintéticos exibidos em produção',
    ],
    avisoMetodologico:
      'A carga oficial do IGMA (Instituto Aquila / Prêmio Band Cidades Excelentes) está pendente. Assim que a planilha oficial for importada, os indicadores e o simulador serão habilitados automaticamente.',
    abaIndicesDestino: 'importar',
    suportaWhatIf: false,
    totalIndicadoresMapeados: 0,
  },
  {
    id: 'remf',
    nome: 'REM-F (Folha de S.Paulo)',
    sigla: 'REM-F',
    edicao: 'Ciclo vigente',
    fonte: 'Folha de S.Paulo / Datafolha (Ranking de Eficiência)',
    escopo: 'Nacional',
    statusIntegracao: 'pendente',
    statusLabel: 'Pendente de carga oficial',
    posicaoResumo: 'Pendente de carga oficial',
    scoreOficial: null,
    scoreTextoOficial: 'Pendente de carga oficial',
    escalaTexto: 'Eficiência em Saúde, Educação, Saneamento e Receita per capita',
    destaques: [
      'Aguardando importação da planilha oficial divulgada pela Folha',
      'Zero dados sintéticos exibidos em produção',
    ],
    avisoMetodologico:
      'A carga oficial do REM-F (Ranking de Eficiência dos Municípios — Folha de S.Paulo) está pendente. Nenhum dado fictício foi inserido.',
    abaIndicesDestino: 'importar',
    suportaWhatIf: false,
    totalIndicadoresMapeados: 0,
  },
];

export function getIndiceCatalogoById(id: IndiceHomeId): IndiceHomeCatalogoItem {
  return (
    INDICES_HOME_CATALOGO.find((item) => item.id === id) ?? INDICES_HOME_CATALOGO[0]
  );
}

function calcularBoundsIndicadorIps(ind: ApiIpsIndicador): {
  min: number;
  max: number;
  step: number;
} {
  const observados: number[] = [];
  const candidatos = [
    ind.valor_atual,
    ind.mediana_brasil,
    ind.mediana_uf,
    ind.mediana_porte_500k_1m,
    ind.p80_porte_500k_1m,
  ];
  for (const v of candidatos) {
    if (v !== null && v !== undefined && Number.isFinite(v)) {
      observados.push(v);
    }
  }
  for (const cidadeValores of Object.values(IPS_PARES_2026)) {
    const val = cidadeValores[ind.codigo];
    if (val !== null && val !== undefined && Number.isFinite(val)) {
      observados.push(val);
    }
  }

  const rawMin = observados.length > 0 ? Math.min(...observados) : 0;
  const rawMax = observados.length > 0 ? Math.max(...observados) : 100;
  const span = Math.max(rawMax - rawMin, Math.abs(rawMax) * 0.25, 1);

  let min = rawMin - span * 0.15;
  let max = rawMax + span * 0.15;

  if (rawMin >= 0) {
    min = Math.max(0, min);
  }
  if (ind.unidade === '%') {
    min = Math.max(0, min);
    max = Math.min(100, Math.max(max, rawMax));
    if (max <= min) {
      min = 0;
      max = 100;
    }
  }
  if (max <= min) {
    max = min + 1;
  }

  const totalSpan = max - min;
  let step = 0.1;
  if (totalSpan >= 500) step = 5;
  else if (totalSpan >= 100) step = 1;
  else if (totalSpan >= 20) step = 0.5;
  else if (totalSpan >= 2) step = 0.1;
  else step = 0.01;

  const roundTo = (n: number) => Math.round(n / step) * step;
  const roundedMin = Number(roundTo(min).toFixed(2));
  const roundedMax = Number(Math.max(roundedMin + step, roundTo(max)).toFixed(2));

  return { min: roundedMin, max: roundedMax, step };
}

function buildIpsIndicadoresDetalhe(): IndicadorIndiceDetalhe[] {
  return IPS_INDICADORES_ATIVOS.map((ind) => {
    const tema = TEMA_POR_IPS_CODIGO.get(ind.codigo);
    const sobrepostosSet = new Set<string>(ind.sobreposicao_indices ?? []);
    if (tema) {
      if (tema.csc.length > 0) sobrepostosSet.add('CSC 2026');
      if (tema.iegm.length > 0) sobrepostosSet.add('IEGM TCE-SC');
    }
    const indicesSobrepostos = Array.from(sobrepostosSet);
    const valorOficial = ind.valor_atual;
    const { min, max, step } = calcularBoundsIndicadorIps(ind);
    const simulavel = valorOficial !== null && Number.isFinite(valorOficial);

    return {
      id: `ips-${ind.codigo}`,
      codigo: ind.codigo,
      nome: ind.nome,
      grupo: ind.dimensao,
      subgrupo: ind.componente,
      pastaPrincipal: ind.pasta_principal,
      pastasCorresponsaveis: ind.pastas_corresponsaveis ?? [],
      fonte: tema ? `IPS Brasil 2026 · ${tema.fonteNormalizada}` : 'IPS Brasil 2026 (Imazon)',
      anoReferencia: '2026',
      unidade: ind.unidade,
      polaridade: ind.polaridade,
      sobreposto: indicesSobrepostos.length > 0,
      indicesSobrepostos,
      simulavel,
      motivoNaoSimulavel: simulavel ? undefined : 'Sem dado numérico para simulação',
      valorOficial,
      valorOficialTexto: formatarValorIndicador(valorOficial, ind.unidade),
      referenciaAuxiliar:
        ind.delta_2024_atual !== null
          ? `Δ 2024→2026: ${ind.delta_2024_atual >= 0 ? '+' : ''}${formatarNumeroPtBr(
              ind.delta_2024_atual,
              2
            )}`
          : null,
      sliderMin: min,
      sliderMax: max,
      sliderStep: step,
      termometroPorte: simulavel
        ? {
            valorOficial: valorOficial as number,
            mediana: ind.mediana_porte_500k_1m,
            p80: ind.p80_porte_500k_1m,
            rank: ind.rank_porte_500k_1m,
            total: ind.total_porte_500k_1m || IPS_TOTAL_PORTE,
            minEscala: min,
            maxEscala: max,
            polaridade: ind.polaridade,
          }
        : null,
      termometroBrasil: simulavel
        ? {
            valorOficial: valorOficial as number,
            medianaBrasil: ind.mediana_brasil,
            posicaoGeral: IPS_RANK_BR,
            totalGeral: IPS_TOTAL_BR,
            minEscala: min,
            maxEscala: max,
            polaridade: ind.polaridade,
          }
        : null,
    };
  });
}

function buildCscIndicadoresDetalhe(): IndicadorIndiceDetalhe[] {
  return CSC_INDICADORES_2026.map((ind) => {
    const tema = TEMA_POR_CSC_ID.get(ind.id);
    const sobrepostos: string[] = [];
    if (tema) {
      if (tema.ips.length > 0) sobrepostos.push('IPS Brasil 2026');
      if (tema.iegm.length > 0) sobrepostos.push('IEGM TCE-SC');
    }

    return {
      id: `csc-${ind.id}`,
      codigo: ind.codigoIso ? `ISO ${ind.codigoIso}` : `#${ind.numero}`,
      nome: ind.nome,
      grupo: ind.eixo,
      subgrupo: ind.baseNormativa,
      pastaPrincipal: ind.pastaPrincipal,
      pastasCorresponsaveis: ind.pastasCorresponsaveis,
      fonte: ind.fonteOficial,
      anoReferencia: ind.periodo,
      unidade: ind.unidade,
      polaridade: 'maior_melhor',
      sobreposto: sobrepostos.length > 0,
      indicesSobrepostos: sobrepostos,
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — o PDF oficial CSC 2026 não publica valores municipais individuais por indicador.',
      valorOficial: null,
      valorOficialTexto: 'Restrita / PDF sem nota',
      referenciaAuxiliar: ind.valorReferencia
        ? `Referência normativa CSC: ${ind.valorReferencia}`
        : null,
      termometroPorte: null,
      termometroBrasil: null,
    };
  });
}

function buildIegmIndicadoresDetalhe(): IndicadorIndiceDetalhe[] {
  return IEGM.sc_dimensoes_2023_2024.map((dim) => {
    const temasLigados = MATRIZ_UNIFICADA_RESUMO.temas.filter((t) =>
      t.iegm.some((item) => item.codigo === dim.codigo)
    );
    const sobrepostosSet = new Set<string>();
    for (const tema of temasLigados) {
      if (tema.ips.length > 0) sobrepostosSet.add('IPS Brasil 2026');
      if (tema.csc.length > 0) sobrepostosSet.add('CSC 2026');
    }
    const indicesSobrepostos = Array.from(sobrepostosSet);
    const notaTexto =
      dim.nota_2024 !== null
        ? `${formatarNumeroPtBr(dim.nota_2024, 2)} · Faixa ${dim.faixa_2024 ?? '—'} (Média SC)`
        : '—';

    return {
      id: `iegm-${dim.codigo}`,
      codigo: dim.codigo,
      nome: `${dim.codigo} — ${dim.nome}`,
      grupo: 'Dimensões IEGM (TCE-SC · UF_TRIBUNAL)',
      subgrupo: 'Agregado estadual SC (295 municípios)',
      pastaPrincipal: dim.pasta_principal,
      pastasCorresponsaveis: dim.pastas_corresponsaveis,
      fonte: 'TCE-SC / IRB (IEGM Brasil 2024)',
      anoReferencia: '2024',
      unidade: 'índice',
      polaridade: 'maior_melhor',
      sobreposto: indicesSobrepostos.length > 0,
      indicesSobrepostos,
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — base oficial em escopo UF_TRIBUNAL (TCE-SC), sem nota individual municipal de Joinville.',
      valorOficial: null,
      valorOficialTexto: notaTexto,
      referenciaAuxiliar:
        dim.nota_2023 !== null
          ? `TCE-SC 2023: ${formatarNumeroPtBr(dim.nota_2023, 2)} (${dim.faixa_2023 ?? '—'})`
          : null,
      termometroPorte: null,
      termometroBrasil: null,
    };
  });
}

function buildIdgmIndicadoresDetalhe(): IndicadorIndiceDetalhe[] {
  return [
    {
      id: 'idgm-geral',
      codigo: 'DGM-GERAL',
      nome: 'Índice Desafios da Gestão Municipal (IDGM Geral)',
      grupo: 'Síntese DGM 2024',
      subgrupo: '100 maiores municípios brasileiros',
      pastaPrincipal: 'SEPUR',
      pastasCorresponsaveis: ['SEFAZ', 'SEGOV', 'SITEC'],
      fonte: 'Macroplan — DGM 2024 (snapshot oficial)',
      anoReferencia: '2024',
      unidade: 'índice',
      polaridade: 'maior_melhor',
      sobreposto: true,
      indicesSobrepostos: ['IPS Brasil 2026', 'CSC 2026'],
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — snapshot oficial resumido do DGM 2024; planilha completa por indicador ainda não importada.',
      valorOficial: 0.681,
      valorOficialTexto: '0,681 · #22 BR',
      referenciaAuxiliar: 'Escala de 0,000 a 1,000 entre os 100 maiores municípios',
      termometroPorte: null,
      termometroBrasil: null,
    },
    {
      id: 'idgm-saude',
      codigo: 'DGM-SAU',
      nome: 'Área Saúde — Desempenho no DGM 2024',
      grupo: 'Áreas Temáticas DGM 2024',
      subgrupo: 'Destaque oficial Joinville',
      pastaPrincipal: 'SES',
      pastasCorresponsaveis: ['HMSJ'],
      fonte: 'Macroplan — DGM 2024 (snapshot oficial)',
      anoReferencia: '2024',
      unidade: 'ranking',
      polaridade: 'maior_melhor',
      sobreposto: true,
      indicesSobrepostos: ['IPS Brasil 2026', 'CSC 2026', 'IEGM TCE-SC'],
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — microdados de cada indicador de Saúde do DGM 2024 aguardando carga CSV.',
      valorOficial: null,
      valorOficialTexto: '2º lugar no Brasil',
      referenciaAuxiliar: 'Melhor área temática de Joinville no DGM 2024',
      termometroPorte: null,
      termometroBrasil: null,
    },
    {
      id: 'idgm-educacao',
      codigo: 'DGM-EDU',
      nome: 'Área Educação — Destaque IDEB Anos Finais (EF II)',
      grupo: 'Áreas Temáticas DGM 2024',
      subgrupo: 'Destaque oficial Joinville',
      pastaPrincipal: 'SED',
      pastasCorresponsaveis: [],
      fonte: 'Macroplan / INEP — DGM 2024 (snapshot oficial)',
      anoReferencia: '2024',
      unidade: 'ranking',
      polaridade: 'maior_melhor',
      sobreposto: true,
      indicesSobrepostos: ['IPS Brasil 2026', 'CSC 2026', 'IEGM TCE-SC'],
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — microdados completos da área de Educação do DGM 2024 aguardando carga CSV.',
      valorOficial: null,
      valorOficialTexto: '1º lugar no Brasil em IDEB EF II',
      referenciaAuxiliar: 'Liderança nacional no IDEB dos Anos Finais da rede pública',
      termometroPorte: null,
      termometroBrasil: null,
    },
    {
      id: 'idgm-demais-areas',
      codigo: 'DGM-SANE-SEG',
      nome: 'Demais áreas do DGM 2024 (Segurança e Saneamento & Sustentabilidade)',
      grupo: 'Áreas Temáticas DGM 2024',
      subgrupo: 'Aguardando carga tabular completa',
      pastaPrincipal: 'CAJ',
      pastasCorresponsaveis: ['SAMA', 'SEPROT'],
      fonte: 'Macroplan — DGM 2024 (snapshot oficial)',
      anoReferencia: '2024',
      unidade: 'índice',
      polaridade: 'maior_melhor',
      sobreposto: true,
      indicesSobrepostos: ['IPS Brasil 2026', 'CSC 2026'],
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — notas desagregadas por indicador pendentes de importação oficial.',
      valorOficial: null,
      valorOficialTexto: 'Microdados pendentes',
      referenciaAuxiliar: 'Nenhuma nota desagregada foi estimada',
      termometroPorte: null,
      termometroBrasil: null,
    },
  ];
}

const CACHE_INDICADORES: Partial<Record<IndiceHomeId, IndicadorIndiceDetalhe[]>> = {};

export function getIndicadoresDoIndice(indiceId: IndiceHomeId): IndicadorIndiceDetalhe[] {
  if (CACHE_INDICADORES[indiceId]) {
    return CACHE_INDICADORES[indiceId]!;
  }
  let lista: IndicadorIndiceDetalhe[] = [];
  switch (indiceId) {
    case 'ips-2026':
      lista = buildIpsIndicadoresDetalhe();
      break;
    case 'csc-2026':
      lista = buildCscIndicadoresDetalhe();
      break;
    case 'iegm-2024':
      lista = buildIegmIndicadoresDetalhe();
      break;
    case 'idgm-2024':
      lista = buildIdgmIndicadoresDetalhe();
      break;
    case 'clp-2025':
    case 'igma':
    case 'remf':
      lista = [];
      break;
  }
  CACHE_INDICADORES[indiceId] = lista;
  return lista;
}

function normalizarValorIps(
  valor: number,
  min: number,
  max: number,
  polaridade: 'maior_melhor' | 'menor_melhor'
): number {
  if (max <= min) return 50;
  const raw =
    polaridade === 'menor_melhor'
      ? ((max - valor) / (max - min)) * 100
      : ((valor - min) / (max - min)) * 100;
  return Math.max(0, Math.min(100, raw));
}

const DIMENSOES_IPS_META: Array<{ codigo: string; nome: string; sigla: string }> = [
  { codigo: 'nhb', nome: 'Necessidades Humanas Básicas', sigla: 'NHB' },
  { codigo: 'fbe', nome: 'Fundamentos para o Bem-estar', sigla: 'FBE' },
  { codigo: 'opo', nome: 'Oportunidades', sigla: 'OPO' },
];

export function calcularSimulacaoIps(
  indicadores: IndicadorIndiceDetalhe[],
  overrides: Record<string, number>
): SimulacaoIpsResultado {
  const dimBaselineMap = new Map<string, number>();
  for (const dim of IPS_2026?.municipio_foco.dimensoes ?? []) {
    if (dim.valor !== null && dim.valor !== undefined) {
      dimBaselineMap.set(dim.nome, dim.valor);
    }
  }

  let qtdAlterados = 0;

  // Agrupa indicadores simuláveis por dimensão -> componente
  const porDimensao = new Map<string, Map<string, number[]>>();
  for (const ind of indicadores) {
    if (!ind.simulavel || ind.valorOficial === null) continue;
    const min = ind.sliderMin ?? 0;
    const max = ind.sliderMax ?? 100;
    const valorSim = overrides[ind.id] ?? ind.valorOficial;
    const mudou = Math.abs(valorSim - ind.valorOficial) > 1e-6;
    if (mudou) qtdAlterados += 1;

    const normOficial = normalizarValorIps(ind.valorOficial, min, max, ind.polaridade);
    const normSim = normalizarValorIps(valorSim, min, max, ind.polaridade);
    const deltaInd = normSim - normOficial;

    const compNome = ind.subgrupo ?? 'Geral';
    if (!porDimensao.has(ind.grupo)) {
      porDimensao.set(ind.grupo, new Map());
    }
    const compMap = porDimensao.get(ind.grupo)!;
    if (!compMap.has(compNome)) {
      compMap.set(compNome, []);
    }
    compMap.get(compNome)!.push(deltaInd);
  }

  const dimensoes: SimulacaoIpsDimensao[] = DIMENSOES_IPS_META.map((meta) => {
    const valorOficial = dimBaselineMap.get(meta.nome) ?? 0;
    const compMap = porDimensao.get(meta.nome);
    let deltaDim = 0;
    if (compMap && compMap.size > 0) {
      let somaMediasComp = 0;
      for (const deltas of compMap.values()) {
        const mediaComp = deltas.reduce((acc, d) => acc + d, 0) / deltas.length;
        somaMediasComp += mediaComp;
      }
      deltaDim = somaMediasComp / compMap.size;
    }
    const valorSimulado = Math.max(0, Math.min(100, valorOficial + deltaDim));
    return {
      codigo: meta.codigo,
      nome: meta.nome,
      sigla: meta.sigla,
      valorOficial,
      valorSimulado,
      delta: valorSimulado - valorOficial,
    };
  });

  const deltaTotal =
    qtdAlterados === 0
      ? 0
      : dimensoes.reduce((acc, d) => acc + d.delta, 0) / Math.max(dimensoes.length, 1);

  const scoreSimulado =
    qtdAlterados === 0
      ? IPS_SCORE_OFICIAL_2026
      : Math.max(0, Math.min(100, IPS_SCORE_OFICIAL_2026 + deltaTotal));

  return {
    scoreOficial: IPS_SCORE_OFICIAL_2026,
    scoreSimulado,
    deltaScore: scoreSimulado - IPS_SCORE_OFICIAL_2026,
    qtdAlterados,
    dimensoes,
  };
}

function posNoTermometro(
  valor: number,
  min: number,
  max: number,
  polaridade: 'maior_melhor' | 'menor_melhor'
): number {
  if (max <= min) return 50;
  const pct =
    polaridade === 'menor_melhor'
      ? ((max - valor) / (max - min)) * 100
      : ((valor - min) / (max - min)) * 100;
  return Math.max(2, Math.min(98, pct));
}

export function avaliarTermometroPorte(
  dados: TermometroPorteDados,
  valorSimulado?: number | null
): TermometroAvaliacao {
  const valorAvaliado =
    valorSimulado !== null && valorSimulado !== undefined
      ? valorSimulado
      : dados.valorOficial;
  const { mediana, p80, minEscala, maxEscala, polaridade } = dados;

  const posOficialPct = posNoTermometro(dados.valorOficial, minEscala, maxEscala, polaridade);
  const posSimuladoPct =
    valorSimulado !== null &&
    valorSimulado !== undefined &&
    Math.abs(valorSimulado - dados.valorOficial) > 1e-6
      ? posNoTermometro(valorSimulado, minEscala, maxEscala, polaridade)
      : null;
  const posMedianaPct =
    mediana !== null ? posNoTermometro(mediana, minEscala, maxEscala, polaridade) : null;
  const posP80Pct =
    p80 !== null ? posNoTermometro(p80, minEscala, maxEscala, polaridade) : null;

  const tol = Math.max((maxEscala - minEscala) * 0.015, 0.01);

  if (mediana === null) {
    return {
      faixaTexto: 'Sem mediana de porte',
      tom: 'slate',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }

  const melhorQueP80 =
    p80 !== null &&
    (polaridade === 'menor_melhor' ? valorAvaliado <= p80 : valorAvaliado >= p80);
  const naMediana = Math.abs(valorAvaliado - mediana) <= tol;
  const melhorQueMediana =
    polaridade === 'menor_melhor' ? valorAvaliado < mediana - tol : valorAvaliado > mediana + tol;

  if (melhorQueP80) {
    return {
      faixaTexto: 'Acima do P80',
      tom: 'emerald',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }
  if (melhorQueMediana) {
    return {
      faixaTexto: 'Acima da mediana',
      tom: 'emerald',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }
  if (naMediana) {
    return {
      faixaTexto: 'Na mediana',
      tom: 'amber',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }
  return {
    faixaTexto: 'Abaixo da mediana',
    tom: 'rose',
    posOficialPct,
    posSimuladoPct,
    posMedianaPct,
    posP80Pct,
  };
}

export function avaliarTermometroBrasil(
  dados: TermometroBrasilDados,
  valorSimulado?: number | null
): TermometroAvaliacao {
  const valorAvaliado =
    valorSimulado !== null && valorSimulado !== undefined
      ? valorSimulado
      : dados.valorOficial;
  const { medianaBrasil, minEscala, maxEscala, polaridade } = dados;

  const posOficialPct = posNoTermometro(dados.valorOficial, minEscala, maxEscala, polaridade);
  const posSimuladoPct =
    valorSimulado !== null &&
    valorSimulado !== undefined &&
    Math.abs(valorSimulado - dados.valorOficial) > 1e-6
      ? posNoTermometro(valorSimulado, minEscala, maxEscala, polaridade)
      : null;
  const posMedianaPct =
    medianaBrasil !== null
      ? posNoTermometro(medianaBrasil, minEscala, maxEscala, polaridade)
      : null;

  const tol = Math.max((maxEscala - minEscala) * 0.015, 0.01);

  if (medianaBrasil === null) {
    return {
      faixaTexto: 'Sem mediana nacional',
      tom: 'slate',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct: null,
    };
  }

  const naMediana = Math.abs(valorAvaliado - medianaBrasil) <= tol;
  const melhorQueMediana =
    polaridade === 'menor_melhor'
      ? valorAvaliado < medianaBrasil - tol
      : valorAvaliado > medianaBrasil + tol;

  if (melhorQueMediana) {
    return {
      faixaTexto: 'Acima da mediana nacional',
      tom: 'emerald',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct: null,
    };
  }
  if (naMediana) {
    return {
      faixaTexto: 'Na mediana nacional',
      tom: 'amber',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct: null,
    };
  }
  return {
    faixaTexto: 'Abaixo da mediana nacional',
    tom: 'rose',
    posOficialPct,
    posSimuladoPct,
    posMedianaPct,
    posP80Pct: null,
  };
}
