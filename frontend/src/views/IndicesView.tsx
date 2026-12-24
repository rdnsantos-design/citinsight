import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Layers,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  ApiIndicadorSobreposicao,
  ApiIndicesCatalogoResponse,
  IndiceEscopoApi,
  IndiceTorreApi,
  getIndicesCatalogo,
} from '../services/api';
import { IpsBrasilPanel } from '../components/indices/IpsBrasilPanel';
import { IegmBrasilPanel } from '../components/indices/IegmBrasilPanel';
import { CscRankingPanel } from '../components/indices/CscRankingPanel';
import { MatrizUnificadaPanel } from '../components/indices/MatrizUnificadaPanel';
import { ImportadorCsvPanel } from '../components/indices/ImportadorCsvPanel';
import { getIndiceLabel } from '../utils/indiceLabels';

export type AbaIndices = 'ips' | 'csc' | 'iegm' | 'matriz' | 'importar';

interface IndicesViewProps {
  initialTab?: AbaIndices;
}

const ESCOPO_LABEL: Record<IndiceEscopoApi, string> = {
  GLOBAL: 'Global',
  NACIONAL: 'Nacional',
  ESTADUAL: 'Estadual',
};

const TORRE_LABEL: Record<IndiceTorreApi, string> = {
  TORRE_1: 'Torre 1 — Serviços Urbanos',
  TORRE_2: 'Torre 2 — Tecnologia',
};

const TORRE_CURTA: Record<IndiceTorreApi, string> = {
  TORRE_1: 'Torre 1',
  TORRE_2: 'Torre 2',
};

function estiloSeloIndice(escopo: IndiceEscopoApi, ativo: boolean): string {
  if (ativo) {
    return 'bg-teal-700 text-white border-teal-700';
  }
  if (escopo === 'GLOBAL') {
    return 'bg-teal-50/70 text-teal-900 border-teal-200 hover:border-teal-400';
  }
  if (escopo === 'ESTADUAL') {
    return 'bg-amber-50/80 text-amber-900 border-amber-200 hover:border-amber-400';
  }
  return 'bg-slate-50 text-slate-800 border-slate-200 hover:border-slate-400';
}

