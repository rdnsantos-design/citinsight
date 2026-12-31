import planilhasIndicesSnapshot from '../data/planilhasIndicesSnapshot.json';
import { AVISO_APRESENTACAO, modoApresentacaoAtivo } from '../utils/modoApresentacao';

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

// As consultas maiores levam de 3 a 5 segundos, e mais quando várias telas abrem juntas.
const TEMPO_LIMITE_MS = 30_000;
// A verificação de conexão é imediata: esperar pouco faz o aviso aparecer logo.
const TEMPO_LIMITE_CONEXAO_MS = 6_000;

export async function fetchJson<T>(
  path: string,
  init?: RequestInit,
  tempoLimiteMs = TEMPO_LIMITE_MS
): Promise<T> {
  const base = getConfiguredApiBase();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), tempoLimiteMs);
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
    const res = await fetchJson<{ status: string; etl_token_requerido?: boolean }>(
      '/',
      undefined,
      TEMPO_LIMITE_CONEXAO_MS
    );
    return { online: true, etlTokenRequerido: Boolean(res.etl_token_requerido) };
  } catch {
    return { online: false, etlTokenRequerido: false };
  }
}

export async function listarMunicipiosApi(anoBase = 2025): Promise<ApiMunicipio[]> {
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
  if (modoApresentacaoAtivo()) throw new Error(AVISO_APRESENTACAO);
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

export async function obterAuditoriaOnda1Api(anoBase = 2025): Promise<ApiAuditoriaOnda1> {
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
    ano_base: String(params?.anoBase ?? 2025),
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
  indices_impactados?: string[];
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
  indices_impactados?: string[];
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
  metas_vencidas: number;
  semaforo_contagem: Record<SemaforoPastaStatus, number>;
}

export interface ApiPrefeitaTopCobranca {
  rank: number;
  pasta_sigla: string;
  pasta_nome: string;
  pasta_tipo: SecretariaTipo;
  tipo_motivo: 'ALAVANCA_BLOQUEADA' | 'SEM_PAINEL' | 'ALAVANCA_BACKLOG' | 'GAP_ABAIXO_DO_ALVO';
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
  semaforo_motivos: string[];
  total_indicadores_governanca: number;
  total_indicadores_monitorados: number;
  total_indicadores_abaixo_alvo: number;
  total_okrs: number;
  total_metas_vencidas: number;
  /** Números da Pasta sem comparação entre cidades. Ausente em servidor anterior. */
  numeros_proprios?: Array<{
    nome: string;
    valor: number;
    unidade: string;
    ano: string;
    anterior: { valor: number; ano: string } | null;
  }>;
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
    /** À vista, mas fora da cor e das cobranças. Ausente em servidor anterior. */
    desatualizado?: boolean;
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
  /** true quando o servidor escondeu o texto das metas por falta de código. */
  metas_ocultas?: boolean;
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

/** O banco guarda o nome antigo dos órgãos; na tela, todos são Pastas. */
export const nomeDePasta = (nome: string): string => nome.replace(/^Secretaria (?=d[aeo]s? )/, 'Pasta ');

export async function getGovernancaSecretarias(): Promise<ApiSecretariaResumo[]> {
  const pastas = await fetchJson<ApiSecretariaResumo[]>('/api/v1/governanca/secretarias');
  return pastas.map((pasta) => ({ ...pasta, nome: nomeDePasta(pasta.nome) }));
}

export async function getGovernancaSecretariaDetalhe(sigla: string): Promise<ApiSecretariaDetalhe> {
  return fetchJson<ApiSecretariaDetalhe>(
    `/api/v1/governanca/secretarias/${encodeURIComponent(sigla.trim())}`
  );
}

export async function getGovernancaPrefeitaOverview(): Promise<ApiGovernancaPrefeitaOverview> {
  const visao = await fetchJson<ApiGovernancaPrefeitaOverview>(
    '/api/v1/governanca/prefeita-overview',
    { headers: cabecalhoCodigoAcesso() }
  );
  return {
    ...visao,
    semaforo_pastas: visao.semaforo_pastas?.map((pasta) => ({
      ...pasta,
      nome: nomeDePasta(pasta.nome),
    })),
  };
}

export type NivelImpactoOperacional = 'ALTO' | 'MEDIO' | 'BAIXO';
export type StatusEsteiraOperacional = 'Publicado' | 'QA' | 'Backlog' | 'Bloqueado' | 'Sem painel';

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
  return fetchJson<ApiOkr[]>(`/api/v1/okrs${query ? `?${query}` : ''}`, {
    headers: cabecalhoCodigoAcesso(),
  });
}

export async function getOkrsMatriz(ciclo?: string): Promise<ApiOkrMatriz> {
  const query = ciclo?.trim() ? `?ciclo=${encodeURIComponent(ciclo.trim())}` : '';
  return fetchJson<ApiOkrMatriz>(`/api/v1/okrs/matriz${query}`);
}

// --- Catálogo dos 7 Índices Oficiais e Mapa de Sobreposição (PR F — Somente Leitura) ---

export type IndiceEscopoApi = 'GLOBAL' | 'NACIONAL' | 'ESTADUAL';
export type IndiceTorreApi = 'TORRE_1' | 'TORRE_2';

export interface ApiIndiceResumo {
  id: number;
  codigo: string;
  nome: string;
  nome_completo: string;
  escopo: IndiceEscopoApi;
  descricao: string | null;
  total_indicadores: number;
  total_torre_1: number;
  total_torre_2: number;
}

export interface ApiIndiceVinculoDetalhe {
  indice_codigo: string;
  indice_nome: string;
  escopo: IndiceEscopoApi;
  peso: number | null;
}

export interface ApiIndicadorSobreposicao {
  indicador_codigo: string;
  indicador_nome: string;
  torre: IndiceTorreApi;
  eixo: string;
  fonte_oficial: string;
  indices: string[];
  vinculos: ApiIndiceVinculoDetalhe[];
  qtd_indices: number;
  sobreposto: boolean;
  pasta_principal_sigla: string | null;
  pasta_principal_nome?: string | null;
  pastas_corresponsaveis: string[];
}

export interface ApiIndicesCatalogoResponse {
  municipio_ibge: string;
  municipio_nome: string;
  uf: string;
  filtros: {
    indice_codigo: string | null;
    torre: IndiceTorreApi | null;
    pasta_sigla?: string | null;
  };
  total_indices: number;
  total_vinculos_brutos: number;
  total_indicadores_unicos: number;
  total_sobrepostos: number;
  reducao_coleta_pct: number;
  resumo_por_torre: Record<
    IndiceTorreApi,
    {
      indicadores_unicos: number;
      sobrepostos: number;
      vinculos_brutos: number;
    }
  >;
  pastas_disponiveis?: string[];
  indices: ApiIndiceResumo[];
  indicadores: ApiIndicadorSobreposicao[];
}

export async function getIndicesCatalogo(filtros?: {
  indice_codigo?: string;
  torre?: IndiceTorreApi;
  pasta_sigla?: string;
}): Promise<ApiIndicesCatalogoResponse> {
  const params = new URLSearchParams();
  if (filtros?.indice_codigo?.trim()) {
    params.set('indice_codigo', filtros.indice_codigo.trim());
  }
  if (filtros?.torre) {
    params.set('torre', filtros.torre);
  }
  if (filtros?.pasta_sigla?.trim()) {
    params.set('pasta_sigla', filtros.pasta_sigla.trim());
  }
  const query = params.toString();
  return fetchJson<ApiIndicesCatalogoResponse>(`/api/v1/indices${query ? `?${query}` : ''}`);
}

// ---------------------------------------------------------------------------
// Planilhas Oficiais: IPS Brasil (2024–2026) e IEGM Brasil (2022–2025)
// ---------------------------------------------------------------------------

export async function fetchJsonFast<T>(path: string, timeoutMs = 1800): Promise<T> {
  const base = getConfiguredApiBase();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}${path}`, {
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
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

export interface ApiPlanilhaAuditoria {
  arquivo: string;
  tipo: string;
  edicao: number | null;
  sha256_curto: string;
  tamanho_bytes: number;
  linhas?: number;
  colunas?: number;
  indicadores_mapeados?: number;
  possui_sc?: boolean;
  status: 'incorporado' | 'duplicado_ignorado';
  motivo: string | null;
}

export interface ApiIpsMunicipioResumo {
  municipio: string;
  uf: string;
  ips_score: number | null;
  populacao: number | null;
  area_km2: number | null;
  pib_per_capita: number | null;
  rankings: {
    brasil: { posicao: number | null; total: number };
    uf: { uf: string; posicao: number | null; total: number };
    porte_500k_1m: { posicao: number | null; total: number };
    porte_500k_mais: { posicao: number | null; total: number };
  };
  dimensoes: Array<{ codigo: string; nome: string; valor: number | null }>;
  componentes: Array<{ codigo: string; nome: string; dimensao: string; valor: number | null }>;
  ano?: number;
}

export interface ApiIpsEvolucaoItem extends ApiIpsMunicipioResumo {
  ano: number;
  delta_anterior: number | null;
  delta_desde_primeira: number | null;
}

export interface ApiIpsDimensao {
  codigo: string;
  nome: string;
  valor_atual: number | null;
  valores_por_ano: Record<string, number | null>;
  delta_2024_atual: number | null;
  mediana_porte_500k_1m: number | null;
  valor_comparacao: number | null;
}

export interface ApiIpsComponente {
  codigo: string;
  nome: string;
  dimensao: string;
  valor_atual: number | null;
  valores_por_ano: Record<string, number | null>;
  delta_2024_atual: number | null;
  mediana_porte_500k_1m: number | null;
  rank_porte_500k_1m: number | null;
  total_porte_500k_1m: number;
  valor_comparacao: number | null;
}

export interface ApiIpsIndicador {
  codigo: string;
  nome: string;
  dimensao: string;
  componente: string;
  polaridade: 'maior_melhor' | 'menor_melhor';
  unidade: string;
  pasta_principal: string;
  pastas_corresponsaveis: string[];
  sobreposicao_indices: string[];
  ativo_2026: boolean;
  edicoes_presentes: number[];
  valor_atual: number | null;
  valores_por_ano: Record<string, number | null>;
  delta_2024_atual: number | null;
  delta_anterior_atual: number | null;
  mediana_brasil: number | null;
  mediana_uf: number | null;
  mediana_porte_500k_1m: number | null;
  p80_porte_500k_1m: number | null;
  rank_porte_500k_1m: number | null;
  total_porte_500k_1m: number;
  valor_comparacao: number | null;
}

export interface ApiIpsResumoResponse {
  fonte: string;
  ano_selecionado: number;
  anos_disponiveis: number[];
  municipio_foco: ApiIpsMunicipioResumo;
  comparacao_cidade: ApiIpsMunicipioResumo | null;
  evolucao_edicoes: ApiIpsEvolucaoItem[];
  dimensoes: ApiIpsDimensao[];
  componentes: ApiIpsComponente[];
  indicadores: ApiIpsIndicador[];
  resumo_catalogo: {
    total_ativos_2026: number;
    total_historicos_descontinuados: number;
    total_sobrepostos_outros_indices: number;
    total_exclusivos_ips: number;
    sobreposicao_por_indice: Array<{ indice: string; quantidade: number }>;
    distribuicao_por_pasta: Array<{ pasta: string; quantidade: number }>;
  };
  auditoria_arquivos: ApiPlanilhaAuditoria[];
}

export interface ApiIpsRankingItem {
  posicao_recorte: number;
  posicao_brasil: number | null;
  municipio: string;
  uf: string;
  ips_score: number | null;
  populacao: number | null;
  pib_per_capita: number | null;
  nhb: number | null;
  fbe: number | null;
  opo: number | null;
  componentes: Record<string, number | null>;
  eh_joinville: boolean;
}

export interface ApiIpsRankingResponse {
  ano: number;
  anos_disponiveis: number[];
  filtros: {
    uf: string | null;
    pop_min: number | null;
    pop_max: number | null;
    busca: string | null;
  };
  total_recorte: number;
  total_brasil: number;
  itens: ApiIpsRankingItem[];
}

export interface ApiIegmDimensaoCelula {
  nota: number | null;
  faixa: string | null;
  texto_bruto: string;
}

export interface ApiIegmTribunal {
  uf: string;
  tribunal: string;
  exercicio: number;
  qtd_municipios: number | null;
  iegm_nota: number | null;
  iegm_faixa: string | null;
  posicao_nacional: number | null;
  dimensoes: Record<string, ApiIegmDimensaoCelula>;
  eh_santa_catarina: boolean;
}

export interface ApiIegmExercicioDetalhe {
  exercicio: number;
  arquivo: string;
  total_tribunais: number;
  total_municipios_avaliados: number;
  media_nacional: number | null;
  mediana_nacional: number | null;
  possui_sc: boolean;
  santa_catarina: ApiIegmTribunal | null;
  tribunais: ApiIegmTribunal[];
}

export interface ApiIegmResumoResponse {
  fonte: string;
  granularidade: 'UF_TRIBUNAL';
  possui_dado_municipal_joinville: boolean;
  aviso_transparencia: string;
  exercicio_selecionado: number;
  exercicios_disponiveis: number[];
  faixas_legenda: Record<string, string>;
  dimensoes_catalogo: Array<{
    codigo: string;
    nome: string;
    pasta_principal: string;
    pastas_corresponsaveis: string[];
  }>;
  sc_evolucao: Array<{
    exercicio: number;
    presente: boolean;
    tribunal: string;
    qtd_municipios: number | null;
    iegm_nota: number | null;
    iegm_faixa: string | null;
    posicao_nacional: number | null;
    total_tribunais: number;
    media_nacional: number | null;
    dimensoes: Record<string, ApiIegmDimensaoCelula> | null;
  }>;
  sc_dimensoes_2023_2024: Array<{
    codigo: string;
    nome: string;
    pasta_principal: string;
    pastas_corresponsaveis: string[];
    nota_2023: number | null;
    faixa_2023: string | null;
    nota_2024: number | null;
    faixa_2024: string | null;
    delta_2023_2024: number | null;
  }>;
  exercicios: Record<string, ApiIegmExercicioDetalhe>;
  resumo_exercicios: Array<{
    exercicio: number;
    total_tribunais: number;
    total_municipios_avaliados: number;
    media_nacional: number | null;
    mediana_nacional: number | null;
    possui_sc: boolean;
    sc_iegm_nota: number | null;
    sc_iegm_faixa: string | null;
  }>;
  auditoria_arquivos: ApiPlanilhaAuditoria[];
}

export type IpsRecorteRanking = 'porte_500k_1m' | 'santa_catarina' | 'top_brasil';

export const IPS_PARES_BENCHMARK: readonly string[] = [
  'Florianópolis/SC',
  'Ribeirão Preto/SP',
  'Curitiba/PR',
  'Campinas/SP',
  'Blumenau/SC',
  'Jaraguá do Sul/SC',
  'São José dos Campos/SP',
  'Londrina/PR',
  'Maringá/PR',
  'Uberlândia/MG',
  'Sorocaba/SP',
  'Caxias do Sul/RS',
];

interface PlanilhasSnapshotShape {
  ips: {
    anos_disponiveis: number[];
    resumos_por_ano: Record<string, ApiIpsResumoResponse>;
    rankings_por_ano: Record<string, Record<IpsRecorteRanking, ApiIpsRankingResponse>>;
    indicadores_pares_por_ano: Record<string, Record<string, Record<string, number | null>>>;
  };
  iegm: ApiIegmResumoResponse;
}

const SNAPSHOT_PLANILHAS = planilhasIndicesSnapshot as unknown as PlanilhasSnapshotShape;

type IpsPorAno = Omit<PlanilhasSnapshotShape['ips'], 'anos_disponiveis'>;

/** A edição atual já vem com o site. As anteriores só são baixadas se alguém pedir. */
async function lerIpsDoSnapshot(anoStr: string): Promise<IpsPorAno> {
  if (anoStr in SNAPSHOT_PLANILHAS.ips.resumos_por_ano) return SNAPSHOT_PLANILHAS.ips;
  const { default: historico } = await import('../data/planilhasIndicesHistorico.json');
  const { ips } = historico as unknown as { ips: IpsPorAno };
  return anoStr in ips.resumos_por_ano ? ips : SNAPSHOT_PLANILHAS.ips;
}

function normalizarBuscaTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function encontrarPeerNoSnapshot(
  ips: IpsPorAno,
  anoStr: string,
  compararCom: string
): ApiIpsRankingItem | null {
  const rankingsAno = ips.rankings_por_ano[anoStr];
  if (!rankingsAno) return null;

  const alvoNorm = normalizarBuscaTexto(compararCom);
  const [nomeAlvo, ufAlvo] = alvoNorm.includes('/')
    ? alvoNorm.split('/').map((s) => s.trim())
    : [alvoNorm, ''];

  const listas: ApiIpsRankingItem[][] = [
    rankingsAno.porte_500k_1m?.itens ?? [],
    rankingsAno.santa_catarina?.itens ?? [],
    rankingsAno.top_brasil?.itens ?? [],
  ];

  for (const lista of listas) {
    for (const item of lista) {
      const munNorm = normalizarBuscaTexto(item.municipio);
      const ufNorm = normalizarBuscaTexto(item.uf);
      if (ufAlvo) {
        if (munNorm === nomeAlvo && ufNorm === ufAlvo) return item;
      } else if (munNorm === nomeAlvo) {
        return item;
      }
    }
  }
  return null;
}

export async function getIpsPlanilhaResumo(params?: {
  ano?: number;
  compararCom?: string;
}): Promise<{ data: ApiIpsResumoResponse; origem: 'api' | 'snapshot' }> {
  const anoAlvo = params?.ano ?? 2026;
  const compararCom = params?.compararCom?.trim() || '';

  const qs = new URLSearchParams();
  qs.set('ano', String(anoAlvo));
  if (compararCom) {
    qs.set('comparar_com', compararCom);
  }

  try {
    const data = await fetchJsonFast<ApiIpsResumoResponse>(
      `/api/v1/planilhas-indices/ips/resumo?${qs.toString()}`
    );
    return { data, origem: 'api' };
  } catch {
    const anoStr = String(anoAlvo);
    const ips = await lerIpsDoSnapshot(anoStr);
    const base = ips.resumos_por_ano[anoStr] ?? ips.resumos_por_ano['2026'];

    const clone: ApiIpsResumoResponse = {
      ...base,
      comparacao_cidade: null,
      dimensoes: base.dimensoes.map((d) => ({ ...d, valor_comparacao: null })),
      componentes: base.componentes.map((c) => ({ ...c, valor_comparacao: null })),
      indicadores: base.indicadores.map((i) => ({ ...i, valor_comparacao: null })),
    };

    if (compararCom) {
      const peerItem = encontrarPeerNoSnapshot(ips, anoStr, compararCom);
      const paresAno = ips.indicadores_pares_por_ano[anoStr] ?? {};
      const peerKey =
        Object.keys(paresAno).find(
          (k) => normalizarBuscaTexto(k) === normalizarBuscaTexto(compararCom)
        ) ?? (peerItem ? `${peerItem.municipio}/${peerItem.uf}` : '');
      const indicadoresPeer = peerKey ? paresAno[peerKey] : undefined;

      if (peerItem) {
        const rankingsAno = ips.rankings_por_ano[anoStr];
        const posPorte = rankingsAno?.porte_500k_1m?.itens.find(
          (it) => it.municipio === peerItem.municipio && it.uf === peerItem.uf
        )?.posicao_recorte ?? null;
        const posSc =
          peerItem.uf === 'SC'
            ? rankingsAno?.santa_catarina?.itens.find(
                (it) => it.municipio === peerItem.municipio && it.uf === peerItem.uf
              )?.posicao_recorte ?? null
            : null;

        clone.comparacao_cidade = {
          municipio: peerItem.municipio,
          uf: peerItem.uf,
          ips_score: peerItem.ips_score,
          populacao: peerItem.populacao,
          area_km2: null,
          pib_per_capita: peerItem.pib_per_capita,
          rankings: {
            brasil: {
              posicao: peerItem.posicao_brasil,
              total: base.municipio_foco.rankings.brasil.total,
            },
            uf: {
              uf: peerItem.uf,
              posicao: posSc,
              total: peerItem.uf === 'SC' ? base.municipio_foco.rankings.uf.total : 0,
            },
            porte_500k_1m: {
              posicao: posPorte,
              total: base.municipio_foco.rankings.porte_500k_1m.total,
            },
            porte_500k_mais: {
              posicao: null,
              total: base.municipio_foco.rankings.porte_500k_mais.total,
            },
          },
          dimensoes: [
            { codigo: 'nhb', nome: 'Necessidades Humanas Básicas', valor: peerItem.nhb },
            { codigo: 'fbe', nome: 'Fundamentos do Bem-estar', valor: peerItem.fbe },
            { codigo: 'opo', nome: 'Oportunidades', valor: peerItem.opo },
          ],
          componentes: base.componentes.map((c) => ({
            codigo: c.codigo,
            nome: c.nome,
            dimensao: c.dimensao,
            valor: peerItem.componentes[c.codigo] ?? null,
          })),
        };

        const dimMap: Record<string, number | null> = {
          nhb: peerItem.nhb,
          fbe: peerItem.fbe,
          opo: peerItem.opo,
        };
        clone.dimensoes = clone.dimensoes.map((d) => ({
          ...d,
          valor_comparacao: dimMap[d.codigo] ?? null,
        }));
        clone.componentes = clone.componentes.map((c) => ({
          ...c,
          valor_comparacao: peerItem.componentes[c.codigo] ?? null,
        }));
      }

      if (indicadoresPeer) {
        clone.indicadores = clone.indicadores.map((ind) => ({
          ...ind,
          valor_comparacao: indicadoresPeer[ind.codigo] ?? null,
        }));
      }
    }

    return { data: clone, origem: 'snapshot' };
  }
}

export async function getIpsPlanilhaRanking(params?: {
  ano?: number;
  recorte?: IpsRecorteRanking;
  busca?: string;
  limit?: number;
}): Promise<{ data: ApiIpsRankingResponse; origem: 'api' | 'snapshot' }> {
  const anoAlvo = params?.ano ?? 2026;
  const recorte: IpsRecorteRanking = params?.recorte ?? 'porte_500k_1m';
  const busca = params?.busca?.trim() || '';

  const qs = new URLSearchParams();
  qs.set('ano', String(anoAlvo));
  if (recorte === 'porte_500k_1m') {
    qs.set('pop_min', '500000');
    qs.set('pop_max', '1000000');
    qs.set('limit', String(params?.limit ?? 60));
  } else if (recorte === 'santa_catarina') {
    qs.set('uf', 'SC');
    qs.set('limit', String(params?.limit ?? 30));
  } else {
    qs.set('limit', String(params?.limit ?? 30));
  }
  if (busca) {
    qs.set('busca', busca);
  }

  try {
    const data = await fetchJsonFast<ApiIpsRankingResponse>(
      `/api/v1/planilhas-indices/ips/ranking?${qs.toString()}`
    );
    return { data, origem: 'api' };
  } catch {
    const anoStr = String(anoAlvo);
    const ips = await lerIpsDoSnapshot(anoStr);
    const rankingsAno = ips.rankings_por_ano[anoStr] ?? ips.rankings_por_ano['2026'];
    const base = rankingsAno[recorte];

    if (!busca) {
      return { data: base, origem: 'snapshot' };
    }
    const termo = normalizarBuscaTexto(busca);
    const itensFiltrados = base.itens.filter((it) =>
      normalizarBuscaTexto(`${it.municipio} ${it.uf}`).includes(termo)
    );
    return {
      data: {
        ...base,
        filtros: { ...base.filtros, busca },
        total_recorte: itensFiltrados.length,
        itens: itensFiltrados,
      },
      origem: 'snapshot',
    };
  }
}

export async function getIegmPlanilhaResumo(
  exercicio?: number
): Promise<{ data: ApiIegmResumoResponse; origem: 'api' | 'snapshot' }> {
  const qs = exercicio ? `?exercicio=${exercicio}` : '';
  try {
    const data = await fetchJsonFast<ApiIegmResumoResponse>(
      `/api/v1/planilhas-indices/iegm/resumo${qs}`
    );
    return { data, origem: 'api' };
  } catch {
    const base = SNAPSHOT_PLANILHAS.iegm;
    const exAlvo =
      exercicio && base.exercicios_disponiveis.includes(exercicio)
        ? exercicio
        : base.exercicios_disponiveis.includes(2024)
        ? 2024
        : base.exercicio_selecionado;
    return {
      data: {
        ...base,
        exercicio_selecionado: exAlvo,
      },
      origem: 'snapshot',
    };
  }
}

export type AssistantChatModo = 'LLM' | 'FALLBACK_DETERMINISTICO';

export interface AssistantOkrContextoItem {
  titulo: string;
  pasta: string;
  status: string;
  congress_id: string | null;
  prazo: string | null;
  vencida: boolean;
  responsavel: string | null;
  avanco_pct: number | null;
  resultados: string[];
}

export interface AssistantSemaforoContextoItem {
  pasta: string;
  cor: string;
  motivos: string[];
}

export interface AssistantTrocaConversa {
  pergunta: string;
  resposta: string;
}

export interface AssistantComparativoEixoItem {
  eixo: string;
  valor_cidade: number | null;
  valor_referencia: number | null;
  referencia_label: string;
}

export interface AssistantComparativoContexto {
  cidade_referencia: string;
  escopo_comparacao: string;
  eixos: AssistantComparativoEixoItem[];
}

export interface AssistantChatPayload {
  cidade_ibge: string;
  pasta_sigla?: string | null;
  pergunta: string;
  /** A lista que a Visão da Prefeita mostra. */
  prioridades_da_tela?: { titulo: string; situacao: string; itens: string[] };
  okrs_contexto?: AssistantOkrContextoItem[];
  comparativo_contexto?: AssistantComparativoContexto;
  semaforo_contexto?: AssistantSemaforoContextoItem[];
  cobrancas_contexto?: string[];
  /** O que a página da Pasta mostra como próximo passo. */
  proximo_passo?: { titulo: string; texto: string };
  historico?: AssistantTrocaConversa[];
}

export interface AssistantCitacao {
  numero: number;
  titulo: string;
  fonte: string;
  paginas: string;
  url: string;
  situacao: 'aguardando_revisao' | 'revisada';
}

export interface AssistantChatResponse {
  resposta: string;
  modo: AssistantChatModo;
  fontes_usadas: string[];
  /** Ausente enquanto o servidor publicado for anterior à biblioteca. */
  citacoes?: AssistantCitacao[];
  /** Versão da diretriz de Arrecadação enviada à IA. Nulo quando a pergunta é de outro assunto. */
  diretriz?: string | null;
}

export class ErroAssistente extends Error {
  constructor(
    mensagem: string,
    readonly status: number
  ) {
    super(mensagem);
  }
}

/** Avisa as telas que um código de acesso foi informado. */
export const CODIGO_ACESSO_EVENT = 'citinsight-codigo-acesso';
const ASSISTENTE_CODIGO_SESSION_KEY = 'citinsight_assistente_codigo';
let codigoAssistente = lerCodigoAssistente();

function lerCodigoAssistente(): string | null {
  try {
    return window.sessionStorage.getItem(ASSISTENTE_CODIGO_SESSION_KEY);
  } catch {
    return null;
  }
}

export function guardarCodigoAssistente(codigo: string | null): void {
  codigoAssistente = codigo;
  try {
    if (codigo) window.sessionStorage.setItem(ASSISTENTE_CODIGO_SESSION_KEY, codigo);
    else window.sessionStorage.removeItem(ASSISTENTE_CODIGO_SESSION_KEY);
  } catch {
    // Sem armazenamento, o código vale só enquanto a página estiver aberta.
  }
  if (codigo) window.dispatchEvent(new Event(CODIGO_ACESSO_EVENT));
}

let codigoEdicaoMetas: string | null = null;

export function definirCodigoEdicaoMetas(codigo: string | null): void {
  codigoEdicaoMetas = codigo;
}

/** O código do consultor também abre a leitura das metas, assim como o da equipe central. */
export function cabecalhoCodigoAcesso(): Record<string, string> {
  return {
    ...(codigoAssistente ? { 'X-Assistente-Codigo': encodeURIComponent(codigoAssistente) } : {}),
    ...(codigoEdicaoMetas ? { 'X-Metas-Codigo': encodeURIComponent(codigoEdicaoMetas) } : {}),
  };
}

export async function enviarPerguntaAssistente(
  payload: AssistantChatPayload
): Promise<AssistantChatResponse> {
  const base = getConfiguredApiBase();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14000);
  try {
    const corpo: Record<string, unknown> = {
      cidade_ibge: payload.cidade_ibge,
      pasta_sigla: payload.pasta_sigla ?? null,
      pergunta: payload.pergunta,
    };
    if (payload.prioridades_da_tela) corpo.prioridades_da_tela = payload.prioridades_da_tela;
    if (payload.okrs_contexto && payload.okrs_contexto.length > 0) {
      corpo.okrs_contexto = payload.okrs_contexto;
    }
    if (payload.comparativo_contexto) {
      corpo.comparativo_contexto = payload.comparativo_contexto;
    }
    if (payload.semaforo_contexto?.length) corpo.semaforo_contexto = payload.semaforo_contexto;
    if (payload.cobrancas_contexto?.length) {
      corpo.cobrancas_contexto = payload.cobrancas_contexto;
    }
    if (payload.proximo_passo) corpo.proximo_passo = payload.proximo_passo;
    if (payload.historico?.length) corpo.historico = payload.historico;

    const res = await fetch(`${base}/api/v1/assistant/chat`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...cabecalhoCodigoAcesso(),
      },
      body: JSON.stringify(corpo),
    });
    if (!res.ok) {
      const erro = (await res.json().catch(() => null)) as { detail?: unknown } | null;
      throw new ErroAssistente(
        typeof erro?.detail === 'string' ? erro.detail : '',
        res.status
      );
    }
    return (await res.json()) as AssistantChatResponse;
  } finally {
    window.clearTimeout(timer);
  }
}

export interface ColegiadoPayload {
  cidade_ibge: string;
  pergunta: string;
  prioridades_da_tela?: { titulo: string; situacao: string; itens: string[] };
  semaforo_contexto: AssistantSemaforoContextoItem[];
  okrs_contexto: AssistantOkrContextoItem[];
  cobrancas_contexto: string[];
  historico: AssistantTrocaConversa[];
}

export interface ColegiadoFonte {
  numero: number;
  tipo:
    | 'ficha'
    | 'indicador'
    | 'comparacao'
    | 'ouvidoria'
    | 'indice'
    | 'arrecadacao'
    | 'prioridades'
    | 'situacao'
    | 'meta'
    | 'cobranca';
  titulo: string;
  origem: string;
  pasta: string | null;
  url: string | null;
  caso: string | null;
  aguarda_revisao: boolean;
}

export interface ColegiadoResposta {
  modo: 'LLM' | 'SEM_IA';
  resposta: string;
  pastas: { sigla: string; nome: string; texto: string; sugestao: boolean }[];
  falta: { texto: string; pasta: string | null }[];
  fontes: ColegiadoFonte[];
}

/** Espera mais que as outras perguntas: a IA lê todas as Pastas e pode refazer a resposta uma vez. */
export async function perguntarAoColegiado(payload: ColegiadoPayload): Promise<ColegiadoResposta> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 65_000);
  try {
    const res = await fetch(`${getConfiguredApiBase()}/api/v1/assistant/colegiado`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...cabecalhoCodigoAcesso() },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const erro = (await res.json().catch(() => null)) as { detail?: unknown } | null;
      throw new ErroAssistente(typeof erro?.detail === 'string' ? erro.detail : '', res.status);
    }
    return (await res.json()) as ColegiadoResposta;
  } finally {
    window.clearTimeout(timer);
  }
}
