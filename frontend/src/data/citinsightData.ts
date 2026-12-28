import medicoesOficiais from '../../../backend/data/medicoes_oficiais.json';
import type { ApiMedicao, ApiMunicipio } from '../services/api';

export type TorreId = 'torre1' | 'torre2';
export type OkrStatus = 'no_prazo' | 'atencao' | 'critico';

export const ANO_BASE_IBGE_PADRAO = 2025;
/** Exercício das contas do Siconfi usadas nas telas; o mesmo ano para todas as cidades. */
export const ANO_SICONFI = 2025;
export const FAIXA_POP_MIN_PADRAO = 500_000;
export const FAIXA_POP_MAX_PADRAO = 1_000_000;
export const FONTE_POPULACAO_IBGE = 'IBGE (Tabela 6579 — Estimativa Populacional)';

export interface MunicipioBenchmark {
  codigo_ibge: string;
  nome: string;
  uf: string;
  is_principal: boolean;
  populacao_estimada: number;
  ano_populacao_ibge: number;
  receita_per_capita: number | null;
  despesa_per_capita: number | null;
  investimento_per_capita: number | null;
  pct_despesa_ti_126: number | null;
  despesa_ti_per_capita: number | null;
  banda_larga_fixa_scm_100hab: number | null;
  banda_larga_movel_smp_100hab: number | null;
  tempo_abertura_empresas_horas: number | null;
  coleta_esgoto_pct: number | null;
  ideb_anos_iniciais: number | null;
  ideb_anos_finais: number | null;
  cobertura_atencao_basica_pct: number | null;
  indice_transparencia_tcesc: number | null;
}

export type BenchmarkMetricKey =
  | 'receita_per_capita'
  | 'despesa_per_capita'
  | 'investimento_per_capita'
  | 'coleta_esgoto_pct'
  | 'ideb_anos_iniciais'
  | 'ideb_anos_finais'
  | 'cobertura_atencao_basica_pct'
  | 'indice_transparencia_tcesc'
  | 'pct_despesa_ti_126'
  | 'banda_larga_fixa_scm_100hab'
  | 'banda_larga_movel_smp_100hab'
  | 'tempo_abertura_empresas_horas';

export type BasePublicaId =
  | 'ibge'
  | 'siconfi'
  | 'snis'
  | 'inep_ideb'
  | 'datasus'
  | 'tcesc'
  | 'anatel'
  | 'redesim';

export interface BasePublicaDef {
  id: BasePublicaId;
  nome: string;
  orgao: string;
  torre: TorreId;
  coletor: 'ibge_siconfi' | 'snis_inep' | 'datasus_tcesc' | 'anatel_redesim';
  tabelaPopulacao?: boolean;
  indicadores: string[];
  escopoObservacao: string;
}

export interface IndicadorPublicoMeta {
  key: BenchmarkMetricKey;
  codigoApi: string;
  baseId: BasePublicaId;
  label: string;
  shortLabel: string;
  torre: TorreId;
  fonte: string;
  anoCompetencia: number;
  competenciaLabel: string;
  unidade: string;
  menorEMelhor?: boolean;
  format: (v: number) => string;
}

export interface KeyResult {
  id: string;
  codigo: string;
  descricao: string;
  indicador_codigo: string;
  torre: TorreId;
  valor_atual: number;
  meta: number;
  unidade: string;
  menor_e_melhor?: boolean;
  fonte: string;
  responsavel: string;
}

export interface ObjetivoEstrategico {
  id: string;
  torre: TorreId;
  titulo: string;
  ciclo: string;
  keyResults: KeyResult[];
}

