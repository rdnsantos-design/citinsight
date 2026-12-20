export interface ApiMunicipio {
  codigo_ibge: string;
  nome: string;
  uf: string;
  is_principal: boolean;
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

export async function verificarSaudeApi(): Promise<boolean> {
  try {
    await fetchJson<{ status: string }>('/');
    return true;
  } catch {
    return false;
  }
}

export async function listarMunicipiosApi(): Promise<ApiMunicipio[]> {
  return fetchJson<ApiMunicipio[]>('/api/v1/municipios');
}

export async function listarMedicoesApi(codigoIbge?: string): Promise<ApiMedicao[]> {
  const query = codigoIbge ? `?codigo_ibge=${encodeURIComponent(codigoIbge)}` : '';
  return fetchJson<ApiMedicao[]>(`/api/v1/medicoes${query}`);
}

export async function dispararEtlApi(
  fontes: Array<'ibge_siconfi' | 'anatel_redesim'>
): Promise<ApiExecucaoEtl> {
  return fetchJson<ApiExecucaoEtl>('/api/v1/etl/executar', {
    method: 'POST',
    body: JSON.stringify({ fontes }),
  });
}

export async function consultarStatusEtlApi(jobId: string): Promise<ApiExecucaoEtl> {
  return fetchJson<ApiExecucaoEtl>(`/api/v1/etl/status/${encodeURIComponent(jobId)}`);
}
