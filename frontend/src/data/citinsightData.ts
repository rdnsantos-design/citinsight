import type { ApiMedicao } from '../services/api';

export type TorreId = 'torre1' | 'torre2';
export type OkrStatus = 'no_prazo' | 'atencao' | 'critico';

export interface MunicipioBenchmark {
  codigo_ibge: string;
  nome: string;
  uf: string;
  is_principal: boolean;
  populacao_estimada: number;
  receita_per_capita: number;
  despesa_per_capita: number;
  investimento_per_capita: number;
  pct_despesa_ti_126: number;
  despesa_ti_per_capita: number;
  banda_larga_fixa_scm_100hab: number;
  banda_larga_movel_smp_100hab: number;
  tempo_abertura_empresas_horas: number;
  coleta_esgoto_pct: number;
  ideb_anos_iniciais: number;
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
    subtitulo: 'Finanças Públicas, Saneamento, Educação e Saúde',
    resumo:
      'Indicadores estruturais de eficiência fiscal (Siconfi), demografia (IBGE) e entregas urbanas essenciais.',
  },
  torre2: {
    nome: 'Torre 2: Tecnologia e Conectividade',
    subtitulo: 'Investimento em TI, Banda Larga e Ambiente de Negócios',
    resumo:
      'Maturidade digital municipal: orçamento da Subfunção 126 (TI), acessos Anatel (SCM/SMP) e agilidade RedeSIM.',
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

export const MUNICIPIOS_REFERENCIA: MunicipioBenchmark[] = [
  {
    codigo_ibge: '4209102',
    nome: 'Joinville',
    uf: 'SC',
    is_principal: true,
    populacao_estimada: 654888,
    receita_per_capita: 7192.4,
    despesa_per_capita: 6785.1,
    investimento_per_capita: 812.6,
    pct_despesa_ti_126: 1.48,
    despesa_ti_per_capita: 100.42,
    banda_larga_fixa_scm_100hab: 37.96,
    banda_larga_movel_smp_100hab: 121.91,
    tempo_abertura_empresas_horas: 14.5,
    coleta_esgoto_pct: 50.8,
    ideb_anos_iniciais: 6.9,
  },
  {
    codigo_ibge: '4205407',
    nome: 'Florianópolis',
    uf: 'SC',
    is_principal: false,
    populacao_estimada: 576361,
    receita_per_capita: 8045.2,
    despesa_per_capita: 7612.8,
    investimento_per_capita: 894.3,
    pct_despesa_ti_126: 2.15,
    despesa_ti_per_capita: 163.68,
    banda_larga_fixa_scm_100hab: 45.32,
    banda_larga_movel_smp_100hab: 135.7,
    tempo_abertura_empresas_horas: 11.2,
    coleta_esgoto_pct: 64.2,
    ideb_anos_iniciais: 6.5,
  },
  {
    codigo_ibge: '4202404',
    nome: 'Blumenau',
    uf: 'SC',
    is_principal: false,
    populacao_estimada: 380597,
    receita_per_capita: 6814.9,
    despesa_per_capita: 6490.5,
    investimento_per_capita: 685.2,
    pct_despesa_ti_126: 1.32,
    despesa_ti_per_capita: 85.67,
    banda_larga_fixa_scm_100hab: 40.15,
    banda_larga_movel_smp_100hab: 125.3,
    tempo_abertura_empresas_horas: 16.8,
    coleta_esgoto_pct: 48.6,
    ideb_anos_iniciais: 6.8,
  },
  {
    codigo_ibge: '4113700',
    nome: 'Londrina',
    uf: 'PR',
    is_principal: false,
    populacao_estimada: 577318,
    receita_per_capita: 6190.3,
    despesa_per_capita: 5940.1,
    investimento_per_capita: 618.4,
    pct_despesa_ti_126: 1.18,
    despesa_ti_per_capita: 70.09,
    banda_larga_fixa_scm_100hab: 37.22,
    banda_larga_movel_smp_100hab: 121.68,
    tempo_abertura_empresas_horas: 19.4,
    coleta_esgoto_pct: 91.4,
    ideb_anos_iniciais: 6.6,
  },
  {
    codigo_ibge: '4305108',
    nome: 'Caxias do Sul',
    uf: 'RS',
    is_principal: false,
    populacao_estimada: 464215,
    receita_per_capita: 6542.7,
    despesa_per_capita: 6280.4,
    investimento_per_capita: 642.0,
    pct_despesa_ti_126: 1.24,
    despesa_ti_per_capita: 77.88,
    banda_larga_fixa_scm_100hab: 38.0,
    banda_larga_movel_smp_100hab: 126.95,
    tempo_abertura_empresas_horas: 17.6,
    coleta_esgoto_pct: 53.5,
    ideb_anos_iniciais: 6.4,
  },
];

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
        valor_atual: 812.6,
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
        valor_atual: 50.8,
        meta: 75.0,
        unidade: '%',
        fonte: 'SNIS / Companhia Águas de Joinville',
        responsavel: 'Companhia Águas de Joinville',
      },
      {
        id: 'kr-3',
        codigo: 'KR-T1.3',
        descricao: 'Manter liderança estadual no IDEB dos Anos Iniciais da rede municipal',
        indicador_codigo: 'IDEB_ANOS_INICIAIS',
        torre: 'torre1',
        valor_atual: 6.9,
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
        valor_atual: 1.48,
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
        valor_atual: 37.96,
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
        valor_atual: 14.5,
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

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Gera medições consolidadas em formato compatível com GET /api/v1/medicoes
 * para exibição transparente quando a API FastAPI está offline (ex.: Netlify).
 */
export function gerarMedicoesCacheLocal(municipios: MunicipioBenchmark[]): ApiMedicao[] {
  const rows: ApiMedicao[] = [];
  const timestamp = '2025-11-15T12:00:00Z';
  let idCounter = 1;

  for (const m of municipios) {
    const entries: Array<{ codigo: string; ano: number; valor: number; fonte: string }> = [
      {
        codigo: 'POPULACAO_ESTIMADA',
        ano: 2024,
        valor: m.populacao_estimada,
        fonte: 'IBGE (Tab. 6579) · Cache Consolidado',
      },
      {
        codigo: 'RECEITA_ORCAMENTARIA_PER_CAPITA',
        ano: 2023,
        valor: m.receita_per_capita,
        fonte: 'Siconfi (DCA I-C) · Cache Consolidado',
      },
      {
        codigo: 'DESPESA_EMPENHADA_PER_CAPITA',
        ano: 2023,
        valor: m.despesa_per_capita,
        fonte: 'Siconfi (DCA I-D) · Cache Consolidado',
      },
      {
        codigo: 'INVESTIMENTO_PER_CAPITA',
        ano: 2023,
        valor: m.investimento_per_capita,
        fonte: 'Siconfi (DCA I-D) · Cache Consolidado',
      },
      {
        codigo: 'PCT_DESPESA_TI_SUBFUNCAO_126',
        ano: 2023,
        valor: m.pct_despesa_ti_126,
        fonte: 'Siconfi (DCA I-E) · Cache Consolidado',
      },
      {
        codigo: 'ANATEL_SCM_POR_100_HAB',
        ano: 2024,
        valor: m.banda_larga_fixa_scm_100hab,
        fonte: 'Anatel (SCM) · Cache Consolidado',
      },
      {
        codigo: 'ANATEL_SMP_POR_100_HAB',
        ano: 2024,
        valor: m.banda_larga_movel_smp_100hab,
        fonte: 'Anatel (SMP) · Cache Consolidado',
      },
      {
        codigo: 'REDESIM_TEMPO_ABERTURA_HORAS',
        ano: 2024,
        valor: m.tempo_abertura_empresas_horas,
        fonte: 'RedeSIM / Mapa de Empresas · Cache Consolidado',
      },
    ];

    for (const item of entries) {
      rows.push({
        id: idCounter++,
        codigo_ibge: m.codigo_ibge,
        indicador_codigo: item.codigo,
        ano_referencia: item.ano,
        valor: item.valor,
        fonte: item.fonte,
        status_workflow: 'consolidado_local',
        atualizado_em: timestamp,
      });
    }
  }
  return rows;
}

/**
 * Mescla medições retornadas pela API FastAPI sobre a base de referência,
 * mantendo todos os indicadores intactos mesmo em cargas parciais do ETL.
 */
export function mesclarMedicoesApi(
  base: MunicipioBenchmark[],
  medicoes: ApiMedicao[]
): MunicipioBenchmark[] {
  if (!medicoes.length) return base;

  const porMunicipio = new Map<string, MunicipioBenchmark>(
    base.map((m) => [m.codigo_ibge, { ...m }])
  );

  // Ordena por ano crescente para que o exercício mais recente prevaleça na projeção atual.
  const ordenadas = [...medicoes].sort((a, b) => a.ano_referencia - b.ano_referencia);

  for (const med of ordenadas) {
    const alvo = porMunicipio.get(med.codigo_ibge);
    if (!alvo || !Number.isFinite(med.valor) || med.valor <= 0) continue;

    switch (med.indicador_codigo) {
      case 'POPULACAO_ESTIMADA':
        alvo.populacao_estimada = Math.round(med.valor);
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
      default:
        break;
    }
  }

  return Array.from(porMunicipio.values());
}