export const TORRE_META: Record<TorreId, { nome: string; subtitulo: string; resumo: string }> = {
  torre1: {
    nome: 'Torre 1: Serviços Urbanos',
    subtitulo: 'Finanças Públicas, Saneamento, Educação, Saúde e Transparência',
    resumo:
      'Indicadores públicos de eficiência fiscal (Siconfi), demografia (IBGE), saneamento (SNIS), educação (Inep), saúde (DataSUS) e transparência (Radar da Transparência).',
  },
  torre2: {
    nome: 'Torre 2: Tecnologia e Conectividade',
    subtitulo: 'Investimento em TI, Banda Larga e Ambiente de Negócios',
    resumo:
      'Maturidade digital em dados abertos: orçamento da Subfunção 126 (Siconfi), acessos Anatel (SCM/SMP) e agilidade RedeSIM.',
  },
};

export const OKR_STATUS_META: Record<
  OkrStatus,
  { label: string; textClass: string; barClass: string }
> = {
  no_prazo: {
    label: 'No prazo',
    textClass: 'text-emerald-700',
    barClass: 'bg-emerald-600',
  },
  atencao: {
    label: 'Atenção',
    textClass: 'text-amber-700',
    barClass: 'bg-amber-500',
  },
  critico: {
    label: 'Crítico',
    textClass: 'text-rose-700',
    barClass: 'bg-rose-600',
  },
};

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const BASES_PUBLICAS_ONDA1: BasePublicaDef[] = [
  {
    id: 'ibge',
    nome: 'IBGE',
    orgao: 'Tabela 6579 — Estimativa Populacional',
    torre: 'torre1',
    coletor: 'ibge_siconfi',
    tabelaPopulacao: true,
    indicadores: ['POPULACAO_ESTIMADA'],
    escopoObservacao: 'Cobertura nacional (base demográfica das faixas populacionais).',
  },
  {
    id: 'siconfi',
    nome: 'Siconfi',
    orgao: 'STN — DCA Anexos I-C, I-D e I-E (Subfunção 126 TI)',
    torre: 'torre1',
    coletor: 'ibge_siconfi',
    indicadores: [
      'RECEITA_ORCAMENTARIA_PER_CAPITA',
      'DESPESA_EMPENHADA_PER_CAPITA',
      'INVESTIMENTO_PER_CAPITA',
      'DESPESA_TI_SUBFUNCAO_126_PER_CAPITA',
      'PCT_DESPESA_TI_SUBFUNCAO_126',
    ],
    escopoObservacao:
      'Receita/despesa com cobertura ampla; Subfunção 126 TI depende de classificação contábil municipal.',
  },
  {
    id: 'snis',
    nome: 'SNIS',
    orgao: 'SINISA / MDR — Saneamento (Esgoto e Água)',
    torre: 'torre1',
    coletor: 'snis_inep',
    indicadores: ['COLETA_ESGOTO_PCT', 'COBERTURA_AGUA_PCT'],
    escopoObservacao: 'Saneamento urbano municipal declarado pelas prestadoras ao SNIS.',
  },
  {
    id: 'inep_ideb',
    nome: 'Inep/IDEB',
    orgao: 'Inep / MEC — IDEB Rede Municipal',
    torre: 'torre1',
    coletor: 'snis_inep',
    indicadores: ['IDEB_ANOS_INICIAIS', 'IDEB_ANOS_FINAIS'],
    escopoObservacao:
      'Anos Iniciais com alta cobertura; Anos Finais pode ter lacuna onde predomina rede estadual.',
  },
  {
    id: 'datasus',
    nome: 'DataSUS',
    orgao: 'Ministério da Saúde — e-Gestor AB / CNES',
    torre: 'torre1',
    coletor: 'datasus_tcesc',
    indicadores: ['COBERTURA_ATENCAO_BASICA_PCT', 'LEITOS_POR_MIL_HAB'],
    escopoObservacao: 'Atenção primária das 35 cidades, via CLP 2026.',
  },
  {
    id: 'tcesc',
    nome: 'Transparência',
    orgao: 'Radar Nacional da Transparência Pública — Atricon',
    torre: 'torre1',
    coletor: 'datasus_tcesc',
    indicadores: ['INDICE_TRANSPARENCIA_TCESC'],
    escopoObservacao: '35 cidades, ciclo 2025, via CLP 2026.',
  },
  {
    id: 'anatel',
    nome: 'Anatel',
    orgao: 'Painéis de Dados Abertos — SCM (Fixa) e SMP (Móvel)',
    torre: 'torre2',
    coletor: 'anatel_redesim',
    indicadores: ['ANATEL_SCM_POR_100_HAB', 'ANATEL_SMP_POR_100_HAB'],
    escopoObservacao: 'Densidade de acessos por 100 habitantes cruzada com população IBGE.',
  },
  {
    id: 'redesim',
    nome: 'RedeSIM',
    orgao: 'MDIC / Mapa de Empresas — Tempo de Abertura',
    torre: 'torre2',
    coletor: 'anatel_redesim',
    indicadores: ['REDESIM_TEMPO_ABERTURA_HORAS'],
    escopoObservacao: 'Tempo médio de registro e viabilidade empresarial em horas.',
  },
];

