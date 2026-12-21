import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Building2, RefreshCw, Search, X } from 'lucide-react';
import {
  ApiGovernancaPrefeitaOverview,
  ApiSecretariaDetalhe,
  ApiSecretariaResumo,
  SecretariaTipo,
  getConfiguredApiBase,
  getGovernancaPrefeitaOverview,
  getGovernancaSecretariaDetalhe,
  getGovernancaSecretarias,
} from '../services/api';

type FiltroTipo = 'TODAS' | SecretariaTipo;

export const GovernancaView: React.FC = () => {
  const [overview, setOverview] = useState<ApiGovernancaPrefeitaOverview | null>(null);
  const [secretarias, setSecretarias] = useState<ApiSecretariaResumo[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);

  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [busca, setBusca] = useState<string>('');

  const [siglaSelecionada, setSiglaSelecionada] = useState<string | null>(null);
  const [detalhe, setDetalhe] = useState<ApiSecretariaDetalhe | null>(null);
  const [loadingDetalhe, setLoadingDetalhe] = useState<boolean>(false);
  const [erroDetalhe, setErroDetalhe] = useState<string | null>(null);

  const carregarGovernanca = useCallback(async () => {
    setLoading(true);
    setErroCarga(null);
    try {
      const [overviewRes, secretariasRes] = await Promise.all([
        getGovernancaPrefeitaOverview(),
        getGovernancaSecretarias(),
      ]);
      setOverview(overviewRes);
      setSecretarias(secretariasRes);
    } catch {
      setOverview(null);
      setSecretarias([]);
      setErroCarga(
        `Não foi possível consultar os endpoints de governança em ${getConfiguredApiBase()}. Nenhum dado fictício foi preenchido; verifique se o backend FastAPI está ativo e tente novamente.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregarGovernanca();
  }, [carregarGovernanca]);

  const selecionarSecretaria = useCallback(async (sigla: string) => {
    setSiglaSelecionada(sigla);
    setLoadingDetalhe(true);
    setErroDetalhe(null);
    setDetalhe(null);
    try {
      const res = await getGovernancaSecretariaDetalhe(sigla);
      setDetalhe(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErroDetalhe(
        msg.includes('HTTP 404')
          ? `Secretaria "${sigla}" não encontrada no cadastro organizacional.`
          : `Não foi possível carregar os detalhes de ${sigla} na API (${getConfiguredApiBase()}).`
      );
    } finally {
      setLoadingDetalhe(false);
    }
  }, []);

  const totalTodas = overview?.totais_secretarias.total_ativas ?? secretarias.length;
  const totalDireta =
    overview?.totais_secretarias.direta ??
    secretarias.filter((s) => s.tipo === 'DIRETA').length;
  const totalIndireta =
    overview?.totais_secretarias.indireta ??
    secretarias.filter((s) => s.tipo === 'INDIRETA').length;

  const secretariasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return secretarias.filter((sec) => {
      if (filtroTipo !== 'TODAS' && sec.tipo !== filtroTipo) {
        return false;
      }
      if (!termo) return true;
      return (
        sec.sigla.toLowerCase().includes(termo) ||
        sec.nome.toLowerCase().includes(termo)
      );
    });
  }, [secretarias, filtroTipo, busca]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Governança por Secretarias
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Estrutura organizacional de Joinville (IBGE 4209102) e atribuição somente leitura de
            indicadores públicos por unidade responsável e corresponsável
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void carregarGovernanca()}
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
              API de Governança indisponível no momento
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">{erroCarga}</p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => void carregarGovernanca()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Tentar novamente
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Visão Consolidada (KPIs do prefeita-overview) */}
      {loading ? (
        <section
          aria-label="Carregando visão consolidada"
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
        overview && (
          <section
            aria-label="Visão consolidada da Prefeitura"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Secretarias Ativas</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {overview.totais_secretarias.total_ativas}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview.totais_secretarias.direta} Direta · {overview.totais_secretarias.indireta}{' '}
                Indireta
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Indicadores Mapeados</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {overview.totais_indicadores.total_mapeados_governanca}
                <span className="text-base font-normal text-slate-400">
                  {' '}
                  / {overview.totais_indicadores.total_catalogo_publico}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview.cobertura.indicadores_publicos_mapeados_pct.toFixed(1)}% do catálogo
                público
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Unidades com Vínculo</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {overview.totais_secretarias.com_indicadores_vinculados}
                <span className="text-base font-normal text-slate-400">
                  {' '}
                  / {overview.totais_secretarias.total_ativas}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview.cobertura.secretarias_com_indicadores_pct.toFixed(1)}% de cobertura
                organizacional
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Sem Indicadores Vinculados</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
                {overview.totais_secretarias.sem_indicadores_vinculados}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Lacunas explícitas aguardando atribuição
              </p>
            </div>
          </section>
        )
      )}

      {/* Barra de filtros + Busca */}
      {!erroCarga && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div
            role="group"
            aria-label="Filtrar por tipo de administração"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            <button
              type="button"
              onClick={() => setFiltroTipo('TODAS')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filtroTipo === 'TODAS'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({totalTodas})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTipo('DIRETA')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filtroTipo === 'DIRETA'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Administração Direta ({totalDireta})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTipo('INDIRETA')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filtroTipo === 'INDIRETA'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Administração Indireta ({totalIndireta})
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              aria-label="Buscar secretaria por sigla ou nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por sigla ou nome..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
            />
            {busca && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setBusca('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Grade principal: Lista das Secretarias + Painel de Detalhe */}
      {!erroCarga && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Lista/Tabela de Secretarias */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Unidades Organizacionais de Joinville
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Exibindo {secretariasFiltradas.length} de {secretarias.length} secretarias ·
                  Clique em uma unidade para consultar vínculos
                </p>
              </div>
            </div>

            {loading ? (
              <div className="divide-y divide-slate-100">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="px-5 py-3.5 flex items-center justify-between animate-pulse">
                    <div className="space-y-1.5">
                      <div className="h-3.5 w-24 bg-slate-200 rounded" />
                      <div className="h-3 w-52 bg-slate-100 rounded" />
                    </div>
                    <div className="h-4 w-16 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : secretariasFiltradas.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-medium text-slate-700">
                  Nenhuma secretaria encontrada com os filtros atuais.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipo('TODAS');
                    setBusca('');
                  }}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800"
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 pl-5 pr-3">Sigla e Unidade</th>
                      <th className="py-3 px-3">Tipo</th>
                      <th className="py-3 px-3 text-right">Resp.</th>
                      <th className="py-3 pl-3 pr-5 text-right">Corresp.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {secretariasFiltradas.map((sec) => {
                      const isSitec = sec.sigla === 'SITEC';
                      const isSelected = siglaSelecionada === sec.sigla;
                      return (
                        <tr
                          key={sec.id}
                          onClick={() => void selecionarSecretaria(sec.sigla)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-teal-50/80'
                              : isSitec
                              ? 'bg-teal-50/35 hover:bg-teal-50/70'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 pl-5 pr-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void selecionarSecretaria(sec.sigla);
                              }}
                              className="text-left w-full focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                            >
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
                              <p className="text-slate-600 mt-0.5 leading-snug">{sec.nome}</p>
                            </button>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                            {sec.tipo === 'DIRETA' ? 'Direta' : 'Indireta'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {sec.total_indicadores_responsavel}
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums text-slate-600">
                            {sec.total_indicadores_corresponsavel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Painel de Detalhe da Secretaria Selecionada */}
          <aside
            aria-label="Detalhes da secretaria selecionada"
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 lg:sticky lg:top-24 space-y-5"
          >
            {!siglaSelecionada ? (
              <div className="py-8 text-center space-y-3">
                <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Selecione uma secretaria
                  </h2>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    Clique em qualquer unidade na lista ao lado para consultar os detalhes
                    organizacionais e os indicadores vinculados via API.
                  </p>
                </div>
                {secretarias.some((s) => s.sigla === 'SITEC') && (
                  <button
                    type="button"
                    onClick={() => void selecionarSecretaria('SITEC')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100/70 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Abrir SITEC (unidade de referência)
                  </button>
                )}
              </div>
            ) : loadingDetalhe ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-5 w-28 bg-slate-200 rounded" />
                <div className="h-4 w-64 bg-slate-100 rounded" />
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="h-16 bg-slate-100 rounded-lg" />
                  <div className="h-16 bg-slate-100 rounded-lg" />
                </div>
                <div className="h-24 bg-slate-100 rounded-lg" />
              </div>
            ) : erroDetalhe ? (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">{siglaSelecionada}</h2>
                  <button
                    type="button"
                    onClick={() => setSiglaSelecionada(null)}
                    aria-label="Fechar detalhe"
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-rose-700 leading-relaxed">{erroDetalhe}</p>
                <button
                  type="button"
                  onClick={() => void selecionarSecretaria(siglaSelecionada)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tentar novamente
                </button>
              </div>
            ) : (
              detalhe && (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-bold font-mono text-slate-900">
                          {detalhe.secretaria.sigla}
                        </h2>
                        {detalhe.secretaria.sigla === 'SITEC' && (
                          <span className="text-xs font-medium text-teal-700">
                            · Unidade de referência TI
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-700 mt-0.5">
                        {detalhe.secretaria.nome}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Administração{' '}
                        {detalhe.secretaria.tipo === 'DIRETA' ? 'Direta' : 'Indireta'} · IBGE{' '}
                        <span className="font-mono">{detalhe.municipio_ibge}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSiglaSelecionada(null);
                        setDetalhe(null);
                      }}
                      aria-label="Fechar painel de detalhe"
                      className="p-1 text-slate-400 hover:text-slate-700 rounded"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Contadores da unidade */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200/80">
                      <p className="text-xs text-slate-500">Responsável principal</p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                        {detalhe.totais.responsavel_principal}
                      </p>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200/80">
                      <p className="text-xs text-slate-500">Corresponsável</p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                        {detalhe.totais.corresponsavel}
                      </p>
                    </div>
                  </div>

                  {/* Lista de indicadores vinculados ou estado de lacuna explícita */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-slate-700">
                      Indicadores vinculados ({detalhe.totais.total_vinculados})
                    </h3>

                    {detalhe.indicadores.length === 0 ? (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                        <p className="text-xs font-semibold text-slate-800">
                          Nenhum indicador vinculado ainda — lacuna mapeada
                        </p>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Esta unidade ainda não possui atribuição registrada na tabela de
                          governança. A ausência é exibida de forma transparente sem preenchimento
                          artificial.
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                        {detalhe.indicadores.map((ind) => (
                          <li key={`${ind.id}-${ind.papel}`} className="p-3.5 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900">
                                {ind.indicador_nome}
                              </p>
                              <span
                                className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                  ind.papel === 'responsavel_principal'
                                    ? 'text-teal-700'
                                    : 'text-slate-600'
                                }`}
                              >
                                {ind.papel === 'responsavel_principal'
                                  ? 'Responsável principal'
                                  : 'Corresponsável'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 font-mono">
                              {ind.indicador_codigo} · Safra {ind.safra_referencia}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Titular: {ind.secretaria_responsavel_sigla || '—'}
                              {ind.secretarias_corresponsaveis.length > 0
                                ? ` · Corresponsáveis: ${ind.secretarias_corresponsaveis.join(', ')}`
                                : ''}
                            </p>
                            {ind.observacao_metodologica && (
                              <p className="text-[11px] text-slate-600 pt-1 leading-relaxed">
                                {ind.observacao_metodologica}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )
            )}
          </aside>
        </div>
      )}

      {/* Transparência de lacunas (Prefeita Overview) */}
      {!loading && overview && overview.secretarias_sem_indicadores.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Transparência de lacunas — unidades ainda sem indicadores vinculados (
              {overview.secretarias_sem_indicadores.length})
            </h2>
            <span className="text-xs text-slate-500">
              Fonte: GET /api/v1/governanca/prefeita-overview
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed font-mono">
            {overview.secretarias_sem_indicadores.map((s) => s.sigla).join(' · ')}
          </p>
        </section>
      )}
    </div>
  );
};
