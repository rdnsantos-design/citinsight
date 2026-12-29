import planilhasIndicesSnapshot from './planilhasIndicesSnapshot.json';
import {
  CSC_INDICADORES_2026,
  CSC_JOINVILLE_RESUMO,
  CSC_METODOLOGIA,
} from './cscRankingData';
import { MATRIZ_UNIFICADA_RESUMO } from './matrizUnificadaData';
import { CLP_2026_JOINVILLE, PILARES_CLP_2026_ABAIXO_100, formatarDeltaClp } from './clp2026Data';
import {
  COMPARATIVO_CLP_2026,
  COMPARATIVO_CSC_2026,
  posicoesNoIndice,
  textoValorNoIndice,
} from './comparativoIndicadores';
import { CSC_2026_JOINVILLE } from './csc2026Data';
import {
  IDGM_2024_MEDIANA_PORTE,
  IDGM_2024_TOTAL,
  IDGM_2024_TOTAL_PORTE,
  formatarNotaIdgm,
  idgm2024DaCidade,
} from './idgm2024';
import {
  IEGM_CIDADES_DO_PORTE,
  IEGM_JOINVILLE_2023,
  IEGM_JOINVILLE_2024,
  iegm2024DaCidade,
  textoDimensaoJoinville,
  textoNotaIegm,
  type DimensaoIegm,
} from './iegmMunicipal';
import {
  CidadeReferencia,
  JOINVILLE_PADRAO,
  getMicrodadosIps2026Cidade,
  getTribunalIegmUf,
} from './cidadesCatalogo';
import {
  IGMA_2026,
  indicesComMesmaMedida,
  textoPosicaoIgma,
  textoValorIgma,
} from './igma2026';
import type {
  ApiIegmResumoResponse,
  ApiIpsIndicador,
  ApiIpsResumoResponse,
} from '../services/api';
import type { AbaIndices } from '../views/IndicesView';
import {
  aplicarSaneamentoVinculoPasta,
  getCompetenciaIndicador,
  type EscopoCompetencia,
} from './governancaCompetenciaData';

export const SEM_DADO_OFICIAL_INDICE = 'Sem dado oficial neste índice';

export type IndiceHomeId =
  | 'ips-2026'
  | 'csc-2026'
  | 'iegm-2024'
  | 'idgm-2024'
  | 'clp-2026'
  | 'igma'
  | 'remf';

export type IndiceStatusIntegracao =
  | 'integrado_simulavel'
  | 'integrado_sem_nota_municipal'
  | 'snapshot_oficial'
  | 'sem_dado_cidade'
  | 'em_integracao'
  | 'pendente';

/** Lugar da cidade em um grupo. `total` é o número de cidades avaliadas no grupo. */
export interface PosicaoIndice {
  posicao: number;
  total: number;
  /** Quando o índice só avalia um recorte; sem ele, lê-se "N cidades do Brasil". */
  grupo?: string;
}

