export interface ApiMunicipio {
  codigo_ibge: string;
  nome: string;
  uf: string;
  is_principal: boolean;
  populacao_ibge?: number | null;
  ano_populacao_ibge?: number | null;
  fonte_populacao_ibge?: string | null;
}

export interface ApiMedicao {
  id: number;
  codigo_ibge: string;
  indicador_codigo: string;
  ano_referencia: number;
  valor: number;
  fonte: string;
  status_workflow: string;
  atualizado_em: string;
}

export interface ApiExecucaoEtl {
  job_id: string;
  fontes: string;
  status: string;
  mensagem: string | null;
  iniciado_em: string;
  finalizado_em: string | null;
}

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

export function getConfiguredApiBase(): string {
  return API_BASE || 'http://localhost:8000';
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getConfiguredApiBase();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface ApiHealthStatus {
  online: boolean;
  etlTokenRequerido: boolean;
}

export async function verificarSaudeApi(): Promise<ApiHealthStatus> {
  try {
    const res = await fetchJson<{ status: string; etl_token_requerido?: boolean }>('/');
    return { online: true, etlTokenRequerido: Boolean(res.etl_token_requerido) };
  } catch {
    return { online: false, etlTokenRequerido: false };
  }
}

export async function listarMunicipiosApi(anoBase = 2024): Promise<ApiMunicipio[]> {
  return fetchJson<ApiMunicipio[]>(`/api/v1/municipios?ano_base=${anoBase}`);
}

export async function listarMedicoesApi(codigoIbge?: string): Promise<ApiMedicao[]> {
  const query = codigoIbge ? `?codigo_ibge=${encodeURIComponent(codigoIbge)}` : '';
  return fetchJson<ApiMedicao[]>(`/api/v1/medicoes${query}`);
}

export type EtlFonte = 'ibge_siconfi' | 'snis_inep' | 'datasus_tcesc' | 'anatel_redesim';
export type EtlEscopoIbge = 'benchmark_5' | 'faixa_500k_1m';

export async function dispararEtlApi(
  fontes: EtlFonte[],
  options?: { token?: string; escopoIbgeSiconfi?: EtlEscopoIbge }
): Promise<ApiExecucaoEtl> {
  const headers: Record<string, string> = {};
  if (options?.token?.trim()) {
    headers['X-ETL-Token'] = options.token.trim();
  }
  return fetchJson<ApiExecucaoEtl>('/api/v1/etl/executar', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      fontes,
      escopo_ibge_siconfi: options?.escopoIbgeSiconfi ?? 'benchmark_5',
    }),
  });
}

export interface ApiConfiancaAmostral {
  nivel: 'boa' | 'parcial' | 'baixa';
  rotulo: string;
  seguro_fepese: boolean;
  cobertura_pct: number;
  nota_fepese: string;
}

export interface ApiBaseAuditoria {
  id: string;
  nome: string;
  orgao: string;
  torre: 'torre1' | 'torre2';
  coletor: string;
  status: 'carregada' | 'em_coleta' | 'vazia';
  registros_banco: number;
  municipios_com_dado: number;
  total_municipios_banco: number;
  cobertura_pct: number;
  anos_competencia: number[];
  ultima_atualizacao: string | null;
  confianca_amostral: ApiConfiancaAmostral;
  escopo_observacao: string;
}

export interface ApiAuditoriaOnda1 {
  origem_auditoria: 'banco_ao_vivo' | 'cache_local';
  gerado_em: string;
  ano_base_ibge: number;
  total_municipios_banco: number;
  resumo_bases: {
    total: number;
    carregadas: number;
    em_coleta: number;
    vazias: number;
  };
  bases: ApiBaseAuditoria[];
}

export async function obterAuditoriaOnda1Api(anoBase = 2024): Promise<ApiAuditoriaOnda1> {
  return fetchJson<ApiAuditoriaOnda1>(`/api/v1/auditoria/onda1?ano_base=${anoBase}`);
}

export async function consultarStatusEtlApi(jobId: string): Promise<ApiExecucaoEtl> {
  return fetchJson<ApiExecucaoEtl>(`/api/v1/etl/status/${encodeURIComponent(jobId)}`);
}

// --- Benchmarking por Faixa Populacional (com Gap para o Alvo) ---

export type StatusAlvoGap = 'ACIMA_DO_ALVO' | 'PROXIMO' | 'ABAIXO_DO_ALVO' | 'SEM_DADOS';

