import type { AcaoPlano, IndicadorOperacionalDerivado, OkrSalvoPasta } from '../data/okrsLocalStore';
import { cabecalhoCodigoAcesso, getConfiguredApiBase } from './api';

// O servidor pode levar cerca de um minuto para acordar depois de um período sem uso.
const TEMPO_LIMITE_MS = 75_000;

export type MetaParaSalvar = Omit<
  OkrSalvoPasta,
  'id' | 'versao' | 'pastaNome' | 'pastaTipo' | 'criadoEm' | 'atualizadoEm'
> & { versao: number | null };

export class ErroMetas extends Error {
  constructor(
    mensagem: string,
    readonly status: number | null
  ) {
    super(mensagem);
  }
}

async function chamar<T>(caminho: string, init: RequestInit = {}, codigo?: string): Promise<T> {
  const controle = new AbortController();
  const relogio = window.setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const cabecalhos = new Headers({
      'Content-Type': 'application/json',
      ...cabecalhoCodigoAcesso(),
    });
    if (codigo) cabecalhos.set('X-Metas-Codigo', encodeURIComponent(codigo));
    const res = await fetch(`${getConfiguredApiBase()}/api/v1/metas${caminho}`, {
      ...init,
      headers: cabecalhos,
      signal: controle.signal,
    });
    if (res.ok) return (await res.json()) as T;
    const corpo = (await res.json().catch(() => null)) as { detail?: unknown } | null;
    throw new ErroMetas(
      typeof corpo?.detail === 'string'
        ? corpo.detail
        : res.status === 422
          ? 'O servidor recusou a meta. Confira o tamanho dos textos e os links.'
          : `O servidor respondeu com erro ${res.status}.`,
      res.status
    );
  } catch (erro) {
    if (erro instanceof ErroMetas) throw erro;
    throw new ErroMetas('O servidor não respondeu. Tente novamente em um minuto.', null);
  } finally {
    window.clearTimeout(relogio);
  }
}

export const listarMetasApi = () =>
  chamar<{
    edicao_disponivel: boolean;
    edicao_livre?: boolean;
    metas: OkrSalvoPasta[];
    operacionais?: IndicadorOperacionalDerivado[];
  }>('');

export const salvarOperacionalApi = (item: IndicadorOperacionalDerivado, codigo: string) => {
  const { id, criadoEm, ...dados } = item;
  return chamar<IndicadorOperacionalDerivado>(
    `/operacionais/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(dados) },
    codigo
  );
};

export const excluirOperacionalApi = (id: string, codigo: string) =>
  chamar<{ ok: boolean }>(`/operacionais/${encodeURIComponent(id)}`, { method: 'DELETE' }, codigo);

export const conferirCodigoMetasApi = (codigo: string) =>
  chamar<{ ok: boolean }>('/acesso', {}, codigo);

export const salvarMetaApi = (id: string, meta: MetaParaSalvar, codigo: string) =>
  chamar<OkrSalvoPasta>(
    `/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(meta) },
    codigo
  );

export const excluirMetaApi = (id: string, versao: number, codigo: string) =>
  chamar<{ ok: boolean }>(
    `/${encodeURIComponent(id)}?versao=${versao}`,
    { method: 'DELETE' },
    codigo
  );

export interface IndicadorParaProposta {
  id: string;
  nome: string;
  unidade: string;
  valor: number;
  ano: string;
  fonte: string;
  comparacao: {
    grupo: string;
    posicao: number;
    total: number;
    mediana: number;
    melhores: Array<{ cidade: string; valor: number }>;
  } | null;
  referencias: Array<{ texto: string; valor: number; ficha: string }>;
  observacao: string | null;
  /** Indicadores da árvore da Pasta que este valor ajuda a acompanhar. */
  arvore?: string[];
}

export interface PropostaOkr {
  indicador: IndicadorParaProposta;
  objetivo: string;
  resultados: Array<{
    descricao: string;
    unidade: string;
    valor_inicial: number | null;
    valor_alvo: number;
    base_do_alvo: string;
    ponto_de_partida: string | null;
  }>;
  acoes: AcaoPlano[];
  numeros_a_conferir: string[];
}

export interface PontoEvolucao {
  registradoEm: string;
  status: OkrSalvoPasta['status'];
  krs: Array<{
    id: string;
    descricao: string;
    progressoPct: number | null;
    valorAtual: number | null;
    unidadeAlvo: string | null;
    medidoEm: string | null;
  }>;
}

export const listarIndicadoresPropostaApi = (pastaSigla: string) =>
  chamar<IndicadorParaProposta[]>(`/indicadores/${encodeURIComponent(pastaSigla)}`);

export const proporMetaApi = (
  pedido: { pastaSigla: string; indicadorId: string; cicloReferencia: string },
  codigo: string
) =>
  chamar<PropostaOkr>('/proposta', { method: 'POST', body: JSON.stringify(pedido) }, codigo);

export const listarEvolucaoApi = (id: string) =>
  chamar<PontoEvolucao[]>(`/${encodeURIComponent(id)}/historico`);