export interface IndiceHomeCatalogoItem {
  id: IndiceHomeId;
  nome: string;
  sigla: string;
  edicao: string;
  fonte: string;
  escopo: 'Nacional' | 'Nacional / Global' | 'Santa Catarina (TCE-SC)' | 'Nota do município' | 'Média estadual (TCE)';
  statusIntegracao: IndiceStatusIntegracao;
  statusLabel: string;
  posicaoResumo: string;
  /** Lugar da própria cidade entre todas as avaliadas; null quando o índice não publica. */
  posicaoGeral: PosicaoIndice | null;
  /** Lugar entre as cidades de 500 mil a 1 milhão de habitantes; null fora da faixa ou sem dado. */
  posicaoFaixa: PosicaoIndice | null;
  /** Valor do índice em linguagem simples; null quando não há valor. */
  valorTexto: string | null;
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
  escopoCompetencia: EscopoCompetencia;
  orgaoExterno: string | null;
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
  /** Linha extra abaixo da fonte, como o que o CitInsight já tem sobre o assunto. */
  observacao?: string | null;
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

/** Completa o item "sem dado" quando a comparação entre cidades já traz a nota e a posição dela. */
function comPosicaoDoComparativo(
  item: IndiceHomeCatalogoItem,
  dados: typeof COMPARATIVO_CLP_2026,
  totalCidades: number,
  cidade: CidadeReferencia
): IndiceHomeCatalogoItem {
  const achado = posicoesNoIndice(dados, cidade.nome, cidade.uf);
  if (!achado || achado.geral === null || achado.nota === null) return item;
  const nota = formatarNumeroPtBr(achado.nota, 2);
  return {
    ...item,
    statusIntegracao: 'snapshot_oficial',
    statusLabel: 'Posição e nota oficiais',
    posicaoResumo: `${achado.geral}º lugar geral entre ${totalCidades.toLocaleString('pt-BR')} cidades`,
    posicaoGeral: { posicao: achado.geral, total: totalCidades },
    posicaoFaixa: achado.faixa,
    valorTexto: `Nota ${nota}, de 0 a 100`,
    scoreOficial: achado.nota,
    scoreTextoOficial: `Nota ${nota}`,
    destaques: ['Só a posição e a nota geral desta cidade estão nesta página'],
    avisoMetodologico: null,
  };
}

function buildIpsCatalogoItem(cidade: CidadeReferencia): IndiceHomeCatalogoItem {
  if (cidade.ehJoinville) {
    return {
      id: 'ips-2026',
      nome: 'IPS Brasil 2026',
      sigla: 'IPS',
      edicao: '2026',
      fonte: 'Imazon / IPS Brasil (2024–2026)',
      escopo: 'Nacional / Global',
      statusIntegracao: 'integrado_simulavel',
      statusLabel: 'Integrado · Simular metas',
      posicaoResumo: `#${IPS_RANK_BR} BR · #${IPS_RANK_SC} SC · #${IPS_RANK_PORTE} Porte 500k–1M`,
      posicaoGeral: { posicao: IPS_RANK_BR, total: IPS_TOTAL_BR },
      posicaoFaixa: { posicao: IPS_RANK_PORTE, total: IPS_TOTAL_PORTE },
      valorTexto: `Nota ${formatarNumeroPtBr(IPS_SCORE_OFICIAL_2026, 2)}, de 0 a 100`,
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
    };
  }

  const ips = cidade.ips2026;
  if (!ips) {
    return {
      id: 'ips-2026',
      nome: 'IPS Brasil 2026',
      sigla: 'IPS',
      edicao: '2026',
      fonte: 'Imazon / IPS Brasil (2024–2026)',
      escopo: 'Nacional / Global',
      statusIntegracao: 'sem_dado_cidade',
      statusLabel: SEM_DADO_OFICIAL_INDICE,
      posicaoResumo: SEM_DADO_OFICIAL_INDICE,
      posicaoGeral: null,
      posicaoFaixa: null,
      valorTexto: null,
      scoreOficial: null,
      scoreTextoOficial: SEM_DADO_OFICIAL_INDICE,
      escalaTexto: 'Escala 0 a 100',
      destaques: [
        `${cidade.nome}/${cidade.uf} não consta nos recortes carregados (Top 30 BR, Top 30 SC e Porte 500k–1M)`,
        'Nenhum valor ou posição foi estimado',
      ],
      avisoMetodologico: `${cidade.nome}/${cidade.uf} não está presente nos recortes oficiais carregados do IPS Brasil 2026 (Top 30 Brasil, Top 30 Santa Catarina e faixa Porte 500k–1M). Por rigor metodológico, o CitInsight exibe explicitamente "${SEM_DADO_OFICIAL_INDICE}" sem inventar pontuação.`,
      abaIndicesDestino: 'ips',
      suportaWhatIf: false,
      totalIndicadoresMapeados: 0,
    };
  }

  const partesPosicao = [`#${ips.posicaoBrasil} BR`];
  if (ips.posicaoUf !== null) {
    partesPosicao.push(`#${ips.posicaoUf} ${cidade.uf}`);
  }
  if (ips.posicaoPorte500k1m !== null) {
    partesPosicao.push(`#${ips.posicaoPorte500k1m} Porte 500k–1M`);
  }

  const temMicrodados = cidade.temMicrodadosIps2026;
  const totalComponentes = Object.keys(ips.componentes).length;

  return {
    id: 'ips-2026',
    nome: 'IPS Brasil 2026',
    sigla: 'IPS',
    edicao: '2026',
    fonte: 'Imazon / IPS Brasil (2024–2026)',
    escopo: 'Nacional / Global',
    statusIntegracao: temMicrodados ? 'integrado_simulavel' : 'snapshot_oficial',
    statusLabel: temMicrodados
      ? 'Integrado · Simular metas'
      : 'Integrado · Score e 12 componentes oficiais',
    posicaoResumo: partesPosicao.join(' · '),
    posicaoGeral: { posicao: ips.posicaoBrasil, total: ips.totalBrasil },
    posicaoFaixa:
      ips.posicaoPorte500k1m !== null && ips.totalPorte500k1m !== null
        ? { posicao: ips.posicaoPorte500k1m, total: ips.totalPorte500k1m }
        : null,
    valorTexto: `Nota ${formatarNumeroPtBr(ips.ipsScore, 2)}, de 0 a 100`,
    scoreOficial: ips.ipsScore,
    scoreTextoOficial: `${formatarNumeroPtBr(ips.ipsScore, 2)} pts`,
    escalaTexto: 'Escala 0 a 100',
    destaques: [
      `NHB ${formatarNumeroPtBr(ips.nhb, 2)} · FBE ${formatarNumeroPtBr(ips.fbe, 2)} · OPO ${formatarNumeroPtBr(ips.opo, 2)}`,
      temMicrodados
        ? `${IPS_INDICADORES_ATIVOS.length} indicadores oficiais carregados para simular metas`
        : `${totalComponentes} componentes oficiais auditados (microdados por indicador disponíveis para Joinville e 12 pares)`,
      `#${ips.posicaoBrasil} de ${ips.totalBrasil.toLocaleString('pt-BR')} municípios brasileiros`,
    ],
    avisoMetodologico: temMicrodados
      ? null
      : `Exibindo a pontuação oficial, as 3 dimensões e os ${totalComponentes} componentes oficiais de ${cidade.nome}/${cidade.uf} no IPS Brasil 2026. Os 57 microdados individuais para simulação de metas estão carregados para Joinville e os 12 municípios-par de referência.`,
    abaIndicesDestino: 'ips',
    suportaWhatIf: temMicrodados,
    totalIndicadoresMapeados: temMicrodados ? IPS_INDICADORES_ATIVOS.length : totalComponentes,
  };
}

function buildCscCatalogoItem(cidade: CidadeReferencia): IndiceHomeCatalogoItem {
  if (cidade.ehJoinville) {
    const nota2024Fmt = formatarNumeroPtBr(CSC_2026_JOINVILLE.nota2024, 3);
    const resumoIso = CSC_2026_JOINVILLE.alinhamentoIsoAbnt.normas
      .map((n) => `${n.codigo}: ${n.quantidade}`)
      .join(' · ');

    return {
      id: 'csc-2026',
      nome: 'Ranking CSC 2026',
      sigla: 'CSC',
      edicao: '2026',
      fonte: 'Necta / SPIn / Scipopulis (PDFs 2024 & 2026)',
      escopo: 'Nacional',
      statusIntegracao: 'snapshot_oficial',
      statusLabel: `Top 100 oficial · ${CSC_2026_JOINVILLE.posicaoTop100}º lugar`,
      posicaoResumo: `${CSC_2026_JOINVILLE.posicaoTop100}º lugar no Top 100 (Δ +${CSC_2026_JOINVILLE.deltaPosicao} vs 2024: ${CSC_2026_JOINVILLE.posicao2024}º)`,
      posicaoGeral: {
        posicao: CSC_2026_JOINVILLE.posicaoTop100,
        total: CSC_METODOLOGIA.edicao2026.universoMunicipios,
      },
      posicaoFaixa: posicoesNoIndice(COMPARATIVO_CSC_2026, cidade.nome, cidade.uf)?.faixa ?? null,
      valorTexto: `Nota ${formatarNumeroPtBr(CSC_2026_JOINVILLE.nota2026, 2)}, de 0 a 100`,
      scoreOficial: CSC_2026_JOINVILLE.nota2026,
      scoreTextoOficial: `${CSC_2026_JOINVILLE.posicaoTop100}º lugar · nota ${formatarNumeroPtBr(CSC_2026_JOINVILLE.nota2026, 2)}`,
      escalaTexto: `${CSC_2026_JOINVILLE.totalIndicadores} indicadores em ${CSC_2026_JOINVILLE.totalEixos} eixos temáticos · ${CSC_2026_JOINVILLE.alinhamentoIsoAbnt.totalAlinhados} (${formatarNumeroPtBr(CSC_2026_JOINVILLE.alinhamentoIsoAbnt.percentualAlinhados, 1)}%) alinhados ISO/ABNT`,
      destaques: [
        `Evolução de +${CSC_2026_JOINVILLE.deltaPosicao} posições: ${CSC_2026_JOINVILLE.posicao2024}º no CSC 2024 (nota ${nota2024Fmt}) → ${CSC_2026_JOINVILLE.posicaoTop100}º no CSC 2026`,
        `Alinhamento ISO/ABNT (${CSC_2026_JOINVILLE.alinhamentoIsoAbnt.totalAlinhados}/${CSC_2026_JOINVILLE.totalIndicadores} · ${formatarNumeroPtBr(CSC_2026_JOINVILLE.alinhamentoIsoAbnt.percentualAlinhados, 1)}%): ${resumoIso}`,
        `${CSC_JOINVILLE_RESUMO.totalScTop100_2026} municípios de SC no Top 100 nacional · 75 fichas mapeadas por Pasta`,
      ],
      avisoMetodologico: CSC_2026_JOINVILLE.notaMetodologicaTop100,
      abaIndicesDestino: 'csc',
      suportaWhatIf: false,
      totalIndicadoresMapeados: CSC_INDICADORES_2026.length,
    };
  }

  const csc = cidade.csc2026;
  if (!csc) {
    const semDado: IndiceHomeCatalogoItem = {
      id: 'csc-2026',
      nome: 'Ranking CSC 2026',
      sigla: 'CSC',
      edicao: '2026',
      fonte: 'Necta / SPIn / Scipopulis (PDFs 2024 & 2026)',
      escopo: 'Nacional',
      statusIntegracao: 'sem_dado_cidade',
      statusLabel: SEM_DADO_OFICIAL_INDICE,
      posicaoResumo: SEM_DADO_OFICIAL_INDICE,
      posicaoGeral: null,
      posicaoFaixa: null,
      valorTexto: null,
      scoreOficial: null,
      scoreTextoOficial: SEM_DADO_OFICIAL_INDICE,
      escalaTexto: `Escala 0 a 100 · ${CSC_METODOLOGIA.edicao2026.totalIndicadores} indicadores / ${CSC_METODOLOGIA.edicao2026.totalEixos} eixos`,
      destaques: [
        `${cidade.nome}/${cidade.uf} não figura no Top 100 Geral publicado no PDF oficial CSC 2026`,
        'Nenhuma posição ou nota foi estimada',
      ],
      avisoMetodologico: `O relatório oficial do Ranking CSC 2026 publica apenas o Top 100 Geral entre os 5.571 municípios brasileiros. Como ${cidade.nome}/${cidade.uf} não consta nessa tabela oficial, exibe-se "${SEM_DADO_OFICIAL_INDICE}".`,
      abaIndicesDestino: 'csc',
      suportaWhatIf: false,
      totalIndicadoresMapeados: 0,
    };
    return comPosicaoDoComparativo(
      semDado,
      COMPARATIVO_CSC_2026,
      CSC_METODOLOGIA.edicao2026.universoMunicipios,
      cidade
    );
  }

  const deltaTexto =
    csc.deltaPosicao !== null
      ? csc.deltaPosicao > 0
        ? `+${csc.deltaPosicao} pos. vs 2024`
        : csc.deltaPosicao < 0
          ? `${csc.deltaPosicao} pos. vs 2024`
          : 'Estável vs 2024'
      : 'Entrada no Top 100 em 2026';

  const noComparativo = posicoesNoIndice(COMPARATIVO_CSC_2026, cidade.nome, cidade.uf);
  const notaCsc = csc.nota2026 ?? noComparativo?.nota ?? null;
  const temNota2026 = csc.nota2026 !== null;
  const destaques: string[] = [];
  if (csc.posicao2024 !== null && csc.nota2024 !== null) {
    destaques.push(
      `#${csc.posicao2024} em 2024 (${formatarNumeroPtBr(csc.nota2024, 3)} pts na escala antiga)`
    );
  } else {
    destaques.push('Sem registro no Top 100 do PDF oficial CSC 2024');
  }
  destaques.push(
    `${csc.totalUfTop100_2026} ${csc.totalUfTop100_2026 === 1 ? 'município' : 'municípios'} de ${cidade.uf} no Top 100 nacional`
  );
  destaques.push('75 fichas técnicas ISO/ABNT mapeadas no modelo-referência');

  return {
    id: 'csc-2026',
    nome: 'Ranking CSC 2026',
    sigla: 'CSC',
    edicao: '2026',
    fonte: 'Necta / SPIn / Scipopulis (PDFs 2024 & 2026)',
    escopo: 'Nacional',
    statusIntegracao: temNota2026 ? 'snapshot_oficial' : 'integrado_sem_nota_municipal',
    statusLabel: temNota2026
      ? 'Integrado · Nota oficial publicada (#1 BR)'
      : 'Integrado · Nota municipal restrita',
    posicaoResumo: `#${csc.posicao2026} BR · ${csc.posicaoUf2026}º ${cidade.uf} · ${deltaTexto}`,
    posicaoGeral: {
      posicao: csc.posicao2026,
      total: CSC_METODOLOGIA.edicao2026.universoMunicipios,
    },
    posicaoFaixa: noComparativo?.faixa ?? null,
    valorTexto:
      notaCsc !== null ? `Nota ${formatarNumeroPtBr(notaCsc, 2)}, de 0 a 100` : null,
    scoreOficial: csc.nota2026,
    scoreTextoOficial: temNota2026
      ? `${formatarNumeroPtBr(csc.nota2026, 2)} pts`
      : 'Restrita / PDF sem nota',
    escalaTexto: `Escala 0 a 100 · ${CSC_METODOLOGIA.edicao2026.totalIndicadores} indicadores / ${CSC_METODOLOGIA.edicao2026.totalEixos} eixos`,
    destaques,
    avisoMetodologico: temNota2026
      ? `O relatório oficial do Ranking CSC 2026 divulga a nota geral de ${cidade.nome}/${cidade.uf} (${formatarNumeroPtBr(csc.nota2026, 2)} pts, 1º lugar nacional), mas não publica as notas individuais por indicador no PDF.`
      : `O relatório oficial do Ranking CSC 2026 divulga a posição oficial de ${cidade.nome}/${cidade.uf} (#${csc.posicao2026} BR) e as 75 fichas metodológicas, sem publicar a nota numérica individual (apenas a 1ª colocada tem nota publicada no PDF). Nenhuma nota foi estimada ou inventada.`,
    abaIndicesDestino: 'csc',
    suportaWhatIf: false,
    totalIndicadoresMapeados: CSC_INDICADORES_2026.length,
  };
}

function buildIegmCatalogoItem(cidade: CidadeReferencia): IndiceHomeCatalogoItem {
  if (cidade.ehJoinville) {
    const geral = IEGM_JOINVILLE_2024.IEGM;
    const geral2023 = IEGM_JOINVILLE_2023.IEGM;
    return {
      id: 'iegm-2024',
      nome: 'IEGM / TCE-SC 2024',
      sigla: 'IEGM',
      edicao: '2024',
      fonte: 'TCE-SC / IRB (dados abertos por município, 2023 e 2024)',
      escopo: 'Santa Catarina (TCE-SC)',
      statusIntegracao: 'snapshot_oficial',
      statusLabel: 'Nota oficial de Joinville',
      posicaoResumo: `${geral.sc.posicao}º de ${geral.sc.total} em SC · Faixa ${geral.faixa}`,
      posicaoGeral: { ...geral.sc, grupo: `${geral.sc.total} municípios de Santa Catarina` },
      posicaoFaixa: {
        ...geral.porte,
        grupo: `${geral.porte.total} cidades de 500 mil a 1 milhão de habitantes com dado`,
      },
      valorTexto: `Nota ${formatarNumeroPtBr(geral.nota, 3)}, de 0 a 1`,
      scoreOficial: geral.nota,
      scoreTextoOficial: textoNotaIegm(geral),
      escalaTexto: 'Escala 0,00 a 1,00 · 7 dimensões (i-Educ, i-Saúde, i-Fiscal, i-GovTI...)',
      destaques: [
        `Em 2023: ${textoNotaIegm(geral2023)}, ${geral2023.sc.posicao}º de ${geral2023.sc.total} em SC`,
        `Média de SC em 2024: ${formatarNumeroPtBr(IEGM_SC_2024?.iegm_nota, 2)} (faixa ${IEGM_SC_2024?.iegm_faixa ?? '—'})`,
        `Só ${geral.porte.total} das ${IEGM_CIDADES_DO_PORTE} cidades do mesmo porte têm dado de 2024`,
      ],
      avisoMetodologico: `Nota de Joinville publicada nos dados abertos do IEGM, a partir do questionário enviado ao TCE-SC. A posição foi contada pelo CitInsight entre os ${geral.sc.total} municípios de Santa Catarina e entre as ${geral.porte.total} cidades de 500 mil a 1 milhão de habitantes com dado (de ${IEGM_CIDADES_DO_PORTE}). O arquivo oficial de 2025 para Santa Catarina ainda está vazio.`,
      abaIndicesDestino: 'iegm',
      suportaWhatIf: false,
      totalIndicadoresMapeados: IEGM.sc_dimensoes_2023_2024.length,
    };
  }

  const municipal = iegm2024DaCidade(cidade.nome, cidade.uf);
  if (municipal) {
    return {
      id: 'iegm-2024',
      nome: 'IEGM 2024',
      sigla: 'IEGM',
      edicao: '2024',
      fonte: 'IRB / Tribunais de Contas (dados abertos por município, 2024)',
      escopo: 'Nota do município',
      statusIntegracao: 'snapshot_oficial',
      statusLabel: 'Nota oficial da cidade',
      posicaoResumo: textoNotaIegm(municipal),
      posicaoGeral: null,
      posicaoFaixa: municipal.posicaoFaixa,
      valorTexto: `Nota ${formatarNumeroPtBr(municipal.nota, 3)}, de 0 a 1`,
      scoreOficial: municipal.nota,
      scoreTextoOficial: textoNotaIegm(municipal),
      escalaTexto: 'Escala 0,00 a 1,00 · 7 dimensões (i-Educ, i-Saúde, i-Fiscal, i-GovTI...)',
      destaques: [
        municipal.posicaoFaixa
          ? `${municipal.posicaoFaixa.posicao}º entre as ${municipal.posicaoFaixa.total} cidades de 500 mil a 1 milhão de habitantes com dado`
          : 'Fora da faixa de 500 mil a 1 milhão de habitantes',
        'Só a nota geral desta cidade está nesta página',
      ],
      avisoMetodologico: null,
      abaIndicesDestino: 'iegm',
      suportaWhatIf: false,
      totalIndicadoresMapeados: 0,
    };
  }

  const tribunalUf = getTribunalIegmUf(cidade.uf);
  const destaques = [
    `Nota municipal de ${cidade.nome}/${cidade.uf} não carregada`,
    tribunalUf
      ? `Recorte estadual disponível apenas agregado em ${tribunalUf.tribunal} (${tribunalUf.exercicio} · ${tribunalUf.qtdMunicipios} município(s) no tribunal)`
      : `Sem registro nominal de ${cidade.uf} nos CSVs IEGM Brasil carregados`,
  ];

  return {
    id: 'iegm-2024',
    nome: 'IEGM / TCE-SC 2024',
    sigla: 'IEGM',
    edicao: '2024',
    fonte: 'IRB / Tribunais de Contas (CSV Brasil 2022–2025)',
    escopo: 'Média estadual (TCE)',
    statusIntegracao: 'sem_dado_cidade',
    statusLabel: SEM_DADO_OFICIAL_INDICE,
    posicaoResumo: SEM_DADO_OFICIAL_INDICE,
    posicaoGeral: null,
    posicaoFaixa: null,
    valorTexto: null,
    scoreOficial: null,
    scoreTextoOficial: SEM_DADO_OFICIAL_INDICE,
    escalaTexto: 'Escala 0,00 a 1,00 · 7 dimensões (i-Educ, i-Saúde, i-Fiscal, i-GovTI...)',
    destaques,
    avisoMetodologico: `O CitInsight só carregou a nota municipal do IEGM das cidades da comparação que têm dado oficial de 2024, e ${cidade.nome}/${cidade.uf} não está entre elas. Por isso, exibe-se "${SEM_DADO_OFICIAL_INDICE}" sem atribuir médias estaduais como nota do município.`,
    abaIndicesDestino: 'iegm',
    suportaWhatIf: false,
    totalIndicadoresMapeados: 0,
  };
}

function buildIdgmCatalogoItem(cidade: CidadeReferencia): IndiceHomeCatalogoItem {
  if (cidade.ehJoinville) {
    return {
      id: 'idgm-2024',
      nome: 'IDGM 2024 (Macroplan)',
      sigla: 'IDGM',
      edicao: '2024',
      fonte: 'Macroplan — Desafios da Gestão Municipal (DGM 2024)',
      escopo: 'Nacional',
      statusIntegracao: 'snapshot_oficial',
      statusLabel: 'Resumo oficial',
      posicaoResumo: '#22 BR · 2º em Saúde · 1º em IDEB EF II, empatada com Teresina',
      posicaoGeral: { posicao: 22, total: 100, grupo: 'as 100 maiores cidades do Brasil' },
      // Contada no ranking publicado no relatório: as 33 cidades da faixa estão entre as 100.
      posicaoFaixa: { posicao: 9, total: 33 },
      valorTexto: 'Nota 0,681, de 0 a 1',
      scoreOficial: 0.681,
      scoreTextoOficial: '0,681',
      escalaTexto: 'Escala 0,000 a 1,000 · 100 maiores municípios brasileiros',
      destaques: [
        '2º lugar nacional em Saúde (DGM 2024)',
        '1º lugar no IDEB Anos Finais (EF II) entre as 100 maiores cidades, empatada com Teresina (PI)',
        'Nota geral das 100 cidades carregada; notas por indicador ainda não',
      ],
      avisoMetodologico:
        'Exibindo exclusivamente o resumo oficial auditado do relatório DGM 2024 (Macroplan) para Joinville (#22 BR · nota 0,681 · 2º em Saúde · 1º em IDEB EF II, empatada com Teresina). A posição entre as cidades de 500 mil a 1 milhão de habitantes foi contada pelo CitInsight no ranking do relatório. As notas dos 15 indicadores do DGM ainda não foram importadas; nenhum valor municipal adicional foi inventado.',
      abaIndicesDestino: 'importar',
      suportaWhatIf: false,
      totalIndicadoresMapeados: 4,
    };
  }

  const dados = idgm2024DaCidade(cidade.nome, cidade.uf);
  if (dados) {
    const nota = formatarNotaIdgm(dados.nota);
    return {
      id: 'idgm-2024',
      nome: 'IDGM 2024 (Macroplan)',
      sigla: 'IDGM',
      edicao: '2024',
      fonte: 'Macroplan — Desafios da Gestão Municipal (DGM 2024)',
      escopo: 'Nacional',
      statusIntegracao: 'snapshot_oficial',
      statusLabel: 'Resumo oficial',
      posicaoResumo: `#${dados.posicao} BR`,
      posicaoGeral: {
        posicao: dados.posicao,
        total: IDGM_2024_TOTAL,
        grupo: 'as 100 maiores cidades do Brasil',
      },
      posicaoFaixa: dados.posicaoFaixa,
      valorTexto: `Nota ${nota}, de 0 a 1`,
      scoreOficial: dados.nota,
      scoreTextoOficial: nota,
      escalaTexto: 'Escala 0,000 a 1,000 · 100 maiores municípios brasileiros',
      destaques: [
        `${dados.posicao}º lugar entre as 100 maiores cidades`,
        'Só a nota geral está carregada; notas por área e por indicador ainda não',
      ],
      avisoMetodologico: `Nota geral e posição de ${cidade.nome}/${cidade.uf} copiadas do ranking do relatório DGM 2024 (Macroplan). A posição entre as cidades de 500 mil a 1 milhão de habitantes, quando aparece, foi contada pelo CitInsight.`,
      abaIndicesDestino: 'importar',
      suportaWhatIf: false,
      totalIndicadoresMapeados: 1,
    };
  }

  return {
    id: 'idgm-2024',
    nome: 'IDGM 2024 (Macroplan)',
    sigla: 'IDGM',
    edicao: '2024',
    fonte: 'Macroplan — Desafios da Gestão Municipal (DGM 2024)',
    escopo: 'Nacional',
    statusIntegracao: 'sem_dado_cidade',
    statusLabel: SEM_DADO_OFICIAL_INDICE,
    posicaoResumo: SEM_DADO_OFICIAL_INDICE,
    posicaoGeral: null,
    posicaoFaixa: null,
    valorTexto: null,
    scoreOficial: null,
    scoreTextoOficial: SEM_DADO_OFICIAL_INDICE,
    escalaTexto: 'Escala 0,000 a 1,000 · 100 maiores municípios brasileiros',
    destaques: [
      `${cidade.nome}/${cidade.uf} não está entre as 100 maiores cidades avaliadas no DGM 2024`,
    ],
    avisoMetodologico: `O relatório DGM 2024 (Macroplan) avalia só as 100 maiores cidades do Brasil, e ${cidade.nome}/${cidade.uf} não está entre elas.`,
    abaIndicesDestino: 'importar',
    suportaWhatIf: false,
    totalIndicadoresMapeados: 0,
  };
}

function buildClpCatalogoItem(cidade: CidadeReferencia): IndiceHomeCatalogoItem {
  const { geral, dimensoes } = CLP_2026_JOINVILLE;
  const resumoDimensoes = dimensoes
    .map((d) => `${d.nome} ${d.colocacao}º`)
    .join(' · ');

  if (cidade.ehJoinville) {
    return {
      id: 'clp-2026',
      nome: 'CLP 2026 (Competitividade)',
      sigla: 'CLP',
      edicao: '7ª Edição (2026)',
      fonte: 'Centro de Liderança Pública (Ranking de Competitividade dos Municípios)',
      escopo: 'Nacional',
      statusIntegracao: 'snapshot_oficial',
      statusLabel: 'Consolidado · 7ª Edição (2026)',
      posicaoResumo: `${geral.colocacao}º lugar geral · Nota ${formatarNumeroPtBr(geral.nota, 2)} (Δ ${formatarDeltaClp(geral.delta)}) · ${resumoDimensoes}`,
      posicaoGeral: { posicao: geral.colocacao, total: CLP_2026_JOINVILLE.totalMunicipios },
      posicaoFaixa: posicoesNoIndice(COMPARATIVO_CLP_2026, cidade.nome, cidade.uf)?.faixa ?? null,
      valorTexto: `Nota ${formatarNumeroPtBr(geral.nota, 2)}, de 0 a 100`,
      scoreOficial: geral.nota,
      scoreTextoOficial: `${formatarNumeroPtBr(geral.nota, 2)} (Δ ${formatarDeltaClp(geral.delta)})`,
      escalaTexto: `${CLP_2026_JOINVILLE.totalIndicadores} indicadores · ${CLP_2026_JOINVILLE.totalPilares} pilares · ${CLP_2026_JOINVILLE.totalDimensoes} dimensões · ${CLP_2026_JOINVILLE.totalMunicipios} municípios`,
      destaques: [
        `Dimensões: ${dimensoes
          .map((d) => `${d.nome} ${d.colocacao}º (${formatarNumeroPtBr(d.nota, 2)} · Δ ${formatarDeltaClp(d.delta)})`)
          .join(' · ')}`,
        `${PILARES_CLP_2026_ABAIXO_100.length} pilares abaixo da 100ª posição: ${PILARES_CLP_2026_ABAIXO_100.map(
          (p) => `${p.nome} (${p.colocacao}º)`
        ).join(', ')}`,
        `Melhores posições: ${[...CLP_2026_JOINVILLE.pilares]
          .sort((x, y) => x.colocacao - y.colocacao)
          .slice(0, 2)
          .map((p) => `${p.nome} (${p.colocacao}º)`)
          .join(' e ')}`,
      ],
      avisoMetodologico: null,
      suportaWhatIf: false,
      totalIndicadoresMapeados: CLP_2026_JOINVILLE.totalIndicadores,
    };
  }

  const semDado: IndiceHomeCatalogoItem = {
    id: 'clp-2026',
    nome: 'CLP 2026 (Competitividade)',
    sigla: 'CLP',
    edicao: '7ª Edição (2026)',
    fonte: 'Centro de Liderança Pública (Ranking de Competitividade dos Municípios)',
    escopo: 'Nacional',
    statusIntegracao: 'sem_dado_cidade',
    statusLabel: SEM_DADO_OFICIAL_INDICE,
    posicaoResumo: SEM_DADO_OFICIAL_INDICE,
    posicaoGeral: null,
    posicaoFaixa: null,
    valorTexto: null,
    scoreOficial: null,
    scoreTextoOficial: SEM_DADO_OFICIAL_INDICE,
    escalaTexto: `${CLP_2026_JOINVILLE.totalIndicadores} indicadores · ${CLP_2026_JOINVILLE.totalPilares} pilares · ${CLP_2026_JOINVILLE.totalDimensoes} dimensões · ${CLP_2026_JOINVILLE.totalMunicipios} municípios`,
    destaques: [
      `Base consolidada do CLP 2026 carregada para o modelo-referência Joinville/SC (${CLP_2026_JOINVILLE.geral.colocacao}º geral · nota ${formatarNumeroPtBr(CLP_2026_JOINVILLE.geral.nota, 2)})`,
      `Microdados específicos de ${cidade.nome}/${cidade.uf} ainda não carregados neste recorte`,
    ],
    avisoMetodologico: null,
    suportaWhatIf: false,
    totalIndicadoresMapeados: CLP_2026_JOINVILLE.totalIndicadores,
  };

  return comPosicaoDoComparativo(
    semDado,
    COMPARATIVO_CLP_2026,
    CLP_2026_JOINVILLE.totalMunicipios,
    cidade
  );
}

function buildIgmaCatalogoItem(cidade: CidadeReferencia): IndiceHomeCatalogoItem {
  const base = {
    id: 'igma' as const,
    nome: 'IGMA 2026 (Instituto Aquila)',
    sigla: 'IGMA',
    edicao: '2026',
    fonte: 'IGMA, Instituto Aquila (igma.aquila.com.br), consulta em 28/12/2026',
    escopo: 'Nacional' as const,
    escalaTexto: 'Escala 0 a 100, 6 pilares',
    suportaWhatIf: false,
  };
  if (!cidade.ehJoinville) {
    return {
      ...base,
      statusIntegracao: 'sem_dado_cidade',
      statusLabel: SEM_DADO_OFICIAL_INDICE,
      posicaoResumo: SEM_DADO_OFICIAL_INDICE,
      posicaoGeral: null,
      posicaoFaixa: null,
      valorTexto: null,
      scoreOficial: null,
      scoreTextoOficial: SEM_DADO_OFICIAL_INDICE,
      destaques: ['O CitInsight só tem os dados de Joinville no IGMA'],
      avisoMetodologico: `O CitInsight só tem os dados de Joinville no IGMA. A nota de ${cidade.nome}/${cidade.uf} pode ser consultada no site do instituto.`,
      totalIndicadoresMapeados: 0,
    };
  }
  const { geral, indicadores, totalBrasil, totalSc } = IGMA_2026;
  const nota = formatarNumeroPtBr(geral.nota, 2);
  const semDado = indicadores.filter((ind) => ind.valor === null).length;
  return {
    ...base,
    statusIntegracao: 'snapshot_oficial',
    statusLabel: 'Nota do IGMA 2026',
    posicaoResumo: `${geral.posicaoBrasil}º de ${totalBrasil.toLocaleString('pt-BR')} no Brasil · ${geral.posicaoSc}º de ${totalSc} em SC`,
    posicaoGeral: { posicao: geral.posicaoBrasil, total: totalBrasil },
    posicaoFaixa: geral.posicaoFaixa,
    valorTexto: `Nota ${nota}, de 0 a 100`,
    scoreOficial: geral.nota,
    scoreTextoOficial: `Nota ${nota}`,
    destaques: [
      `${indicadores.length} indicadores em ${IGMA_2026.pilares.length} pilares`,
      `${semDado} indicadores sem dado de Joinville na plataforma`,
    ],
    avisoMetodologico:
      'O IGMA junta dados de órgãos públicos e repete o último valor disponível, sem informar o ano. Por isso alguns números são mais antigos que os do CitInsight, como o esgoto. A fonte original aparece em cada indicador. A Pasta e a comparação com o que o CitInsight já tem foram definidas pelo CitInsight. Estes dados não mudam o semáforo, as metas nem a prioridade das Pastas.',
    totalIndicadoresMapeados: indicadores.length,
  };
}

function buildIgmaIndicadoresDetalhe(cidade: CidadeReferencia): IndicadorIndiceDetalhe[] {
  if (!cidade.ehJoinville) return [];
  return IGMA_2026.indicadores.map((ind) => {
    const indicesSobrepostos = indicesComMesmaMedida(ind);
    return {
      id: ind.id,
      codigo: ind.id,
      nome: ind.nome,
      grupo: ind.pilar,
      subgrupo: null,
      pastaPrincipal: ind.pasta,
      pastasCorresponsaveis: [],
      escopoCompetencia: ind.competencia,
      orgaoExterno: ind.orgaoExterno,
      fonte: `${ind.fonteOriginal}, pelo IGMA`,
      anoReferencia: 'o IGMA não informa',
      unidade: ind.unidade,
      polaridade: ind.melhorQuando === 'maior' ? 'maior_melhor' : 'menor_melhor',
      sobreposto: indicesSobrepostos.length > 0,
      indicesSobrepostos,
      simulavel: false,
      motivoNaoSimulavel: ind.melhorQuando === 'maior' ? 'Quanto maior, melhor.' : 'Quanto menor, melhor.',
      valorOficial: ind.valor,
      valorOficialTexto: textoValorIgma(ind),
      referenciaAuxiliar: textoPosicaoIgma(ind),
      observacao: ind.noCitInsight ? `No CitInsight: ${ind.noCitInsight}` : null,
      termometroPorte: null,
      termometroBrasil: null,
    };
  });
}

const INDICES_PENDENTES_CATALOGO: IndiceHomeCatalogoItem[] = [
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
    posicaoGeral: null,
    posicaoFaixa: null,
    valorTexto: null,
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

export function getIndicesCatalogoParaCidade(
  cidade: CidadeReferencia = JOINVILLE_PADRAO
): IndiceHomeCatalogoItem[] {
  return [
    buildIpsCatalogoItem(cidade),
    buildCscCatalogoItem(cidade),
    buildIegmCatalogoItem(cidade),
    buildIdgmCatalogoItem(cidade),
    buildClpCatalogoItem(cidade),
    buildIgmaCatalogoItem(cidade),
    ...INDICES_PENDENTES_CATALOGO,
  ];
}

export const INDICES_HOME_CATALOGO: IndiceHomeCatalogoItem[] =
  getIndicesCatalogoParaCidade(JOINVILLE_PADRAO);

export function getIndiceCatalogoParaCidade(
  id: IndiceHomeId,
  cidade: CidadeReferencia = JOINVILLE_PADRAO
): IndiceHomeCatalogoItem {
  const lista = getIndicesCatalogoParaCidade(cidade);
  return lista.find((item) => item.id === id) ?? lista[0];
}

export function getIndiceCatalogoById(id: IndiceHomeId): IndiceHomeCatalogoItem {
  return getIndiceCatalogoParaCidade(id, JOINVILLE_PADRAO);
}

function calcularBoundsIndicadorIps(
  ind: ApiIpsIndicador,
  valorExtra?: number | null
): {
  min: number;
  max: number;
  step: number;
} {
  const observados: number[] = [];
  const candidatos = [
    ind.valor_atual,
    valorExtra ?? null,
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

const COMPONENTES_IPS_META: ReadonlyArray<{
  codigo: string;
  nome: string;
  dimensao: string;
  pastaPrincipal: string;
}> = [
  {
    codigo: 'nutricao',
    nome: 'Nutrição e Cuidados Médicos Básicos',
    dimensao: 'Necessidades Humanas Básicas',
    pastaPrincipal: 'SES',
  },
  {
    codigo: 'agua_saneamento',
    nome: 'Água e Saneamento',
    dimensao: 'Necessidades Humanas Básicas',
    pastaPrincipal: 'CAJ',
  },
  {
    codigo: 'moradia',
    nome: 'Moradia',
    dimensao: 'Necessidades Humanas Básicas',
    pastaPrincipal: 'SEHAB',
  },
  {
    codigo: 'seguranca_pessoal',
    nome: 'Segurança Pessoal',
    dimensao: 'Necessidades Humanas Básicas',
    pastaPrincipal: 'SEPROT',
  },
  {
    codigo: 'conhecimento_basico',
    nome: 'Acesso ao Conhecimento Básico',
    dimensao: 'Fundamentos do Bem-estar',
    pastaPrincipal: 'SED',
  },
  {
    codigo: 'info_comunicacao',
    nome: 'Acesso à Informação e Comunicação',
    dimensao: 'Fundamentos do Bem-estar',
    pastaPrincipal: 'SITEC',
  },
  {
    codigo: 'saude_bem_estar',
    nome: 'Saúde e Bem-estar',
    dimensao: 'Fundamentos do Bem-estar',
    pastaPrincipal: 'SES',
  },
  {
    codigo: 'meio_ambiente',
    nome: 'Qualidade do Meio Ambiente',
    dimensao: 'Fundamentos do Bem-estar',
    pastaPrincipal: 'SAMA',
  },
  {
    codigo: 'direitos_individuais',
    nome: 'Direitos Individuais',
    dimensao: 'Oportunidades',
    pastaPrincipal: 'SAS',
  },
  {
    codigo: 'liberdades_individuais',
    nome: 'Liberdades Individuais e de Escolha',
    dimensao: 'Oportunidades',
    pastaPrincipal: 'SEGOV',
  },
  {
    codigo: 'inclusao_social',
    nome: 'Inclusão Social',
    dimensao: 'Oportunidades',
    pastaPrincipal: 'SAS',
  },
  {
    codigo: 'educacao_superior',
    nome: 'Acesso à Educação Superior',
    dimensao: 'Oportunidades',
    pastaPrincipal: 'SED',
  },
];

/** O IPS 2026 usa o SINISA 2023 nestes dois; o CLP 2026 já traz o de 2024.
 * Os dois índices diferem também no mesmo ano, então a mudança não é evolução. */
const AGUA_MAIS_NOVA_NO_CLP: Record<string, string> = {
  indice_abastecimento_agua: 'Cobertura do abastecimento de água',
  perdas_agua_distribuicao: 'Perdas na distribuição de água',
};

function buildIpsIndicadoresDetalhe(cidade: CidadeReferencia): IndicadorIndiceDetalhe[] {
  if (!cidade.ips2026) return [];

  // Joinville ou qualquer um dos 12 pares com os 57 microdados oficiais no snapshot
  const microdadosPar = cidade.ehJoinville ? null : getMicrodadosIps2026Cidade(cidade);
  if (cidade.ehJoinville || microdadosPar) {
    return IPS_INDICADORES_ATIVOS.map((ind) => {
      const tema = TEMA_POR_IPS_CODIGO.get(ind.codigo);
      const sobrepostosSet = new Set<string>(ind.sobreposicao_indices ?? []);
      if (tema) {
        if (tema.csc.length > 0) sobrepostosSet.add('CSC 2026');
        if (tema.iegm.length > 0) sobrepostosSet.add('IEGM TCE-SC');
      }
      const indicesSobrepostos = Array.from(sobrepostosSet);
      const valorOficial = cidade.ehJoinville
        ? ind.valor_atual
        : (microdadosPar?.[ind.codigo] ?? null);
      const { min, max, step } = calcularBoundsIndicadorIps(ind, valorOficial);
      const simulavel = valorOficial !== null && Number.isFinite(valorOficial);

      const nomeNoClp = AGUA_MAIS_NOVA_NO_CLP[ind.codigo];
      const valorNoClp = nomeNoClp
        ? textoValorNoIndice(COMPARATIVO_CLP_2026, nomeNoClp, cidade.nome, cidade.uf)
        : null;
      const referencia = cidade.ehJoinville
        ? ind.delta_2024_atual !== null
          ? `Δ 2024→2026: ${ind.delta_2024_atual >= 0 ? '+' : ''}${formatarNumeroPtBr(
              ind.delta_2024_atual,
              2
            )}`
          : null
        : `Ref. Joinville/SC: ${formatarValorIndicador(ind.valor_atual, ind.unidade)}`;

      const indId = `ips-${ind.codigo}`;
      const vinculo = aplicarSaneamentoVinculoPasta(
        indId,
        ind.pasta_principal,
        ind.pastas_corresponsaveis ?? []
      );
      const competencia = getCompetenciaIndicador(indId);

      return {
        id: indId,
        codigo: ind.codigo,
        nome: ind.nome,
        grupo: ind.dimensao,
        subgrupo: ind.componente,
        pastaPrincipal: vinculo.pastaPrincipal,
        pastasCorresponsaveis: vinculo.pastasCorresponsaveis,
        escopoCompetencia: competencia.escopo,
        orgaoExterno: competencia.orgaoExterno,
        fonte: tema ? `IPS Brasil 2026 · ${tema.fonteNormalizada}` : 'IPS Brasil 2026 (Imazon)',
        anoReferencia: nomeNoClp ? '2023' : '2026',
        unidade: ind.unidade,
        polaridade: ind.polaridade,
        sobreposto: indicesSobrepostos.length > 0,
        indicesSobrepostos,
        simulavel,
        motivoNaoSimulavel: simulavel ? undefined : 'Sem dado numérico para simulação',
        valorOficial,
        valorOficialTexto: formatarValorIndicador(valorOficial, ind.unidade),
        referenciaAuxiliar:
          [referencia, valorNoClp && `No CLP 2026, com SINISA de 2024: ${valorNoClp} (o cálculo pode ser outro)`]
            .filter(Boolean)
            .join(' · ') || null,
        sliderMin: min,
        sliderMax: max,
        sliderStep: step,
        termometroPorte: simulavel
          ? {
              valorOficial: valorOficial as number,
              mediana: ind.mediana_porte_500k_1m,
              p80: ind.p80_porte_500k_1m,
              rank: cidade.ehJoinville ? ind.rank_porte_500k_1m : null,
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
              posicaoGeral: cidade.ips2026?.posicaoBrasil ?? null,
              totalGeral: cidade.ips2026?.totalBrasil ?? IPS_TOTAL_BR,
              minEscala: min,
              maxEscala: max,
              polaridade: ind.polaridade,
            }
          : null,
      };
    });
  }

  // Cidade presente no ranking oficial IPS 2026 (com 12 componentes oficiais), mas sem os 57 microdados individuais
  const compValores = cidade.ips2026.componentes;
  return COMPONENTES_IPS_META.map((comp) => {
    const val = compValores[comp.codigo] ?? null;
    const valJoinville =
      IPS_2026?.municipio_foco.componentes.find((c) => c.codigo === comp.codigo)?.valor ?? null;
    return {
      id: `ips-comp-${comp.codigo}`,
      codigo: comp.codigo.toUpperCase(),
      nome: comp.nome,
      grupo: comp.dimensao,
      subgrupo: 'Componente oficial IPS 2026 (0–100)',
      pastaPrincipal: comp.pastaPrincipal,
      pastasCorresponsaveis: [],
      escopoCompetencia: 'MUNICIPAL',
      orgaoExterno: null,
      fonte: 'IPS Brasil 2026 (Imazon)',
      anoReferencia: '2026',
      unidade: 'nota',
      polaridade: 'maior_melhor',
      sobreposto: false,
      indicesSobrepostos: [],
      simulavel: false,
      motivoNaoSimulavel: `Microdados individuais para simulação What-If estão carregados para Joinville e os 12 pares de referência; exibindo o componente oficial de ${cidade.nome}/${cidade.uf}.`,
      valorOficial: val,
      valorOficialTexto: val !== null ? `${formatarNumeroPtBr(val, 2)} pts` : '—',
      referenciaAuxiliar:
        valJoinville !== null
          ? `Joinville/SC: ${formatarNumeroPtBr(valJoinville, 2)} pts`
          : null,
      termometroPorte: null,
      termometroBrasil: null,
    };
  });
}

const SENTIDO_CSC = new Map(COMPARATIVO_CSC_2026.indicadores.map((i) => [i.nome, i.polaridade]));

/** O comparativo não traz quatro dos 75: três sem dado comparável e a população de rua, que mudou de medida. */
function sentidoCsc(id: string, nome: string): 'maior_melhor' | 'menor_melhor' {
  return SENTIDO_CSC.get(nome) ?? (id === 'csc_hab_sem_teto' ? 'menor_melhor' : 'maior_melhor');
}

function buildCscIndicadoresDetalhe(cidade: CidadeReferencia): IndicadorIndiceDetalhe[] {
  if (!cidade.csc2026) return [];

  return CSC_INDICADORES_2026.map((ind) => {
    const tema = TEMA_POR_CSC_ID.get(ind.id);
    const sobrepostos: string[] = [];
    if (tema) {
      if (tema.ips.length > 0) sobrepostos.push('IPS Brasil 2026');
      if (tema.iegm.length > 0) sobrepostos.push('IEGM TCE-SC');
    }

    const indId = `csc-${ind.id}`;
    const vinculo = aplicarSaneamentoVinculoPasta(
      indId,
      ind.pastaPrincipal,
      ind.pastasCorresponsaveis
    );
    const competencia = getCompetenciaIndicador(indId);

    return {
      id: indId,
      codigo: ind.codigoIso ? `ISO ${ind.codigoIso}` : `#${ind.numero}`,
      nome: ind.nome,
      grupo: ind.eixo,
      subgrupo: ind.baseNormativa,
      pastaPrincipal: vinculo.pastaPrincipal,
      pastasCorresponsaveis: vinculo.pastasCorresponsaveis,
      escopoCompetencia: competencia.escopo,
      orgaoExterno: competencia.orgaoExterno,
      fonte: ind.fonteOficial,
      anoReferencia: ind.periodo,
      unidade: ind.unidade,
      polaridade: sentidoCsc(ind.id, ind.nome),
      sobreposto: sobrepostos.length > 0,
      indicesSobrepostos: sobrepostos,
      simulavel: false,
      motivoNaoSimulavel: 'O CSC 2026 não publica a nota de cada indicador; por isso não há simulação.',
      valorOficial: null,
      valorOficialTexto:
        textoValorNoIndice(COMPARATIVO_CSC_2026, ind.nome, cidade.nome, cidade.uf) ?? 'sem dado',
      referenciaAuxiliar: ind.valorReferencia
        ? `Referência normativa CSC: ${ind.valorReferencia}`
        : null,
      termometroPorte: null,
      termometroBrasil: null,
    };
  });
}

function buildIegmIndicadoresDetalhe(cidade: CidadeReferencia): IndicadorIndiceDetalhe[] {
  if (!cidade.ehJoinville) return [];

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
    const codigo = dim.codigo as DimensaoIegm;
    const nota2023 = IEGM_JOINVILLE_2023[codigo];

    return {
      id: `iegm-${dim.codigo}`,
      codigo: dim.codigo,
      nome: `${dim.codigo} — ${dim.nome}`,
      grupo: 'Dimensões do IEGM (TCE-SC)',
      subgrupo: 'Nota de Joinville',
      pastaPrincipal: dim.pasta_principal,
      pastasCorresponsaveis: dim.pastas_corresponsaveis,
      escopoCompetencia: 'MUNICIPAL',
      orgaoExterno: null,
      fonte: 'TCE-SC / IRB (IEGM 2024, dados abertos)',
      anoReferencia: '2024',
      unidade: 'índice',
      polaridade: 'maior_melhor',
      sobreposto: indicesSobrepostos.length > 0,
      indicesSobrepostos,
      simulavel: false,
      motivoNaoSimulavel:
        'Sem simulação: a nota vem das respostas ao questionário do TCE-SC, e o CitInsight não carregou os pesos das perguntas.',
      valorOficial: IEGM_JOINVILLE_2024[codigo].nota,
      valorOficialTexto: textoDimensaoJoinville(codigo),
      referenciaAuxiliar: `Joinville em 2023: ${textoNotaIegm(nota2023)} · Média de SC em 2024: ${formatarNumeroPtBr(dim.nota_2024, 2)}`,
      termometroPorte: null,
      termometroBrasil: null,
    };
  });
}

function buildIdgmIndicadoresDetalhe(cidade: CidadeReferencia): IndicadorIndiceDetalhe[] {
  const dados = idgm2024DaCidade(cidade.nome, cidade.uf);
  if (!dados) return [];

  const { nota, posicao, posicaoFaixa } = dados;
  const areasDeJoinville = cidade.ehJoinville ? IDGM_AREAS_JOINVILLE : [];

  return [
    {
      id: 'idgm-geral',
      codigo: 'DGM-GERAL',
      nome: 'Índice Desafios da Gestão Municipal (IDGM Geral)',
      grupo: 'Síntese DGM 2024',
      subgrupo: '100 maiores municípios brasileiros',
      pastaPrincipal: 'SEPUR',
      pastasCorresponsaveis: ['SEFAZ', 'SEGOV', 'SITEC'],
      escopoCompetencia: 'MUNICIPAL',
      orgaoExterno: null,
      fonte: 'Macroplan — DGM 2024 (snapshot oficial)',
      anoReferencia: '2024',
      unidade: 'índice',
      polaridade: 'maior_melhor',
      sobreposto: true,
      indicesSobrepostos: ['IPS Brasil 2026', 'CSC 2026'],
      simulavel: false,
      motivoNaoSimulavel:
        'Sem dado numérico para simulação — só a nota geral do DGM 2024 está carregada; planilha completa por indicador ainda não importada.',
      valorOficial: nota,
      valorOficialTexto: `${formatarNotaIdgm(nota)} · #${posicao} BR`,
      referenciaAuxiliar: posicaoFaixa
        ? `${posicaoFaixa.posicao}º de ${posicaoFaixa.total} cidades de 500 mil a 1 milhão de habitantes · cidade do meio ${formatarNotaIdgm(IDGM_2024_MEDIANA_PORTE)}`
        : `Cidade do meio das ${IDGM_2024_TOTAL_PORTE} cidades de 500 mil a 1 milhão de habitantes: ${formatarNotaIdgm(IDGM_2024_MEDIANA_PORTE)}`,
      termometroPorte: null,
      termometroBrasil: null,
    },
    ...areasDeJoinville,
  ];
}

/** O relatório público só destaca áreas de algumas cidades; estas são as de Joinville. */
const IDGM_AREAS_JOINVILLE: IndicadorIndiceDetalhe[] = [
  {
    id: 'idgm-saude',
    codigo: 'DGM-SAU',
    nome: 'Área Saúde — Desempenho no DGM 2024',
    grupo: 'Áreas Temáticas DGM 2024',
    subgrupo: 'Destaque oficial Joinville',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    escopoCompetencia: 'MUNICIPAL',
    orgaoExterno: null,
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
    escopoCompetencia: 'MUNICIPAL',
    orgaoExterno: null,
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
    valorOficialTexto: '1º lugar em IDEB EF II, empatada com Teresina (PI)',
    referenciaAuxiliar: 'Entre as 100 maiores cidades, no IDEB dos Anos Finais da rede pública (nota 5,7)',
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
    escopoCompetencia: 'MUNICIPAL',
    orgaoExterno: null,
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
    referenciaAuxiliar:
      'Nenhuma nota foi estimada. Dados oficiais mais novos dos mesmos assuntos estão nesta página',
    termometroPorte: null,
    termometroBrasil: null,
  },
];

const CACHE_INDICADORES = new Map<string, IndicadorIndiceDetalhe[]>();

export function getIndicadoresDoIndiceParaCidade(
  indiceId: IndiceHomeId,
  cidade: CidadeReferencia = JOINVILLE_PADRAO
): IndicadorIndiceDetalhe[] {
  const cacheKey = `${cidade.chave}::${indiceId}`;
  const cached = CACHE_INDICADORES.get(cacheKey);
  if (cached) return cached;

  let lista: IndicadorIndiceDetalhe[] = [];
  switch (indiceId) {
    case 'ips-2026':
      lista = buildIpsIndicadoresDetalhe(cidade);
      break;
    case 'csc-2026':
      lista = buildCscIndicadoresDetalhe(cidade);
      break;
    case 'iegm-2024':
      lista = buildIegmIndicadoresDetalhe(cidade);
      break;
    case 'idgm-2024':
      lista = buildIdgmIndicadoresDetalhe(cidade);
      break;
    case 'igma':
      lista = buildIgmaIndicadoresDetalhe(cidade);
      break;
    case 'clp-2026':
    case 'remf':
      lista = [];
      break;
  }
  CACHE_INDICADORES.set(cacheKey, lista);
  return lista;
}

export function getIndicadoresDoIndice(indiceId: IndiceHomeId): IndicadorIndiceDetalhe[] {
  return getIndicadoresDoIndiceParaCidade(indiceId, JOINVILLE_PADRAO);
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

const DIMENSOES_IPS_META: Array<{ codigo: 'nhb' | 'fbe' | 'opo'; nome: string; sigla: string }> = [
  { codigo: 'nhb', nome: 'Necessidades Humanas Básicas', sigla: 'NHB' },
  { codigo: 'fbe', nome: 'Fundamentos do Bem-estar', sigla: 'FBE' },
  { codigo: 'opo', nome: 'Oportunidades', sigla: 'OPO' },
];

export function calcularSimulacaoIps(
  indicadores: IndicadorIndiceDetalhe[],
  overrides: Record<string, number>,
  cidade: CidadeReferencia = JOINVILLE_PADRAO
): SimulacaoIpsResultado {
  const ipsResumo = cidade.ips2026;
  const scoreBase = ipsResumo?.ipsScore ?? IPS_SCORE_OFICIAL_2026;
  const dimBaselineByCodigo: Record<'nhb' | 'fbe' | 'opo', number> = {
    nhb: ipsResumo?.nhb ?? 81.38,
    fbe: ipsResumo?.fbe ?? 75.93,
    opo: ipsResumo?.opo ?? 52.48,
  };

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
    const valorOficial = dimBaselineByCodigo[meta.codigo];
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
      ? scoreBase
      : Math.max(0, Math.min(100, scoreBase + deltaTotal));

  return {
    scoreOficial: scoreBase,
    scoreSimulado,
    deltaScore: scoreSimulado - scoreBase,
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
      faixaTexto: 'Sem comparação com o mesmo porte',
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
      faixaTexto: 'Entre as 20% melhores',
      tom: 'emerald',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }
  if (melhorQueMediana) {
    return {
      faixaTexto: 'Acima da cidade do meio',
      tom: 'emerald',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }
  if (naMediana) {
    return {
      faixaTexto: 'Na cidade do meio',
      tom: 'amber',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct,
    };
  }
  return {
    faixaTexto: 'Abaixo da cidade do meio',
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
      faixaTexto: 'Sem comparação com o país',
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
      faixaTexto: 'Acima da cidade do meio do país',
      tom: 'emerald',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct: null,
    };
  }
  if (naMediana) {
    return {
      faixaTexto: 'Na cidade do meio do país',
      tom: 'amber',
      posOficialPct,
      posSimuladoPct,
      posMedianaPct,
      posP80Pct: null,
    };
  }
  return {
    faixaTexto: 'Abaixo da cidade do meio do país',
    tom: 'rose',
    posOficialPct,
    posSimuladoPct,
    posMedianaPct,
    posP80Pct: null,
  };
}
