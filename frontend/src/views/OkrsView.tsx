import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw, Target, X } from 'lucide-react';
import {
  ApiOkr,
  ApiOkrMatriz,
  OkrStatusApi,
  getConfiguredApiBase,
  getOkrs,
  getOkrsMatriz,
} from '../services/api';

type AbaOkrs = 'matriz' | 'lista';

const STATUS_LABELS: Record<OkrStatusApi, { label: string; className: string }> = {
  PLANEJADO: { label: 'Planejado', className: 'text-slate-700' },
  EM_ANDAMENTO: { label: 'Em andamento', className: 'text-teal-800' },
  CONCLUIDO: { label: 'Concluído', className: 'text-emerald-700' },
};

function formatarNumeroKr(valor: number | null, unidade: string | null): string {
  if (valor === null) return '—';
  const formatado = valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return unidade ? `${formatado} ${unidade}` : formatado;
}

export const OkrsView: React.FC = () => {
  const [abaAtiva, setAbaAtiva] = useState<AbaOkrs>('matriz');
  const [siglaFiltro, setSiglaFiltro] = useState<string>('');
  const [cicloFiltro, setCicloFiltro] = useState<string>('');

  const [matriz, setMatriz] = useState<ApiOkrMatriz | null>(null);
  const [okrs, setOkrs] = useState<ApiOkr[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);

  const carregarOkrs = useCallback(async () => {
    setLoading(true);
    setErroCarga(null);
    try {
      const cicloLimpo = cicloFiltro.trim() || undefined;
      const siglaLimpa = siglaFiltro.trim() || undefined;
      const [matrizRes, okrsRes] = await Promise.all([
        getOkrsMatriz(cicloLimpo),
        getOkrs({ sigla: siglaLimpa, ciclo: cicloLimpo }),
      ]);
      setMatriz(matrizRes);
      setOkrs(okrsRes);
    } catch {
      setMatriz(null);
      setOkrs([]);
      setErroCarga(
        `Não foi possível consultar os endpoints de OKRs em ${getConfiguredApiBase()}. Nenhum dado fictício foi preenchido; verifique se o backend FastAPI está ativo e tente novamente.`
      );
    } finally {
      setLoading(false);
    }
  }, [siglaFiltro, cicloFiltro]);

  useEffect(() => {
    void carregarOkrs();
  }, [carregarOkrs]);

  const secretariasMatrizFiltradas = useMemo(() => {
    if (!matriz) return [];
    if (!siglaFiltro) return matriz.secretarias;
    return matriz.secretarias.filter((sec) => sec.sigla === siglaFiltro);
  }, [matriz, siglaFiltro]);

  const opcoesSiglas = useMemo(() => matriz?.secretarias ?? [], [matriz]);
  const totalSecretarias = matriz?.totais.total_secretarias_ativas ?? 25;
  const possuiFiltroAtivo = Boolean(siglaFiltro.trim() || cicloFiltro.trim());

  const handleLimparFiltros = () => {
    setSiglaFiltro('');
    setCicloFiltro('');
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            OKRs por Secretaria
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhamento somente leitura de objetivos e resultados-chave de Joinville (IBGE
            4209102), com matriz consolidada e transparência de lacunas
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void carregarOkrs()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Atualizando...' : 'Atualizar dados'}
        </button>
      </div>

      {/* Estado de erro amigável quando a API está indisponível */}
      {!loading && erroCarga && (
        <section
          role="alert"
          className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-start gap-4"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <h2 className="text-sm font-semibold text-slate-900">
              API de OKRs indisponível no momento
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">{erroCarga}</p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => void carregarOkrs()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Tentar novamente
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Visão Consolidada (KPIs da matriz) */}
      {loading ? (
        <section
          aria-label="Carregando resumo consolidado de OKRs"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-3.5 w-32 bg-slate-200 rounded" />
              <div className="h-7 w-20 bg-slate-200 rounded" />
              <div className="h-3 w-40 bg-slate-100 rounded" />
            </div>
          ))}
        </section>
      ) : (
        matriz && (
          <section
            aria-label="Resumo consolidado de OKRs"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Secretarias Ativas</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {matriz.totais.total_secretarias_ativas}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {matriz.totais.direta} Direta · {matriz.totais.indireta} Indireta
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Unidades com OKRs</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {matriz.totais.secretarias_com_okrs}
                <span className="text-base font-normal text-slate-400">
                  {' '}
                  / {matriz.totais.total_secretarias_ativas}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {matriz.totais.cobertura_secretarias_pct.toFixed(1)}% das unidades cobertas
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">OKRs e Key Results</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {matriz.totais.total_okrs}
                <span className="text-sm font-normal text-slate-500"> OKRs</span>
              </p>
              <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                {matriz.totais.total_key_results} resultados-chave cadastrados
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Sem OKRs Cadastrados</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
                {matriz.totais.secretarias_sem_okrs}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Lacunas explícitas aguardando metas reais
              </p>
            </div>
          </section>
        )
      )}

      {/* Barra de alternância de visão e filtros simples */}
      {!erroCarga && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div
            role="tablist"
            aria-label="Alternar visualização de OKRs"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={abaAtiva === 'matriz'}
              onClick={() => setAbaAtiva('matriz')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                abaAtiva === 'matriz'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Matriz por Secretaria ({totalSecretarias})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={abaAtiva === 'lista'}
              onClick={() => setAbaAtiva('lista')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                abaAtiva === 'lista'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lista de OKRs e Key Results ({okrs.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filtrar por sigla da secretaria"
              value={siglaFiltro}
              onChange={(e) => setSiglaFiltro(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-600"
            >
              <option value="">Todas as secretarias ({totalSecretarias})</option>
              {opcoesSiglas.map((sec) => (
                <option key={sec.id} value={sec.sigla}>
                  {sec.sigla} · {sec.nome}
                </option>
              ))}
            </select>

            <div className="relative w-44">
              <input
                type="text"
                aria-label="Filtrar por ciclo de referência"
                value={cicloFiltro}
                onChange={(e) => setCicloFiltro(e.target.value)}
                placeholder="Ciclo (ex.: 2026)"
                maxLength={32}
                className="w-full pl-3 pr-7 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
              />
              {cicloFiltro && (
                <button
                  type="button"
                  aria-label="Limpar ciclo"
                  onClick={() => setCicloFiltro('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {possuiFiltroAtivo && (
              <button
                type="button"
                onClick={handleLimparFiltros}
                className="px-2.5 py-2 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </section>
      )}

      {/* Conteúdo principal: Matriz ou Lista */}
      {!erroCarga && abaAtiva === 'matriz' && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Matriz Consolidada de OKRs por Secretaria
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {matriz
                  ? `${matriz.totais.direta} Administração Direta · ${matriz.totais.indireta} Administração Indireta · Clique em uma unidade para ver seus OKRs`
                  : 'Carregando matriz organizacional...'}
              </p>
            </div>
            {cicloFiltro.trim() && (
              <span className="text-xs font-mono text-slate-600">
                Ciclo filtrado: {cicloFiltro.trim()}
              </span>
            )}
          </div>

          {loading ? (
            <div className="divide-y divide-slate-100">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="px-6 py-3.5 flex items-center justify-between animate-pulse"
                >
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-24 bg-slate-200 rounded" />
                    <div className="h-3 w-56 bg-slate-100 rounded" />
                  </div>
                  <div className="h-4 w-36 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-6 pr-4">Sigla e Secretaria</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4 text-right">OKRs</th>
                    <th className="py-3 px-4 text-right">KRs</th>
                    <th className="py-3 pl-4 pr-6">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {secretariasMatrizFiltradas.map((sec) => {
                    const isSitec = sec.sigla === 'SITEC';
                    return (
                      <tr
                        key={sec.id}
                        onClick={() => {
                          setSiglaFiltro(sec.sigla);
                          setAbaAtiva('lista');
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSitec
                            ? 'bg-teal-50/35 hover:bg-teal-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pl-6 pr-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`font-mono font-bold ${
                                isSitec ? 'text-teal-800' : 'text-slate-900'
                              }`}
                            >
                              {sec.sigla}
                            </span>
                            {isSitec && (
                              <span className="text-[11px] font-medium text-teal-700">
                                · Unidade de referência
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 mt-0.5">{sec.nome}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                          {sec.tipo === 'DIRETA' ? 'Direta' : 'Indireta'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {sec.total_okrs}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {sec.total_key_results}
                        </td>
                        <td className="py-3 pl-4 pr-6 whitespace-nowrap">
                          {sec.total_okrs === 0 ? (
                            <span className="text-amber-700 font-medium">
                              Sem OKRs cadastrados — lacuna mapeada
                            </span>
                          ) : (
                            <span className="text-teal-800 font-medium tabular-nums">
                              {sec.okrs_por_status.EM_ANDAMENTO > 0 &&
                                `${sec.okrs_por_status.EM_ANDAMENTO} em andamento`}
                              {sec.okrs_por_status.EM_ANDAMENTO > 0 &&
                                sec.okrs_por_status.PLANEJADO > 0 &&
                                ' · '}
                              {sec.okrs_por_status.PLANEJADO > 0 &&
                                `${sec.okrs_por_status.PLANEJADO} planejado(s)`}
                              {(sec.okrs_por_status.EM_ANDAMENTO > 0 ||
                                sec.okrs_por_status.PLANEJADO > 0) &&
                                sec.okrs_por_status.CONCLUIDO > 0 &&
                                ' · '}
                              {sec.okrs_por_status.CONCLUIDO > 0 &&
                                `${sec.okrs_por_status.CONCLUIDO} concluído(s)`}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Visão Lista de OKRs e Key Results */}
      {!erroCarga && abaAtiva === 'lista' && (
        <section className="space-y-4">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
              <div className="h-4 w-48 bg-slate-200 rounded" />
              <div className="h-20 bg-slate-100 rounded-lg" />
            </div>
          ) : okrs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center space-y-3">
              <Target className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-slate-900">
                  Nenhum OKR cadastrado ainda para este filtro — aguardando cadastro de metas reais
                </h2>
                <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                  A base de OKRs é mantida vazia até a inserção de metas oficiais das secretarias de
                  Joinville, evitando qualquer dado fictício ou estimativa artificial.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {possuiFiltroAtivo && (
                  <button
                    type="button"
                    onClick={handleLimparFiltros}
                    className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Limpar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAbaAtiva('matriz')}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Ver matriz das {totalSecretarias} secretarias
                </button>
              </div>
            </div>
          ) : (
            okrs.map((okr) => {
              const statusInfo = STATUS_LABELS[okr.status] ?? {
                label: okr.status,
                className: 'text-slate-700',
              };
              return (
                <article
                  key={okr.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">
                          {okr.secretaria_sigla}
                        </span>{' '}
                        · {okr.secretaria_nome} · Ciclo{' '}
                        <span className="font-mono">{okr.ciclo_referencia}</span>
                      </p>
                      <h2 className="text-base font-semibold text-slate-900">{okr.titulo}</h2>
                      {okr.descricao && (
                        <p className="text-xs text-slate-600 leading-relaxed">{okr.descricao}</p>
                      )}
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 ${statusInfo.className}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>

                  {okr.key_results.length === 0 ? (
                    <div className="px-6 py-4 text-xs text-slate-500">
                      Nenhum resultado-chave (Key Result) vinculado a este objetivo ainda.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                            <th className="py-2.5 pl-6 pr-4">Key Result e Indicador</th>
                            <th className="py-2.5 px-4 text-right">Valor Atual</th>
                            <th className="py-2.5 px-4 text-right">Meta</th>
                            <th className="py-2.5 px-4 text-right">Safra</th>
                            <th className="py-2.5 pl-4 pr-6 text-right">Alcance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {okr.key_results.map((kr) => (
                            <tr key={kr.id}>
                              <td className="py-3 pl-6 pr-4">
                                <p className="font-medium text-slate-900">{kr.titulo}</p>
                                {kr.indicador_codigo && (
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    <span className="font-mono">{kr.indicador_codigo}</span>
                                    {kr.indicador_nome ? ` · ${kr.indicador_nome}` : ''}
                                  </p>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                                {formatarNumeroKr(kr.valor_atual, kr.unidade)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                                {formatarNumeroKr(kr.meta_valor, kr.unidade)}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                {kr.safra_referencia ?? '—'}
                              </td>
                              <td className="py-3 pl-4 pr-6 text-right font-mono font-semibold tabular-nums text-teal-800 whitespace-nowrap">
                                {kr.progresso_pct !== null ? `${kr.progresso_pct.toFixed(1)}%` : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}
    </div>
  );
};