export interface ApiBenchmarkIndicador {
  indicador_codigo: string;
  nome: string;
  torre: 'torre1' | 'torre2';
  base_id: string | null;
  unidade: string;
  menor_e_melhor: boolean;
  fonte: string;
  ano_competencia: number;
  valor_base: number | null;
  media: number | null;
  mediana: number | null;
  p80: number | null;
  gap_para_mediana: number | null;
  gap_para_p80: number | null;
  status_alvo: StatusAlvoGap;
  minimo: number | null;
  maximo: number | null;
  posicao: number | null;
  percentil: number | null;
  n_municipios_calculo: number;
  total_municipios_faixa: number;
  cobertura_pct: number;
  confianca_amostral: ApiConfiancaAmostral;
}

export interface ApiBenchmarkFaixaResponse {
  ano_base_ibge: number;
  fonte_populacao: string;
  faixa: {
    pop_min: number;
    pop_max: number;
  };
  municipio_base: {
    codigo_ibge: string;
    nome: string;
    uf: string;
    is_principal?: boolean;
    populacao_ibge: number | null;
    ano_base: number;
  } | null;
  base_dentro_da_faixa: boolean;
  total_municipios_faixa: number;
  indicadores: ApiBenchmarkIndicador[];
}

export async function getBenchmarkFaixaPopulacional(params?: {
  codigoBase?: string;
  popMin?: number;
  popMax?: number;
  anoBase?: number;
}): Promise<ApiBenchmarkFaixaResponse> {
  const query = new URLSearchParams({
    codigo_base: params?.codigoBase ?? '4209102',
    pop_min: String(params?.popMin ?? 500000),
    pop_max: String(params?.popMax ?? 1000000),
    ano_base: String(params?.anoBase ?? 2024),
  });
  return fetchJson<ApiBenchmarkFaixaResponse>(
    `/api/v1/benchmark/faixa-populacional?${query.toString()}`
  );
}

// --- Governança por Secretarias (Joinville 4209102 — Somente Leitura) ---

export type SecretariaTipo = 'DIRETA' | 'INDIRETA';

export interface ApiSecretariaResumo {
  id: number;
  sigla: string;
  nome: string;
  tipo: SecretariaTipo;
  ativa: boolean;
  created_at: string | null;
  total_indicadores_responsavel: number;
  total_indicadores_corresponsavel: number;
  total_indicadores_vinculados: number;
}

export interface ApiIndicadorGovernancaVinculo {
  id: number;
  indicador_codigo: string;
  indicador_nome: string;
  torre: string;
  fonte_padrao: string;
  municipio_ibge: string;
  safra_referencia: string;
  secretaria_responsavel_id: number;
  secretaria_responsavel_sigla: string;
  secretarias_corresponsaveis: string[];
  observacao_metodologica: string | null;
  updated_at: string | null;
  papel: 'responsavel_principal' | 'corresponsavel';
}

export interface ApiSecretariaDetalhe {
  secretaria: {
    id: number;
    sigla: string;
    nome: string;
    tipo: SecretariaTipo;
    ativa: boolean;
    created_at: string | null;
  };
  municipio_ibge: string;
  totais: {
    responsavel_principal: number;
    corresponsavel: number;
    total_vinculados: number;
  };
  indicadores_responsavel: ApiIndicadorGovernancaVinculo[];
  indicadores_corresponsavel: ApiIndicadorGovernancaVinculo[];
  indicadores: ApiIndicadorGovernancaVinculo[];
}

export type SemaforoPastaStatus = 'VERMELHO' | 'AMARELO' | 'VERDE' | 'SEM_DADOS';

export interface ApiPrefeitaResumoExecutivo {
  total_pastas: number;
  pastas_com_dados: number;
  pastas_sem_dados: number;
  pastas_com_okr: number;
  total_okrs: number;
  alavancas_bloqueadas_alto_impacto: number;
  alavancas_criticas_destravar: number;
  total_alertas_cobranca: number;
  semaforo_contagem: Record<SemaforoPastaStatus, number>;
}

export interface ApiPrefeitaTopCobranca {
  rank: number;
  pasta_sigla: string;
  pasta_nome: string;
  pasta_tipo: SecretariaTipo;
  tipo_motivo: 'ALAVANCA_BLOQUEADA' | 'ALAVANCA_BACKLOG' | 'GAP_ABAIXO_DO_ALVO';
  motivo_label: string;
  titulo: string;
  indicador_estrategico_codigo: string;
  indicador_estrategico_nome: string;
  unidade: string;
  menor_e_melhor: boolean;
  status_esteira: StatusEsteiraOperacional | null;
  nivel_impacto: NivelImpactoOperacional | null;
  gap_para_mediana: number | null;
  gap_para_p80: number | null;
  status_alvo: StatusAlvoGap;
  posicao_joinville: number | null;
  n_municipios_calculo: number;
  total_municipios_faixa: number;
  ano_competencia: number | null;
  prioridade_score: number;
}