export const INDICADORES_PUBLICOS: IndicadorPublicoMeta[] = [
  {
    key: 'receita_per_capita',
    codigoApi: 'RECEITA_ORCAMENTARIA_PER_CAPITA',
    baseId: 'siconfi',
    label: 'Receita Orçamentária Líquida per Capita',
    shortLabel: 'Receita/hab',
    torre: 'torre1',
    fonte: 'Siconfi (DCA Anexo I-C, receita líquida) + IBGE',
    anoCompetencia: ANO_SICONFI,
    competenciaLabel: `Exercício ${ANO_SICONFI}`,
    unidade: 'R$/hab',
    format: formatarMoeda,
  },
  {
    key: 'despesa_per_capita',
    codigoApi: 'DESPESA_EMPENHADA_PER_CAPITA',
    baseId: 'siconfi',
    label: 'Despesa Empenhada per Capita',
    shortLabel: 'Despesa/hab',
    torre: 'torre1',
    fonte: 'Siconfi (DCA Anexo I-D) + IBGE',
    anoCompetencia: ANO_SICONFI,
    competenciaLabel: `Exercício ${ANO_SICONFI}`,
    unidade: 'R$/hab',
    format: formatarMoeda,
  },
  {
    key: 'investimento_per_capita',
    codigoApi: 'INVESTIMENTO_PER_CAPITA',
    baseId: 'siconfi',
    label: 'Investimento Empenhado per Capita',
    shortLabel: 'Invest./hab',
    torre: 'torre1',
    fonte: 'Siconfi (DCA Anexo I-D) + IBGE',
    anoCompetencia: ANO_SICONFI,
    competenciaLabel: `Exercício ${ANO_SICONFI}`,
    unidade: 'R$/hab',
    format: formatarMoeda,
  },
  {
    key: 'coleta_esgoto_pct',
    codigoApi: 'COLETA_ESGOTO_PCT',
    baseId: 'snis',
    label: 'Cobertura de Esgoto Sanitário',
    shortLabel: 'Esgoto (%)',
    torre: 'torre1',
    fonte: 'SINISA, via CLP 2026',
    anoCompetencia: 2024,
    competenciaLabel: 'Ano-base 2024',
    unidade: '%',
    format: (v) =>
      `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
  },
  {
    key: 'ideb_anos_iniciais',
    codigoApi: 'IDEB_ANOS_INICIAIS',
    baseId: 'inep_ideb',
    label: 'IDEB — Anos Iniciais (Rede Municipal)',
    shortLabel: 'IDEB Iniciais',
    torre: 'torre1',
    fonte: 'Inep / MEC',
    anoCompetencia: 2025,
    competenciaLabel: 'Edição 2025',
    unidade: 'pontos',
    format: (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  },
  {
    key: 'ideb_anos_finais',
    codigoApi: 'IDEB_ANOS_FINAIS',
    baseId: 'inep_ideb',
    label: 'IDEB — Anos Finais (Rede Municipal)',
    shortLabel: 'IDEB Finais',
    torre: 'torre1',
    fonte: 'Inep / MEC',
    anoCompetencia: 2025,
    competenciaLabel: 'Edição 2025',
    unidade: 'pontos',
    format: (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  },
  {
    key: 'cobertura_atencao_basica_pct',
    codigoApi: 'COBERTURA_ATENCAO_BASICA_PCT',
    baseId: 'datasus',
    label: 'Cobertura da Atenção Básica',
    shortLabel: 'Atenção Básica',
    torre: 'torre1',
    fonte: 'e-Gestor APS, via CLP 2026',
    anoCompetencia: 2025,
    competenciaLabel: 'Competência 2025',
    unidade: '%',
    format: (v) =>
      `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
  },
  {
    key: 'indice_transparencia_tcesc',
    codigoApi: 'INDICE_TRANSPARENCIA_TCESC',
    baseId: 'tcesc',
    label: 'Transparência Municipal (Radar da Transparência)',
    shortLabel: 'Transparência (%)',
    torre: 'torre1',
    fonte: 'Radar da Transparência Pública, via CLP 2026',
    anoCompetencia: 2025,
    competenciaLabel: 'Ciclo 2025',
    unidade: '%',
    format: (v) =>
      `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
  },
  {
    key: 'pct_despesa_ti_126',
    codigoApi: 'PCT_DESPESA_TI_SUBFUNCAO_126',
    baseId: 'siconfi',
    label: 'Despesa em TI (Subfunção 126)',
    shortLabel: 'TI 126 (%)',
    torre: 'torre2',
    fonte: 'Siconfi (DCA Anexo I-E)',
    anoCompetencia: ANO_SICONFI,
    competenciaLabel: `Exercício ${ANO_SICONFI}`,
    unidade: '%',
    format: (v) =>
      `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`,
  },
  {
    key: 'banda_larga_fixa_scm_100hab',
    codigoApi: 'ANATEL_SCM_POR_100_HAB',
    baseId: 'anatel',
    label: 'Banda Larga Fixa (Anatel SCM)',
    shortLabel: 'SCM/100 hab',
    torre: 'torre2',
    fonte: 'Anatel (SCM), via CLP 2026',
    anoCompetencia: 2025,
    competenciaLabel: 'Competência 2025',
    unidade: 'acessos/100 hab',
    format: (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  },
  {
    key: 'banda_larga_movel_smp_100hab',
    codigoApi: 'ANATEL_SMP_POR_100_HAB',
    baseId: 'anatel',
    label: 'Banda Larga Móvel (Anatel SMP)',
    shortLabel: 'SMP/100 hab',
    torre: 'torre2',
    fonte: 'Anatel (SMP), via CLP 2026',
    anoCompetencia: 2025,
    competenciaLabel: 'Competência 2025',
    unidade: 'acessos/100 hab',
    format: (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  },
  {
    key: 'tempo_abertura_empresas_horas',
    codigoApi: 'REDESIM_TEMPO_ABERTURA_HORAS',
    baseId: 'redesim',
    label: 'Tempo de Abertura de Empresas',
    shortLabel: 'RedeSIM (h)',
    torre: 'torre2',
    fonte: 'Redesim, via CLP 2026',
    anoCompetencia: 2025,
    competenciaLabel: 'Competência 2025',
    unidade: 'horas',
    menorEMelhor: true,
    format: (v) =>
      `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} h`,
  },
];

// População e indicadores vêm do mesmo arquivo oficial que o backend usa.
const CIDADES_BASE: [codigoIbge: string, nome: string, uf: string][] = [
  ['4209102', 'Joinville', 'SC'],
  ['4205407', 'Florianópolis', 'SC'],
  ['4113700', 'Londrina', 'PR'],
  ['3549904', 'São José dos Campos', 'SP'],
  ['3552205', 'Sorocaba', 'SP'],
  ['3543402', 'Ribeirão Preto', 'SP'],
  ['3170206', 'Uberlândia', 'MG'],
  ['3136702', 'Juiz de Fora', 'MG'],
  ['5002704', 'Campo Grande', 'MS'],
  ['2800308', 'Aracaju', 'SE'],
  ['2704302', 'Maceió', 'AL'],
  ['3304904', 'São Gonçalo', 'RJ'],
  ['2211001', 'Teresina', 'PI'],
  ['2507507', 'João Pessoa', 'PB'],
  ['3301702', 'Duque de Caxias', 'RJ'],
  ['3303500', 'Nova Iguaçu', 'RJ'],
  ['3548708', 'São Bernardo do Campo', 'SP'],
  ['2408102', 'Natal', 'RN'],
  ['3547809', 'Santo André', 'SP'],
  ['3534401', 'Osasco', 'SP'],
  ['2607901', 'Jaboatão dos Guararapes', 'PE'],
  ['5103403', 'Cuiabá', 'MT'],
  ['2910800', 'Feira de Santana', 'BA'],
  ['3118601', 'Contagem', 'MG'],
  ['3205002', 'Serra', 'ES'],
  ['5201405', 'Aparecida de Goiânia', 'GO'],
  ['3301009', 'Campos dos Goytacazes', 'RJ'],
  ['3300456', 'Belford Roxo', 'RJ'],
  ['3303302', 'Niterói', 'RJ'],
  ['1100205', 'Porto Velho', 'RO'],
  ['3549805', 'São José do Rio Preto', 'SP'],
  ['1500800', 'Ananindeua', 'PA'],
  ['3205200', 'Vila Velha', 'ES'],
  ['4202404', 'Blumenau', 'SC'],
  ['4305108', 'Caxias do Sul', 'RS'],
];

/** Valor oficial do ano; `null` quando a fonte não traz o dado do município. */
function valorOficial(codigoIbge: string, indicador: string, ano: number): number | null {
  const porIndicador = (
    medicoesOficiais.medicoes as Record<string, Record<string, Record<string, number | null>>>
  )[codigoIbge];
  return porIndicador?.[indicador]?.[String(ano)] ?? null;
}

/** Estimativa do IBGE do ano-base. */
function populacaoOficial(codigoIbge: string): number {
  return (medicoesOficiais.populacao as Record<string, Record<string, number>>)[codigoIbge][
    String(ANO_BASE_IBGE_PADRAO)
  ];
}

export const POPULACAO_JOINVILLE = populacaoOficial('4209102');

export const MUNICIPIOS_REFERENCIA: MunicipioBenchmark[] = CIDADES_BASE.map(([codigo, nome, uf]) => ({
  codigo_ibge: codigo,
  nome,
  uf,
  is_principal: codigo === '4209102',
  populacao_estimada: populacaoOficial(codigo),
  ano_populacao_ibge: ANO_BASE_IBGE_PADRAO,
  receita_per_capita: valorOficial(codigo, 'RECEITA_ORCAMENTARIA_PER_CAPITA', ANO_SICONFI),
  despesa_per_capita: valorOficial(codigo, 'DESPESA_EMPENHADA_PER_CAPITA', ANO_SICONFI),
  investimento_per_capita: valorOficial(codigo, 'INVESTIMENTO_PER_CAPITA', ANO_SICONFI),
  pct_despesa_ti_126: valorOficial(codigo, 'PCT_DESPESA_TI_SUBFUNCAO_126', ANO_SICONFI),
  despesa_ti_per_capita: valorOficial(codigo, 'DESPESA_TI_SUBFUNCAO_126_PER_CAPITA', ANO_SICONFI),
  banda_larga_fixa_scm_100hab: valorOficial(codigo, 'ANATEL_SCM_POR_100_HAB', 2025),
  banda_larga_movel_smp_100hab: valorOficial(codigo, 'ANATEL_SMP_POR_100_HAB', 2025),
  tempo_abertura_empresas_horas: valorOficial(codigo, 'REDESIM_TEMPO_ABERTURA_HORAS', 2025),
  coleta_esgoto_pct: valorOficial(codigo, 'COLETA_ESGOTO_PCT', 2024),
  ideb_anos_iniciais: valorOficial(codigo, 'IDEB_ANOS_INICIAIS', 2025),
  ideb_anos_finais: valorOficial(codigo, 'IDEB_ANOS_FINAIS', 2025),
  cobertura_atencao_basica_pct: valorOficial(codigo, 'COBERTURA_ATENCAO_BASICA_PCT', 2025),
  indice_transparencia_tcesc: valorOficial(codigo, 'INDICE_TRANSPARENCIA_TCESC', 2025),
}));

export const OBJETIVOS_ESTRATEGICOS: ObjetivoEstrategico[] = [
  {
    id: 'okr-torre1-fiscal',
    torre: 'torre1',
    titulo: 'Ampliar capacidade de investimento urbano e universalizar serviços essenciais',
    ciclo: 'Ciclo Estratégico 2025–2026',
    keyResults: [
      {
        id: 'kr-1',
        codigo: 'KR-T1.1',
        descricao: 'Elevar investimento municipal per capita para obras de drenagem e mobilidade',
        indicador_codigo: 'INVESTIMENTO_PER_CAPITA',
        torre: 'torre1',
        valor_atual: 701.22,
        meta: 900.0,
        unidade: 'R$/hab',
        fonte: 'Siconfi (DCA Anexo I-D)',
        responsavel: 'SEFAZ / SEINFRA',
      },
      {
        id: 'kr-2',
        codigo: 'KR-T1.2',
        descricao: 'Expandir cobertura de coleta e tratamento de esgoto sanitário urbano',
        indicador_codigo: 'COLETA_ESGOTO_PCT',
        torre: 'torre1',
        valor_atual: 41.45,
        meta: 75.0,
        unidade: '%',
        fonte: 'SINISA, via CLP 2026',
        responsavel: 'Companhia Águas de Joinville',
      },
      {
        id: 'kr-3',
        codigo: 'KR-T1.3',
        descricao: 'Manter liderança estadual no IDEB dos Anos Iniciais da rede municipal',
        indicador_codigo: 'IDEB_ANOS_INICIAIS',
        torre: 'torre1',
        valor_atual: 7.1,
        meta: 7.0,
        unidade: 'pontos',
        fonte: 'INEP / MEC',
        responsavel: 'Secretaria de Educação',
      },
    ],
  },
  {
    id: 'okr-torre2-digital',
    torre: 'torre2',
    titulo: 'Consolidar Joinville como polo de governo digital, conectividade e desburocratização',
    ciclo: 'Ciclo Estratégico 2025–2026',
    keyResults: [
      {
        id: 'kr-4',
        codigo: 'KR-T2.1',
        descricao: 'Aumentar participação da Subfunção 126 (TI) no orçamento empenhado',
        indicador_codigo: 'PCT_DESPESA_TI_SUBFUNCAO_126',
        torre: 'torre2',
        valor_atual: 0.4023,
        meta: 2.2,
        unidade: '% da despesa',
        fonte: 'Siconfi (DCA Anexo I-E)',
        responsavel: 'SAP / Diretoria de TI',
      },
      {
        id: 'kr-5',
        codigo: 'KR-T2.2',
        descricao: 'Ampliar densidade de banda larga fixa (SCM) por 100 habitantes',
        indicador_codigo: 'ANATEL_SCM_POR_100_HAB',
        torre: 'torre2',
        valor_atual: 36.01,
        meta: 44.0,
        unidade: 'acessos/100 hab',
        fonte: 'Anatel (Painel SCM)',
        responsavel: 'SDE / Inovação',
      },
      {
        id: 'kr-6',
        codigo: 'KR-T2.3',
        descricao: 'Reduzir tempo médio de abertura de empresas para até 12 horas',
        indicador_codigo: 'REDESIM_TEMPO_ABERTURA_HORAS',
        torre: 'torre2',
        valor_atual: 23.8,
        meta: 12.0,
        unidade: 'horas',
        menor_e_melhor: true,
        fonte: 'RedeSIM / Mapa de Empresas',
        responsavel: 'SDE / Praça do Empreendedor',
      },
    ],
  },
];

export function calcularProgressoKr(kr: KeyResult): number {
  if (kr.menor_e_melhor) {
    if (kr.valor_atual <= kr.meta) return 100;
    const limiteSuperior = kr.meta * 2.0;
    const ratio = ((limiteSuperior - kr.valor_atual) / (limiteSuperior - kr.meta)) * 100;
    return Math.max(8, Math.min(100, Math.round(ratio)));
  }
  if (kr.meta <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((kr.valor_atual / kr.meta) * 100)));
}

export function classificarStatusKr(kr: KeyResult): OkrStatus {
  const pct = calcularProgressoKr(kr);
  if (pct >= 88) return 'no_prazo';
  if (pct >= 72) return 'atencao';
  return 'critico';
}

/**
 * Medições locais de contingência (API indisponível): ano-base de cada indicador e, onde há
 * arquivo oficial, os demais anos publicados.
 * Anos anteriores nunca são estimados; sem carga oficial, permanecem ausentes.
 */
export function gerarMedicoesCacheLocal(municipios: MunicipioBenchmark[]): ApiMedicao[] {
  const rows: ApiMedicao[] = [];
  const timestamp = '2025-11-15T12:00:00Z';
  let idCounter = 1;

  for (const m of municipios) {
    rows.push({
      id: idCounter++,
      codigo_ibge: m.codigo_ibge,
      indicador_codigo: 'POPULACAO_ESTIMADA',
      ano_referencia: m.ano_populacao_ibge,
      valor: m.populacao_estimada,
      fonte: `${FONTE_POPULACAO_IBGE} · Dados Abertos`,
      status_workflow: 'consolidado_local',
      atualizado_em: timestamp,
    });

    for (const meta of INDICADORES_PUBLICOS) {
      const valAtual = m[meta.key];
      if (valAtual === null || !Number.isFinite(valAtual)) continue;
      rows.push({
        id: idCounter++,
        codigo_ibge: m.codigo_ibge,
        indicador_codigo: meta.codigoApi,
        ano_referencia: meta.anoCompetencia,
        valor: valAtual,
        fonte: `${meta.fonte} · Dados Abertos`,
        status_workflow: meta.codigoApi in medicoesOficiais.fontes ? 'validado' : 'a_confirmar',
        atualizado_em: timestamp,
      });

      const porAno = (
        medicoesOficiais.medicoes as Record<string, Record<string, Record<string, number | null>>>
      )[m.codigo_ibge]?.[meta.codigoApi];
      for (const [ano, valor] of Object.entries(porAno ?? {})) {
        if (valor === null || Number(ano) === meta.anoCompetencia) continue;
        rows.push({
          id: idCounter++,
          codigo_ibge: m.codigo_ibge,
          indicador_codigo: meta.codigoApi,
          ano_referencia: Number(ano),
          valor,
          fonte: `${meta.fonte} · Dados Abertos`,
          status_workflow: 'validado',
          atualizado_em: timestamp,
        });
      }
    }
  }
  return rows;
}

export function mesclarDadosApi(
  base: MunicipioBenchmark[],
  municipiosApi: ApiMunicipio[],
  medicoes: ApiMedicao[]
): MunicipioBenchmark[] {
  const porMunicipio = new Map<string, MunicipioBenchmark>(
    base.map((m) => [m.codigo_ibge, { ...m }])
  );

  // Incorpora qualquer município adicional cadastrado no banco de dados via API.
  for (const mun of municipiosApi) {
    const existente = porMunicipio.get(mun.codigo_ibge);
    if (existente) {
      existente.nome = mun.nome;
      existente.uf = mun.uf;
      existente.is_principal = mun.is_principal;
      if (mun.populacao_ibge && mun.populacao_ibge > 0) {
        existente.populacao_estimada = mun.populacao_ibge;
      }
      if (mun.ano_populacao_ibge) {
        existente.ano_populacao_ibge = mun.ano_populacao_ibge;
      }
    } else {
      porMunicipio.set(mun.codigo_ibge, {
        codigo_ibge: mun.codigo_ibge,
        nome: mun.nome,
        uf: mun.uf,
        is_principal: mun.is_principal,
        populacao_estimada: mun.populacao_ibge ?? 0,
        ano_populacao_ibge: mun.ano_populacao_ibge ?? ANO_BASE_IBGE_PADRAO,
        receita_per_capita: null,
        despesa_per_capita: null,
        investimento_per_capita: null,
        pct_despesa_ti_126: null,
        despesa_ti_per_capita: null,
        banda_larga_fixa_scm_100hab: null,
        banda_larga_movel_smp_100hab: null,
        tempo_abertura_empresas_horas: null,
        coleta_esgoto_pct: null,
        ideb_anos_iniciais: null,
        ideb_anos_finais: null,
        cobertura_atencao_basica_pct: null,
        indice_transparencia_tcesc: null,
      });
    }
  }

  const ordenadas = [...medicoes].sort((a, b) => a.ano_referencia - b.ano_referencia);
  for (const med of ordenadas) {
    const alvo = porMunicipio.get(med.codigo_ibge);
    if (!alvo || !Number.isFinite(med.valor) || med.valor < 0) continue;

    switch (med.indicador_codigo) {
      case 'POPULACAO_ESTIMADA':
        if (med.valor > 0) alvo.populacao_estimada = Math.round(med.valor);
        break;
      case 'RECEITA_ORCAMENTARIA_PER_CAPITA':
        alvo.receita_per_capita = med.valor;
        break;
      case 'DESPESA_EMPENHADA_PER_CAPITA':
        alvo.despesa_per_capita = med.valor;
        break;
      case 'INVESTIMENTO_PER_CAPITA':
        alvo.investimento_per_capita = med.valor;
        break;
      case 'DESPESA_TI_SUBFUNCAO_126_PER_CAPITA':
        alvo.despesa_ti_per_capita = med.valor;
        break;
      case 'PCT_DESPESA_TI_SUBFUNCAO_126':
        alvo.pct_despesa_ti_126 = med.valor;
        break;
      case 'ANATEL_SCM_POR_100_HAB':
        alvo.banda_larga_fixa_scm_100hab = med.valor;
        break;
      case 'ANATEL_SMP_POR_100_HAB':
        alvo.banda_larga_movel_smp_100hab = med.valor;
        break;
      case 'REDESIM_TEMPO_ABERTURA_HORAS':
        alvo.tempo_abertura_empresas_horas = med.valor;
        break;
      case 'COLETA_ESGOTO_PCT':
        alvo.coleta_esgoto_pct = med.valor;
        break;
      case 'IDEB_ANOS_INICIAIS':
        alvo.ideb_anos_iniciais = med.valor;
        break;
      case 'IDEB_ANOS_FINAIS':
        alvo.ideb_anos_finais = med.valor;
        break;
      case 'COBERTURA_ATENCAO_BASICA_PCT':
        alvo.cobertura_atencao_basica_pct = med.valor;
        break;
      case 'INDICE_TRANSPARENCIA_TCESC':
        alvo.indice_transparencia_tcesc = med.valor;
        break;
      default:
        break;
    }
  }

  return Array.from(porMunicipio.values());
}
