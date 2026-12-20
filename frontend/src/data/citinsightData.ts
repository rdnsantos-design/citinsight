export type TorreId = 'torre1' | 'torre2';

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
        descricao: 'Expandir cobertura de coleta e tratamento de esgoto sanitário',
        indicador_codigo: 'COLETA_ESGOTO_PCT',
        torre: 'torre1',
        valor_atual: 50.8,
        meta: 60.0,
        unidade: '%',
        fonte: 'SNIS / Águas de Joinville',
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
        meta: 2.0,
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
        descricao: 'Reduzir tempo médio de abertura de empresas para menos de 12 horas',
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
    const base = kr.meta * 1.8;
    const ratio = ((base - kr.valor_atual) / (base - kr.meta)) * 100;
    return Math.max(8, Math.min(100, Math.round(ratio)));
  }
  if (kr.meta <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((kr.valor_atual / kr.meta) * 100)));
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