export interface ApiPrefeitaSemaforoPasta {
  id: number;
  sigla: string;
  nome: string;
  tipo: SecretariaTipo;
  semaforo_status: SemaforoPastaStatus;
  semaforo_motivo: string;
  total_indicadores_governanca: number;
  total_indicadores_monitorados: number;
  total_indicadores_abaixo_alvo: number;
  total_okrs: number;
  total_alavancas: number;
  alavancas_bloqueadas_alto_impacto: number;
  alavancas_backlog_alto_impacto: number;
  indicadores: Array<{
    indicador_codigo: string;
    nome: string;
    unidade: string;
    menor_e_melhor: boolean;
    ano_competencia: number | null;
    valor_base: number | null;
    mediana: number | null;
    p80: number | null;
    gap_para_mediana: number | null;
    gap_para_p80: number | null;
    status_alvo: StatusAlvoGap;
    posicao: number | null;
    n_municipios_calculo: number;
    total_municipios_faixa: number;
  }>;
  alavancas: Array<{
    id: number | null;
    indicador_operacional: string;
    origem: string;
    status_esteira: StatusEsteiraOperacional;
    nivel_impacto: NivelImpactoOperacional;
    peso_impacto: number;
    score_prioridade: number;
    indicador_estrategico_codigo: string;
    indicador_estrategico_nome: string;
  }>;
  okrs: Array<{
    id: number;
    titulo: string;
    ciclo_referencia: string;
    status: OkrStatusApi;
    total_key_results: number;
  }>;
}

export interface ApiGovernancaPrefeitaOverview {
  municipio_ibge: string;
  municipio_nome: string;
  uf: string;
  unidade_referencia_ti: string;
  safra_referencia: string | null;
  totais_secretarias: {
    total_ativas: number;
    direta: number;
    indireta: number;
    com_indicadores_vinculados: number;
    sem_indicadores_vinculados: number;
  };
  totais_indicadores: {
    total_catalogo_publico: number;
    total_mapeados_governanca: number;
    total_registros_governanca: number;
    total_sem_governanca: number;
  };
  cobertura: {
    secretarias_com_indicadores_pct: number;
    indicadores_publicos_mapeados_pct: number;
  };
  resumo_por_tipo: {
    DIRETA: { total: number; com_indicadores: number; sem_indicadores: number };
    INDIRETA: { total: number; com_indicadores: number; sem_indicadores: number };
  };
  secretarias_sem_indicadores: Array<{
    id: number;
    sigla: string;
    nome: string;
    tipo: SecretariaTipo;
  }>;
  indicadores_sem_governanca: string[];
  resumo_executivo?: ApiPrefeitaResumoExecutivo;
  top_5_cobrancas?: ApiPrefeitaTopCobranca[];
  semaforo_pastas?: ApiPrefeitaSemaforoPasta[];
}

export async function getGovernancaSecretarias(): Promise<ApiSecretariaResumo[]> {
  return fetchJson<ApiSecretariaResumo[]>('/api/v1/governanca/secretarias');
}

export async function getGovernancaSecretariaDetalhe(sigla: string): Promise<ApiSecretariaDetalhe> {
  return fetchJson<ApiSecretariaDetalhe>(
    `/api/v1/governanca/secretarias/${encodeURIComponent(sigla.trim())}`
  );
}

export async function getGovernancaPrefeitaOverview(): Promise<ApiGovernancaPrefeitaOverview> {
  return fetchJson<ApiGovernancaPrefeitaOverview>('/api/v1/governanca/prefeita-overview');
}

export type NivelImpactoOperacional = 'ALTO' | 'MEDIO' | 'BAIXO';
export type StatusEsteiraOperacional = 'Publicado' | 'QA' | 'Backlog' | 'Bloqueado';

export interface ApiVinculoMatrizImpacto {
  id: number;
  indicador_operacional: string;
  origem: string;
  pasta_sigla: string;
  pasta_nome: string;
  status_esteira: StatusEsteiraOperacional;
  indicador_estrategico_codigo: string;
  indicador_estrategico_nome: string;
  indicador_unidade: string;
  menor_e_melhor: boolean;
  nivel_impacto: NivelImpactoOperacional;
  peso_impacto: number;
  destaque_destravamento: boolean;
  posicao_joinville: number | null;
  n_municipios_calculo: number;
  total_municipios_faixa: number;
  percentil_joinville: number | null;
  valor_joinville: number | null;
  media_faixa: number | null;
  gap_para_media: number | null;
  atraso_relativo_pct: number | null;
  score_prioridade: number;
  confianca_amostral: ApiConfiancaAmostral | null;
}

