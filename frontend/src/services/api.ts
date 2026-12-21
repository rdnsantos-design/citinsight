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