export const IndicesView: React.FC<IndicesViewProps> = ({ initialTab = 'ips' }) => {
  const [abaAtiva, setAbaAtiva] = useState<AbaIndices>(initialTab);
  const [subAbaMatriz, setSubAbaMatriz] = useState<'unificada' | 'catalogo'>('unificada');
  const [data, setData] = useState<ApiIndicesCatalogoResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [indiceSelecionado, setIndiceSelecionado] = useState<string>('TODOS');
  const [torreSelecionada, setTorreSelecionada] = useState<'TODAS' | IndiceTorreApi>('TODAS');
  const [pastaSelecionada, setPastaSelecionada] = useState<string>('TODAS');
  const [busca, setBusca] = useState('');

  const carregarDados = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await getIndicesCatalogo();
      setData(resp);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível consultar a API.';
      setError(msg);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setAbaAtiva(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (abaAtiva === 'matriz' && subAbaMatriz === 'catalogo' && !data && !error) {
      void carregarDados();
    }
  }, [abaAtiva, subAbaMatriz, data, error, carregarDados]);

  const contagemEscopos = useMemo(() => {
    const base = { GLOBAL: 0, NACIONAL: 0, ESTADUAL: 0 };
    if (!data) return base;
    for (const idx of data.indices) {
      base[idx.escopo] = (base[idx.escopo] ?? 0) + 1;
    }
    return base;
  }, [data]);

  const pastasDisponiveis = useMemo<string[]>(() => {
    if (!data) return [];
    if (data.pastas_disponiveis && data.pastas_disponiveis.length > 0) {
      return data.pastas_disponiveis;
    }
    const set = new Set<string>();
    for (const ind of data.indicadores) {
      if (ind.pasta_principal_sigla) set.add(ind.pasta_principal_sigla);
      for (const corr of ind.pastas_corresponsaveis ?? []) {
        set.add(corr);
      }
    }
    return Array.from(set).sort((a, b) => {
      if (a === 'SITEC') return -1;
      if (b === 'SITEC') return 1;
      return a.localeCompare(b);
    });
  }, [data]);

  const indicadoresFiltrados = useMemo<ApiIndicadorSobreposicao[]>(() => {
    if (!data) return [];
    const termo = busca.trim().toLowerCase();
    return data.indicadores.filter((ind) => {
      if (indiceSelecionado !== 'TODOS' && !ind.indices.includes(indiceSelecionado)) {
        return false;
      }
      if (torreSelecionada !== 'TODAS' && ind.torre !== torreSelecionada) {
        return false;
      }
      if (pastaSelecionada !== 'TODAS') {
        const ehPrincipal = ind.pasta_principal_sigla === pastaSelecionada;
        const ehCorresponsavel = (ind.pastas_corresponsaveis ?? []).includes(pastaSelecionada);
        if (!ehPrincipal && !ehCorresponsavel) {
          return false;
        }
      }
      if (!termo) return true;
      return (
        ind.indicador_nome.toLowerCase().includes(termo) ||
        ind.indicador_codigo.toLowerCase().includes(termo) ||
        ind.eixo.toLowerCase().includes(termo) ||
        ind.fonte_oficial.toLowerCase().includes(termo) ||
        (ind.pasta_principal_sigla?.toLowerCase().includes(termo) ?? false) ||
        (ind.pastas_corresponsaveis ?? []).some((p) => p.toLowerCase().includes(termo)) ||
        ind.indices.some((cod) => cod.toLowerCase().includes(termo))
      );
    });
  }, [data, indiceSelecionado, torreSelecionada, pastaSelecionada, busca]);

  const indiceAtivoMeta = useMemo(() => {
    if (!data || indiceSelecionado === 'TODOS') return null;
    return data.indices.find((i) => i.codigo === indiceSelecionado) ?? null;
  }, [data, indiceSelecionado]);

  const temFiltroAtivo =
    indiceSelecionado !== 'TODOS' ||
    torreSelecionada !== 'TODAS' ||
    pastaSelecionada !== 'TODAS' ||
    busca.trim().length > 0;

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Rankings e Temas em Comum
          </h1>
          <p className="text-sm text-slate-600 max-w-3xl">
            Dados oficiais incorporados do IPS Brasil (2024–2026), Ranking Connected Smart Cities
            (2024 &amp; 2026) e IEGM Brasil (2022–2025), integrados à matriz unificada de
            sobreposição por fonte e Pasta e ao validador local de CSVs para Joinville (IBGE
            4209102).
          </p>
        </div>

        {abaAtiva === 'matriz' && subAbaMatriz === 'catalogo' && (
          <button
            type="button"
            onClick={() => void carregarDados()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        )}
      </div>

      {/* Navegação segmentada entre painéis de índices */}
      <div className="border-b border-slate-200 pb-4">
        <div
          role="tablist"
          aria-label="Seções do módulo de Índices"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {(
            [
              {
                id: 'ips',
                label: getIndiceLabel('ips').tituloLeigo,
                sub: getIndiceLabel('ips').siglaSubtitulo,
              },
              {
                id: 'csc',
                label: getIndiceLabel('csc').tituloLeigo,
                sub: getIndiceLabel('csc').siglaSubtitulo,
              },
              {
                id: 'iegm',
                label: getIndiceLabel('iegm').tituloLeigo,
                sub: getIndiceLabel('iegm').siglaSubtitulo,
              },
              { id: 'matriz', label: 'Matriz Unificada', sub: null },
              { id: 'importar', label: 'Importar CSV', sub: null },
            ] as const
          ).map((aba) => {
            const ativa = abaAtiva === aba.id;
            return (
              <button
                key={aba.id}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => setAbaAtiva(aba.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  ativa
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{aba.label}</span>
                {aba.sub && (
                  <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                    {aba.sub}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {abaAtiva === 'ips' && <IpsBrasilPanel />}
      {abaAtiva === 'csc' && <CscRankingPanel />}
      {abaAtiva === 'iegm' && <IegmBrasilPanel />}
      {abaAtiva === 'importar' && <ImportadorCsvPanel />}

      {abaAtiva === 'matriz' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Visões da matriz de sobreposição"
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'unificada', label: 'Matriz Unificada (IPS × IEGM × CSC)' },
                  { id: 'catalogo', label: 'Catálogo Canônico (7 Índices · API)' },
                ] as const
              ).map((sub) => {
                const ativa = subAbaMatriz === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={ativa}
                    onClick={() => setSubAbaMatriz(sub.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      ativa
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          </div>

          {subAbaMatriz === 'unificada' && <MatrizUnificadaPanel />}

          {subAbaMatriz === 'catalogo' && (
            <>
          {/* Estado de carregamento */}
      {loading && !data && (
        <div className="space-y-6" aria-busy="true" aria-label="Carregando catálogo de índices">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse space-y-3"
              >
                <div className="h-3 w-24 bg-slate-200 rounded" />
                <div className="h-7 w-16 bg-slate-200 rounded" />
                <div className="h-3 w-40 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse space-y-3">
            <div className="h-4 w-56 bg-slate-200 rounded" />
            <div className="h-10 w-full bg-slate-100 rounded" />
            <div className="h-10 w-full bg-slate-100 rounded" />
            <div className="h-10 w-full bg-slate-100 rounded" />
          </div>
        </div>
      )}

      {/* Aviso amigável quando a API está offline (sem inventar scores fictícios) */}
      {!loading && error && (
        <div
          role="alert"
          className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900">
                API do catálogo de índices indisponível no momento
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                Não foi possível carregar <span className="font-mono">/api/v1/indices</span> ({error}
                ). Para preservar a integridade metodológica do CitInsight, nenhum score, ranking ou
                vínculo fictício é fabricado offline.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void carregarDados()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tentar novamente
          </button>
        </div>
      )}

      {/* Conteúdo principal quando carregado */}
      {data && (
        <>
          {/* 4 Cards Executivos no Topo */}
          <section aria-label="Resumo quantitativo dos 7 índices e sobreposição">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Índices Oficiais</p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.total_indices}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  {contagemEscopos.GLOBAL} Globais · {contagemEscopos.NACIONAL} Nacionais ·{' '}
                  {contagemEscopos.ESTADUAL} Estadual
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Vínculos Brutos</p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.total_vinculos_brutos}
                </p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Soma de exigências mapeadas nos {data.total_indices} índices
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Indicadores Únicos</p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                  {data.total_indicadores_unicos}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  {data.resumo_por_torre.TORRE_1?.indicadores_unicos ?? 0} Torre 1 ·{' '}
                  {data.resumo_por_torre.TORRE_2?.indicadores_unicos ?? 0} Torre 2
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Sobreposições (2+ índices)</p>
                <p className="mt-2 font-display text-3xl font-bold text-teal-800 tabular-nums">
                  {data.total_sobrepostos}
                  <span className="text-base font-normal text-slate-400">
                    /{data.total_indicadores_unicos}
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  Redução de coleta: {data.reducao_coleta_pct.toFixed(1)}% ({data.total_vinculos_brutos}{' '}
                  → {data.total_indicadores_unicos})
                </p>
              </div>
            </div>
          </section>

          {/* Visão dos 7 Índices Oficiais (seleção interativa) */}
          <section aria-label="Catálogo dos 7 índices oficiais" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Os 7 Índices Oficiais do CitInsight
              </h2>
              <p className="text-xs text-slate-500">
                Clique em um índice para filtrar seus indicadores canônicos na matriz abaixo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.indices.map((idx) => {
                const selecionado = indiceSelecionado === idx.codigo;
                return (
                  <button
                    key={idx.codigo}
                    type="button"
                    onClick={() =>
                      setIndiceSelecionado((atual) => (atual === idx.codigo ? 'TODOS' : idx.codigo))
                    }
                    aria-pressed={selecionado}
                    className={`text-left rounded-xl border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      selecionado
                        ? 'bg-teal-50/70 border-teal-600'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {idx.codigo}
                      </span>
                      <span className="text-xs text-slate-500">{ESCOPO_LABEL[idx.escopo]}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-900 truncate">{idx.nome}</p>
                    {idx.descricao && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {idx.descricao}
                      </p>
                    )}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {idx.total_indicadores} indicadores
                      </span>
                      <span className="text-slate-500">
                        {idx.total_torre_1} T1 · {idx.total_torre_2} T2
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Barra de Filtros + Tabela de Sobreposição */}
          <section
            aria-label="Matriz de sobreposição de indicadores"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="p-5 border-b border-slate-200 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Mapa de Sobreposição dos Indicadores Canônicos
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {indiceAtivoMeta
                      ? `Filtrado por ${indiceAtivoMeta.codigo} (${indiceAtivoMeta.nome_completo}) — exibindo todos os índices que cada indicador alimenta.`
                      : 'Ordenado do maior para o menor número de índices alimentados simultaneamente.'}
                  </p>
                </div>

                {/* Busca textual e filtro por Pasta */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
                  {pastasDisponiveis.length > 0 && (
                    <label className="flex items-center gap-2 text-xs text-slate-600 shrink-0">
                      <span className="font-medium whitespace-nowrap">Pasta</span>
                      <select
                        aria-label="Filtrar indicadores por Pasta"
                        value={pastaSelecionada}
                        onChange={(e) => setPastaSelecionada(e.target.value)}
                        className="px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
                      >
                        <option value="TODAS">Todas as Pastas</option>
                        {pastasDisponiveis.map((sigla) => (
                          <option key={sigla} value={sigla}>
                            {sigla === 'SITEC' ? 'SITEC (Ref. TI)' : sigla}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Buscar indicador, Pasta ou fonte..."
                      aria-label="Buscar indicador, Pasta, eixo ou fonte oficial"
                      className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                    />
                    {busca && (
                      <button
                        type="button"
                        onClick={() => setBusca('')}
                        aria-label="Limpar busca"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Filtros segmentados: Índice e Torre */}
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="Filtrar por índice oficial"
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  <button
                    type="button"
                    onClick={() => setIndiceSelecionado('TODOS')}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      indiceSelecionado === 'TODOS'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Todos ({data.total_indices})
                  </button>
                  {data.indices.map((idx) => (
                    <button
                      key={idx.codigo}
                      type="button"
                      onClick={() => setIndiceSelecionado(idx.codigo)}
                      className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        indiceSelecionado === idx.codigo
                          ? 'bg-white text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {idx.codigo}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="Filtrar por torre"
                  className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start xl:self-auto"
                >
                  {(
                    [
                      { id: 'TODAS', label: 'Todas as Torres' },
                      { id: 'TORRE_1', label: TORRE_LABEL.TORRE_1 },
                      { id: 'TORRE_2', label: TORRE_LABEL.TORRE_2 },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTorreSelecionada(opt.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        torreSelecionada === opt.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Tabela */}
            {indicadoresFiltrados.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Layers className="w-6 h-6 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  Nenhum indicador encontrado para os filtros aplicados.
                </p>
                {temFiltroAtivo && (
                  <button
                    type="button"
                    onClick={() => {
                      setIndiceSelecionado('TODOS');
                      setTorreSelecionada('TODAS');
                      setPastaSelecionada('TODAS');
                      setBusca('');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 pl-5 pr-3">Indicador Canônico</th>
                      <th className="py-3 px-3">Pasta Principal e Corresponsáveis</th>
                      <th className="py-3 px-3">Torre e Eixo</th>
                      <th className="py-3 px-3">Fonte Oficial</th>
                      <th className="py-3 px-3">Índices que Alimenta</th>
                      <th className="py-3 pl-3 pr-5 text-right">Sobreposição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {indicadoresFiltrados.map((ind) => {
                      const altaSobreposicao = ind.qtd_indices >= 5;
                      const isSitecPrincipal = ind.pasta_principal_sigla === 'SITEC';
                      const pastaAtiva =
                        ind.pasta_principal_sigla !== null &&
                        pastaSelecionada === ind.pasta_principal_sigla;
                      return (
                        <tr
                          key={ind.indicador_codigo}
                          className={`transition-colors ${
                            altaSobreposicao
                              ? 'bg-teal-50/25 hover:bg-teal-50/50'
                              : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <td className="py-3.5 pl-5 pr-3 align-top">
                            <p className="text-sm font-medium text-slate-900">
                              {ind.indicador_nome}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              {ind.indicador_codigo}
                            </p>
                          </td>

                          <td className="py-3.5 px-3 align-top">
                            {ind.pasta_principal_sigla ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPastaSelecionada((atual) =>
                                        atual === ind.pasta_principal_sigla
                                          ? 'TODAS'
                                          : ind.pasta_principal_sigla ?? 'TODAS'
                                      )
                                    }
                                    title={
                                      ind.pasta_principal_nome
                                        ? `${ind.pasta_principal_sigla} — ${ind.pasta_principal_nome}`
                                        : ind.pasta_principal_sigla
                                    }
                                    className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                                      isSitecPrincipal || pastaAtiva
                                        ? 'bg-teal-700 text-white border-teal-700 hover:bg-teal-800'
                                        : 'bg-slate-100 text-slate-900 border-slate-200 hover:border-slate-400'
                                    }`}
                                  >
                                    {ind.pasta_principal_sigla}
                                  </button>
                                  {isSitecPrincipal && (
                                    <span className="text-[11px] font-medium text-teal-800 whitespace-nowrap">
                                      Ref. TI
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-500 leading-snug">
                                  {ind.pastas_corresponsaveis &&
                                  ind.pastas_corresponsaveis.length > 0 ? (
                                    <>
                                      Corresp.:{' '}
                                      <span className="font-mono text-slate-700">
                                        {ind.pastas_corresponsaveis.join(' · ')}
                                      </span>
                                    </>
                                  ) : (
                                    'Sem corresponsáveis'
                                  )}
                                </p>
                              </div>
                            ) : (
                              <span className="text-slate-400">Sem atribuição</span>
                            )}
                          </td>

                          <td className="py-3.5 px-3 align-top whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-xs text-slate-700">
                              <span className="font-medium text-slate-900">
                                {TORRE_CURTA[ind.torre]}
                              </span>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="text-slate-600">{ind.eixo}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 align-top text-slate-700 max-w-xs">
                            {ind.fonte_oficial}
                          </td>

                          <td className="py-3.5 px-3 align-top">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {ind.vinculos.map((vinc) => {
                                const isAtivo = indiceSelecionado === vinc.indice_codigo;
                                const pesoTexto =
                                  vinc.peso !== null ? ` · Peso ${vinc.peso.toFixed(1)}` : '';
                                return (
                                  <button
                                    key={vinc.indice_codigo}
                                    type="button"
                                    onClick={() =>
                                      setIndiceSelecionado((atual) =>
                                        atual === vinc.indice_codigo ? 'TODOS' : vinc.indice_codigo
                                      )
                                    }
                                    title={`${vinc.indice_nome} (${ESCOPO_LABEL[vinc.escopo]})${pesoTexto}`}
                                    className={`px-2 py-0.5 text-[11px] font-mono font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${estiloSeloIndice(
                                      vinc.escopo,
                                      isAtivo
                                    )}`}
                                  >
                                    {vinc.indice_codigo}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                            <p
                              className={`font-mono text-sm font-semibold tabular-nums ${
                                altaSobreposicao ? 'text-teal-800' : 'text-slate-900'
                              }`}
                            >
                              {ind.qtd_indices}
                              <span className="text-xs font-normal text-slate-400">
                                /{data.total_indices}
                              </span>
                            </p>
                            <p
                              className={`mt-0.5 text-[11px] ${
                                altaSobreposicao
                                  ? 'font-semibold text-teal-800'
                                  : ind.sobreposto
                                  ? 'text-slate-600'
                                  : 'text-slate-400'
                              }`}
                            >
                              {altaSobreposicao
                                ? 'Alta sobreposição'
                                : ind.sobreposto
                                ? 'Sobreposição'
                                : 'Índice único'}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
              <span className="tabular-nums">
                Exibindo {indicadoresFiltrados.length} de {data.total_indicadores_unicos}{' '}
                indicadores canônicos.
              </span>
              <span>
                Catálogo estrutural somente leitura · notas e posições de Joinville nos 7 índices
                serão exibidas apenas a partir de apurações oficiais validadas.
              </span>
            </div>
          </section>
        </>
      )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