export interface ApiMatrizImpactoResponse {
  municipio_ibge: string;
  municipio_nome: string;
  uf: string;
  ano_base_ibge: number;
  faixa_populacional: {
    pop_min: number;
    pop_max: number;
    total_municipios_faixa: number;
  };
  formula_score: string;
  totais: {
    total_vinculos: number;
    criticos_destravar: number;
    bloqueados: number;
    backlog: number;
    qa: number;
    publicados: number;
    impacto_alto: number;
    impacto_medio: number;
    impacto_baixo: number;
    maior_score_prioridade: number;
  };
  filtros_disponiveis: {
    pastas: string[];
    niveis_impacto: NivelImpactoOperacional[];
    status_esteira: StatusEsteiraOperacional[];
  };
  itens: ApiVinculoMatrizImpacto[];
}

export async function getGovernancaMatrizImpacto(filtros?: {
  pasta_sigla?: string;
  nivel_impacto?: NivelImpactoOperacional;
  status_esteira?: StatusEsteiraOperacional;
}): Promise<ApiMatrizImpactoResponse> {
  const params = new URLSearchParams();
  if (filtros?.pasta_sigla?.trim()) {
    params.set('pasta_sigla', filtros.pasta_sigla.trim());
  }
  if (filtros?.nivel_impacto) {
    params.set('nivel_impacto', filtros.nivel_impacto);
  }
  if (filtros?.status_esteira) {
    params.set('status_esteira', filtros.status_esteira);
  }
  const query = params.toString();
  return fetchJson<ApiMatrizImpactoResponse>(
    `/api/v1/governanca/matriz-impacto${query ? `?${query}` : ''}`
  );
}

// --- OKRs por Secretaria (Joinville 4209102 — Somente Leitura) ---

export type OkrStatusApi = 'PLANEJADO' | 'EM_ANDAMENTO' | 'CONCLUIDO';

export interface ApiOkrKeyResult {
  id: number;
  okr_id: number;
  titulo: string;
  indicador_codigo: string | null;
  indicador_nome: string | null;
  meta_valor: number | null;
  valor_atual: number | null;
  unidade: string | null;
  safra_referencia: string | null;
  progresso_pct: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ApiOkr {
  id: number;
  titulo: string;
  descricao: string | null;
  secretaria_id: number;
  secretaria_sigla: string;
  secretaria_nome: string;
  secretaria_tipo: SecretariaTipo | '';
  ciclo_referencia: string;
  status: OkrStatusApi;
  total_key_results: number;
  key_results: ApiOkrKeyResult[];
  created_at: string | null;
  updated_at: string | null;
}

export interface ApiOkrMatrizSecretaria {
  id: number;
  sigla: string;
  nome: string;
  tipo: SecretariaTipo;
  total_okrs: number;
  total_key_results: number;
  okrs_por_status: Record<OkrStatusApi, number>;
  possui_okrs: boolean;
}

export interface ApiOkrMatriz {
  municipio_ibge: string;
  municipio_nome: string;
  uf: string;
  ciclo_referencia: string | null;
  totais: {
    total_secretarias_ativas: number;
    direta: number;
    indireta: number;
    secretarias_com_okrs: number;
    secretarias_sem_okrs: number;
    total_okrs: number;
    total_key_results: number;
    cobertura_secretarias_pct: number;
  };
  resumo_por_tipo: {
    DIRETA: {
      total: number;
      com_okrs: number;
      sem_okrs: number;
      total_okrs: number;
      total_key_results: number;
    };
    INDIRETA: {
      total: number;
      com_okrs: number;
      sem_okrs: number;
      total_okrs: number;
      total_key_results: number;
    };
  };
  secretarias: ApiOkrMatrizSecretaria[];
  secretarias_sem_okrs: Array<{
    id: number;
    sigla: string;
    nome: string;
    tipo: SecretariaTipo;
  }>;
}

export async function getOkrs(filtros?: {
  sigla?: string;
  ciclo?: string;
}): Promise<ApiOkr[]> {
  const params = new URLSearchParams();
  if (filtros?.sigla?.trim()) {
    params.set('sigla', filtros.sigla.trim());
  }
  if (filtros?.ciclo?.trim()) {
    params.set('ciclo', filtros.ciclo.trim());
  }
  const query = params.toString();
  return fetchJson<ApiOkr[]>(`/api/v1/okrs${query ? `?${query}` : ''}`);
}

export async function getOkrsMatriz(ciclo?: string): Promise<ApiOkrMatriz> {
  const query = ciclo?.trim() ? `?ciclo=${encodeURIComponent(ciclo.trim())}` : '';
  return fetchJson<ApiOkrMatriz>(`/api/v1/okrs/matriz${query}`);
}
