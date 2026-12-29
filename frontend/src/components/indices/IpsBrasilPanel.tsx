import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  FileSpreadsheet,
  Search,
  X,
} from 'lucide-react';
import {
  ApiIpsRankingResponse,
  ApiIpsResumoResponse,
  IPS_PARES_BENCHMARK,
  IpsRecorteRanking,
  getIpsPlanilhaRanking,
  getIpsPlanilhaResumo,
} from '../../services/api';
import { SeloDesatualizado } from '../dados/DadoDesatualizado';

function fmtNum(valor: number | null | undefined, casas = 2): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function fmtInt(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return Math.round(valor).toLocaleString('pt-BR');
}

function fmtIndicadorValor(valor: number | null | undefined, unidade: string): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  const casas = unidade.includes('R$') ? 0 : Math.abs(valor) >= 100 ? 1 : 2;
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function fmtDelta(delta: number | null | undefined, casas = 2): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) return '—';
  const sinal = delta > 0 ? '+' : '';
  return `${sinal}${delta.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })}`;
}

function classeDeltaPolaridade(
  delta: number | null | undefined,
  polaridade: 'maior_melhor' | 'menor_melhor' = 'maior_melhor'
): string {
  if (delta === null || delta === undefined || delta === 0) return 'text-slate-500';
  const melhorou = polaridade === 'maior_melhor' ? delta > 0 : delta < 0;
  return melhorou ? 'text-emerald-700' : 'text-rose-700';
}

function fmtTamanhoKb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}

const RECORTE_LABELS: Record<IpsRecorteRanking, string> = {
  porte_500k_1m: 'Porte 500k–1M',
  santa_catarina: 'Santa Catarina',
  top_brasil: 'Top Brasil',
};

export const IpsBrasilPanel: React.FC = () => {
  const [ano, setAno] = useState<number>(2026);
  const [compararCom, setCompararCom] = useState<string>('');
  const [recorteRanking, setRecorteRanking] = useState<IpsRecorteRanking>('porte_500k_1m');
  const [buscaRanking, setBuscaRanking] = useState<string>('');

  const [resumo, setResumo] = useState<ApiIpsResumoResponse | null>(null);
  const [ranking, setRanking] = useState<ApiIpsRankingResponse | null>(null);
  const [loadingResumo, setLoadingResumo] = useState<boolean>(true);
  const [loadingRanking, setLoadingRanking] = useState<boolean>(true);

  const [buscaInd, setBuscaInd] = useState<string>('');
  const [filtroDimensao, setFiltroDimensao] = useState<string>('TODAS');
  const [filtroPasta, setFiltroPasta] = useState<string>('TODAS');
  const [filtroSobreposicao, setFiltroSobreposicao] = useState<'todos' | 'sobrepostos' | 'exclusivos'>('todos');
  const [incluirHistorico2024, setIncluirHistorico2024] = useState<boolean>(false);

  useEffect(() => {
    let cancelado = false;
    setLoadingResumo(true);
    void getIpsPlanilhaResumo({ ano, compararCom: compararCom || undefined })
      .then((resp) => {
        if (!cancelado) {
          setResumo(resp.data);
        }
      })
      .finally(() => {
        if (!cancelado) setLoadingResumo(false);
      });
    return () => {
      cancelado = true;
    };
  }, [ano, compararCom]);

  useEffect(() => {
    let cancelado = false;
    setLoadingRanking(true);
    void getIpsPlanilhaRanking({
      ano,
      recorte: recorteRanking,
      busca: buscaRanking || undefined,
    })
      .then((resp) => {
        if (!cancelado) {
          setRanking(resp.data);
        }
      })
      .finally(() => {
        if (!cancelado) setLoadingRanking(false);
      });
    return () => {
      cancelado = true;
    };
  }, [ano, recorteRanking, buscaRanking]);

  const pastasDisponiveis = useMemo<string[]>(() => {
    if (!resumo) return [];
    const set = new Set<string>();
    for (const ind of resumo.indicadores) {
      if (ind.pasta_principal) set.add(ind.pasta_principal);
      for (const corr of ind.pastas_corresponsaveis) {
        set.add(corr);
      }
    }
    return Array.from(set).sort((a, b) => {
      if (a === 'SITEC') return -1;
      if (b === 'SITEC') return 1;
      return a.localeCompare(b);
    });
  }, [resumo]);

  const dimensoesUnicas = useMemo<string[]>(() => {
    if (!resumo) return [];
    return resumo.dimensoes.map((d) => d.nome);
  }, [resumo]);

  const opcoesPares = useMemo<string[]>(() => {
    const lista = [...IPS_PARES_BENCHMARK];
    if (compararCom && !lista.includes(compararCom)) {
      lista.unshift(compararCom);
    }
    return lista;
  }, [compararCom]);

  const indicadoresFiltrados = useMemo(() => {
    if (!resumo) return [];
    const termo = buscaInd
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    return resumo.indicadores.filter((ind) => {
      if (!incluirHistorico2024 && !ind.ativo_2026) return false;
      if (filtroDimensao !== 'TODAS' && ind.dimensao !== filtroDimensao) return false;
      if (filtroPasta !== 'TODAS') {
        const ehPrincipal = ind.pasta_principal === filtroPasta;
        const ehCorr = ind.pastas_corresponsaveis.includes(filtroPasta);
        if (!ehPrincipal && !ehCorr) return false;
      }
      if (filtroSobreposicao === 'sobrepostos' && ind.sobreposicao_indices.length === 0) {
        return false;
      }
      if (filtroSobreposicao === 'exclusivos' && ind.sobreposicao_indices.length > 0) {
        return false;
      }
      if (!termo) return true;
      const texto = [
        ind.nome,
        ind.componente,
        ind.dimensao,
        ind.pasta_principal,
        ...ind.pastas_corresponsaveis,
        ...ind.sobreposicao_indices,
      ]
        .join(' ')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return texto.includes(termo);
    });
  }, [resumo, incluirHistorico2024, filtroDimensao, filtroPasta, filtroSobreposicao, buscaInd]);

  const evolucaoAtual = useMemo(() => {
    if (!resumo) return null;
    return resumo.evolucao_edicoes.find((e) => e.ano === ano) ?? null;
  }, [resumo, ano]);

  const duplicadosIgnorados = useMemo(() => {
    if (!resumo) return 0;
    return resumo.auditoria_arquivos.filter((a) => a.status === 'duplicado_ignorado').length;
  }, [resumo]);

  const temFiltroIndAtivo =
    buscaInd.trim().length > 0 ||
    filtroDimensao !== 'TODAS' ||
    filtroPasta !== 'TODAS' ||
    filtroSobreposicao !== 'todos' ||
    incluirHistorico2024;

  if (loadingResumo && !resumo) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Carregando dados do IPS Brasil">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse space-y-3">
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-20 bg-slate-200 rounded" />
              <div className="h-3 w-40 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!resumo) return null;

  const foco = resumo.municipio_foco;
  const peer = resumo.comparacao_cidade;

  return (
    <div className="space-y-8">
      {/* Barra de controles da edição e cidade de comparação */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-900">IPS Brasil · Imazon / Social Progress Imperative</span>
            <span aria-hidden="true">·</span>
            <span>{resumo.anos_disponiveis.length} edições oficiais ({resumo.anos_disponiveis.join('–')})</span>
            <span aria-hidden="true">·</span>
            <span>{fmtInt(foco.rankings.brasil.total)} municípios</span>
            <span aria-hidden="true">·</span>
            <span>{resumo.resumo_catalogo.total_ativos_2026} indicadores ativos</span>
            {duplicadosIgnorados > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{duplicadosIgnorados} duplicado de 2025 ignorado via SHA-256</span>
              </>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Município foco: <strong className="font-semibold text-slate-800">{foco.municipio}/{foco.uf}</strong> ·
            População {fmtInt(foco.populacao)} hab · PIB per capita R$ {fmtInt(foco.pib_per_capita)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Seletor segmentado de edição */}
          <div
            role="group"
            aria-label="Edição do IPS Brasil"
            className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200"
          >
            {resumo.anos_disponiveis.map((edicao) => {
              const ativo = ano === edicao;
              return (
                <button
                  key={edicao}
                  type="button"
                  onClick={() => setAno(edicao)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    ativo
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {edicao}
                </button>
              );
            })}
          </div>

          {/* Comparação com cidade par */}
          <div className="flex items-center gap-2 max-w-full">
            <label htmlFor="ips-peer-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Comparar com
            </label>
            <select
              id="ips-peer-select"
              value={compararCom}
              onChange={(e) => setCompararCom(e.target.value)}
              className="h-9 pl-3 pr-8 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="">Sem comparação</option>
              {opcoesPares.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {compararCom && (
              <button
                type="button"
                onClick={() => setCompararCom('')}
                aria-label="Limpar cidade de comparação"
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 KPIs Executivos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Score IPS Joinville ({ano})
          </p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {fmtNum(foco.ips_score)}
            </span>
            {evolucaoAtual?.delta_desde_primeira !== null && evolucaoAtual?.delta_desde_primeira !== undefined && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${classeDeltaPolaridade(
                  evolucaoAtual.delta_desde_primeira
                )}`}
              >
                {evolucaoAtual.delta_desde_primeira >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {fmtDelta(evolucaoAtual.delta_desde_primeira)} vs 2024
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {evolucaoAtual?.delta_anterior !== null && evolucaoAtual?.delta_anterior !== undefined
              ? `Variação anual: ${fmtDelta(evolucaoAtual.delta_anterior)} pts`
              : 'Primeira edição da série oficial (2024)'}
            {peer && peer.ips_score !== null ? ` · ${peer.municipio}: ${fmtNum(peer.ips_score)}` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Ranking Brasil
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-teal-800 tabular-nums">
              #{foco.rankings.brasil.posicao ?? '—'}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              / {fmtInt(foco.rankings.brasil.total)}
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {foco.rankings.brasil.posicao
              ? `Top ${((foco.rankings.brasil.posicao / foco.rankings.brasil.total) * 100).toFixed(2).replace('.', ',')}% do país`
              : 'Posição oficial nacional'}
            {peer?.rankings.brasil.posicao ? ` · ${peer.municipio}: #${peer.rankings.brasil.posicao}` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Ranking Santa Catarina
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              #{foco.rankings.uf.posicao ?? '—'}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              / {fmtInt(foco.rankings.uf.total)} mun. SC
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Entre todos os municípios catarinenses
            {peer?.uf === 'SC' && peer.rankings.uf.posicao ? ` · ${peer.municipio}: #${peer.rankings.uf.posicao}` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Ranking Porte 500k–1M
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              #{foco.rankings.porte_500k_1m.posicao ?? '—'}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              / {fmtInt(foco.rankings.porte_500k_1m.total)} cidades
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Acima de 500k hab: #{foco.rankings.porte_500k_mais.posicao ?? '—'} / {fmtInt(foco.rankings.porte_500k_mais.total)}
            {peer?.rankings.porte_500k_1m.posicao ? ` · ${peer.municipio}: #${peer.rankings.porte_500k_1m.posicao}` : ''}
          </p>
        </div>
      </div>

      {/* Evolução 2024 → 2025 → 2026 + 3 Dimensões */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Trajetória Oficial de Joinville (2024–2026)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Evolução consolidada nas 3 edições anuais do IPS Brasil.
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {resumo.evolucao_edicoes.map((ev) => {
              const selecionada = ev.ano === ano;
              return (
                <button
                  key={ev.ano}
                  type="button"
                  onClick={() => setAno(ev.ano)}
                  className={`w-full text-left py-3 px-2.5 -mx-2.5 rounded-lg flex items-center justify-between gap-4 transition-colors ${
                    selecionada ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        Edição {ev.ano}
                      </span>
                      {selecionada && (
                        <span className="text-[11px] font-semibold text-teal-800">
                          Selecionada
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 tabular-nums">
                      #{ev.rankings.brasil.posicao} Brasil · #{ev.rankings.uf.posicao} SC · #{ev.rankings.porte_500k_1m.posicao} Porte 500k–1M
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-base font-bold text-slate-900 tabular-nums">
                      {fmtNum(ev.ips_score)}
                    </p>
                    <p className={`text-xs font-medium tabular-nums ${classeDeltaPolaridade(ev.delta_anterior)}`}>
                      {ev.delta_anterior !== null ? `${fmtDelta(ev.delta_anterior)} pts` : 'Base 2024'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                As 3 Dimensões do IPS ({ano})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparativo de Joinville com a cidade do meio entre as de porte 500k–1M{peer ? ` e ${peer.municipio}/${peer.uf}` : ''}.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {resumo.dimensoes.map((dim) => {
              const valor = dim.valor_atual ?? 0;
              const pct = Math.max(0, Math.min(100, valor));
              const pctMediana =
                dim.mediana_porte_500k_1m !== null
                  ? Math.max(0, Math.min(100, dim.mediana_porte_500k_1m))
                  : null;
              const pctPeer =
                dim.valor_comparacao !== null
                  ? Math.max(0, Math.min(100, dim.valor_comparacao))
                  : null;

              return (
                <div key={dim.codigo} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{dim.nome}</span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
                      <span className="font-bold text-slate-900">
                        Joinville {fmtNum(dim.valor_atual)}
                      </span>
                      {dim.delta_2024_atual !== null && (
                        <span className={`font-medium ${classeDeltaPolaridade(dim.delta_2024_atual)}`}>
                          {fmtDelta(dim.delta_2024_atual)} vs 2024
                        </span>
                      )}
                      <span className="text-slate-500">
                        Cidade do meio 500k–1M: {fmtNum(dim.mediana_porte_500k_1m)}
                      </span>
                      {peer && dim.valor_comparacao !== null && (
                        <span className="font-semibold text-amber-800">
                          {peer.municipio}: {fmtNum(dim.valor_comparacao)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative h-2.5 bg-slate-100 rounded-full overflow-visible">
                    <div
                      className="h-full bg-teal-700 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                    {pctMediana !== null && (
                      <div
                        title={`Cidade do meio do porte 500k–1M: ${fmtNum(dim.mediana_porte_500k_1m)}`}
                        className="absolute top-[-3px] bottom-[-3px] w-0.5 bg-slate-600"
                        style={{ left: `${pctMediana}%` }}
                      />
                    )}
                    {pctPeer !== null && (
                      <div
                        title={`${peer?.municipio}: ${fmtNum(dim.valor_comparacao)}`}
                        className="absolute top-[-4px] bottom-[-4px] w-1 bg-amber-600 rounded-full"
                        style={{ left: `${pctPeer}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Os 12 Componentes */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Desempenho nos 12 Componentes ({ano})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Escala oficial 0–100 · marcação vertical indica a cidade do meio do porte 500k–1M{peer ? ` · barra âmbar indica ${peer.municipio}/${peer.uf}` : ''}.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Ordenação por dimensão oficial IPS
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          {resumo.componentes.map((comp) => {
            const val = comp.valor_atual ?? 0;
            const pct = Math.max(0, Math.min(100, val));
            const pctMediana =
              comp.mediana_porte_500k_1m !== null
                ? Math.max(0, Math.min(100, comp.mediana_porte_500k_1m))
                : null;
            const ehLacuna = comp.valor_atual !== null && comp.valor_atual < 50;

            return (
              <div key={comp.codigo} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 sm:truncate" title={comp.nome}>
                      {comp.nome}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {comp.dimensao}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span className={`text-sm font-bold ${ehLacuna ? 'text-rose-700' : 'text-slate-900'}`}>
                      {fmtNum(comp.valor_atual)}
                    </span>
                    {comp.delta_2024_atual !== null && (
                      <span className={`ml-1.5 text-[11px] font-medium ${classeDeltaPolaridade(comp.delta_2024_atual)}`}>
                        {fmtDelta(comp.delta_2024_atual)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative h-2 bg-slate-100 rounded-full">
                  <div
                    className={`h-full rounded-full ${ehLacuna ? 'bg-rose-600' : 'bg-teal-700'}`}
                    style={{ width: `${pct}%` }}
                  />
                  {pctMediana !== null && (
                    <div
                      title={`Cidade do meio 500k–1M: ${fmtNum(comp.mediana_porte_500k_1m)}`}
                      className="absolute top-[-2px] bottom-[-2px] w-0.5 bg-slate-500"
                      style={{ left: `${pctMediana}%` }}
                    />
                  )}
                </div>

                {peer && comp.valor_comparacao !== null && (
                  <div className="relative h-1.5 bg-amber-50 rounded-full">
                    <div
                      className="h-full bg-amber-600 rounded-full"
                      style={{ width: `${Math.max(0, Math.min(100, comp.valor_comparacao))}%` }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>
                    #{comp.rank_porte_500k_1m ?? '—'}/{comp.total_porte_500k_1m} (500k–1M)
                  </span>
                  <span>
                    Med. {fmtNum(comp.mediana_porte_500k_1m)}
                    {peer && comp.valor_comparacao !== null
                      ? ` · ${peer.municipio}: ${fmtNum(comp.valor_comparacao)}`
                      : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Ranking Oficial Recortado */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Ranking Oficial Comparativo — IPS {ano}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em qualquer cidade da tabela para compará-la lado a lado com Joinville nos componentes e indicadores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Recorte do ranking"
              className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200"
            >
              {(Object.keys(RECORTE_LABELS) as IpsRecorteRanking[]).map((key) => {
                const ativo = recorteRanking === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRecorteRanking(key)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      ativo
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {RECORTE_LABELS[key]}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={buscaRanking}
                onChange={(e) => setBuscaRanking(e.target.value)}
                placeholder="Buscar município ou UF..."
                className="h-9 pl-8 pr-3 w-52 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-16">Pos.</th>
                <th className="py-3 px-4 w-20">BR</th>
                <th className="py-3 px-4">Município</th>
                <th className="py-3 px-4 text-right">População</th>
                <th className="py-3 px-4 text-right">IPS {ano}</th>
                <th className="py-3 px-4 text-right">NHB</th>
                <th className="py-3 px-4 text-right">FBE</th>
                <th className="py-3 px-4 text-right">OPO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loadingRanking && !ranking ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Carregando ranking...
                  </td>
                </tr>
              ) : ranking && ranking.itens.length > 0 ? (
                ranking.itens.map((item) => {
                  const rotulo = `${item.municipio}/${item.uf}`;
                  const ehPeerAtivo = compararCom === rotulo;
                  return (
                    <tr
                      key={`${item.municipio}-${item.uf}`}
                      onClick={() => {
                        if (!item.eh_joinville) {
                          setCompararCom(ehPeerAtivo ? '' : rotulo);
                        }
                      }}
                      className={`transition-colors ${
                        item.eh_joinville
                          ? 'bg-teal-50/70 font-semibold text-slate-900'
                          : ehPeerAtivo
                          ? 'bg-amber-50/70 cursor-pointer'
                          : 'hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <td className="py-2.5 px-4 tabular-nums font-semibold text-slate-700">
                        #{item.posicao_recorte}
                      </td>
                      <td className="py-2.5 px-4 tabular-nums text-slate-500">
                        #{item.posicao_brasil ?? '—'}
                      </td>
                      <td className="py-2.5 px-4 text-slate-900">
                        <span className={item.eh_joinville ? 'font-bold text-teal-900' : 'font-medium'}>
                          {item.municipio}
                        </span>
                        <span className="text-slate-500 ml-1">/{item.uf}</span>
                        {item.eh_joinville && (
                          <span className="ml-2 text-[11px] font-semibold text-teal-800">
                            · Município foco
                          </span>
                        )}
                        {ehPeerAtivo && !item.eh_joinville && (
                          <span className="ml-2 text-[11px] font-semibold text-amber-800">
                            · Em comparação
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-600">
                        {fmtInt(item.populacao)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold text-slate-900">
                        {fmtNum(item.ips_score)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                        {fmtNum(item.nhb)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                        {fmtNum(item.fbe)}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                        {fmtNum(item.opo)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Nenhum município encontrado para o filtro aplicado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {ranking && (
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              Exibindo {ranking.itens.length} de {fmtInt(ranking.total_recorte)} municípios neste recorte
              (universo nacional: {fmtInt(ranking.total_brasil)} municípios).
            </span>
            <span>Fonte: Planilha oficial IPS Brasil {ano}</span>
          </div>
        )}
      </section>

      {/* Matriz Completa dos 57 Indicadores Oficiais + Pastas + Sobreposição */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Matriz dos {resumo.resumo_catalogo.total_ativos_2026} Indicadores Oficiais do IPS Brasil
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {resumo.resumo_catalogo.total_sobrepostos_outros_indices} indicadores sobrepostos com os demais índices oficiais ·{' '}
                {resumo.resumo_catalogo.total_exclusivos_ips} exclusivos do IPS · vinculados às Pastas responsáveis de Joinville.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
              {resumo.resumo_catalogo.sobreposicao_por_indice.map((s) => (
                <span key={s.indice}>
                  <strong className="font-semibold text-slate-800">{s.indice}</strong> ({s.quantidade})
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={buscaInd}
                onChange={(e) => setBuscaInd(e.target.value)}
                placeholder="Buscar indicador, componente, Pasta ou índice..."
                className="h-9 pl-8 pr-3 w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <select
              aria-label="Filtrar por Dimensão"
              value={filtroDimensao}
              onChange={(e) => setFiltroDimensao(e.target.value)}
              className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="TODAS">Todas as Dimensões</option>
              {dimensoesUnicas.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por Pasta responsável"
              value={filtroPasta}
              onChange={(e) => setFiltroPasta(e.target.value)}
              className="h-9 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="TODAS">Todas as Pastas</option>
              {pastasDisponiveis.map((p) => (
                <option key={p} value={p}>
                  Pasta: {p}
                </option>
              ))}
            </select>

            <div
              role="group"
              aria-label="Filtro de sobreposição"
              className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200"
            >
              {[
                { id: 'todos' as const, label: 'Todos' },
                { id: 'sobrepostos' as const, label: `Sobrepostos (${resumo.resumo_catalogo.total_sobrepostos_outros_indices})` },
                { id: 'exclusivos' as const, label: `Exclusivos (${resumo.resumo_catalogo.total_exclusivos_ips})` },
              ].map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setFiltroSobreposicao(op.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filtroSobreposicao === op.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {op.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={incluirHistorico2024}
                onChange={(e) => setIncluirHistorico2024(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              Incluir histórico 2024 ({resumo.resumo_catalogo.total_historicos_descontinuados})
            </label>

            {temFiltroIndAtivo && (
              <button
                type="button"
                onClick={() => {
                  setBuscaInd('');
                  setFiltroDimensao('TODAS');
                  setFiltroPasta('TODAS');
                  setFiltroSobreposicao('todos');
                  setIncluirHistorico2024(false);
                }}
                className="text-xs font-medium text-teal-800 hover:underline whitespace-nowrap"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 min-w-[260px]">Indicador · Componente</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">2024</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">2025</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">2026</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Δ 24→{String(ano).slice(2)}</th>
                {peer && (
                  <th className="py-3 px-3 text-right whitespace-nowrap text-amber-800">
                    {peer.municipio} ({ano})
                  </th>
                )}
                <th className="py-3 px-3 text-right whitespace-nowrap">Cidade do meio / 20% melhores (500k–1M)</th>
                <th className="py-3 px-4 whitespace-nowrap">Pastas</th>
                <th className="py-3 px-4 whitespace-nowrap">Sobreposição</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {indicadoresFiltrados.map((ind) => (
                <tr key={ind.codigo} className="hover:bg-slate-50/70 align-top">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900 leading-snug">
                      {ind.nome}
                      {!ind.ativo_2026 && (
                        <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                          (descontinuado pós-2024)
                        </span>
                      )}
                    </p>
                    <SeloDesatualizado chave={`ips-${ind.codigo}`} />
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {ind.dimensao} · {ind.componente} · {ind.unidade} ·{' '}
                      {ind.polaridade === 'maior_melhor' ? '↑ maior melhor' : '↓ menor melhor'}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {fmtIndicadorValor(ind.valores_por_ano['2024'], ind.unidade)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    {fmtIndicadorValor(ind.valores_por_ano['2025'], ind.unidade)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-semibold text-slate-900">
                    {fmtIndicadorValor(ind.valores_por_ano['2026'], ind.unidade)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right tabular-nums font-medium ${classeDeltaPolaridade(
                      ind.delta_2024_atual,
                      ind.polaridade
                    )}`}
                  >
                    {fmtDelta(ind.delta_2024_atual)}
                  </td>
                  {peer && (
                    <td className="py-3 px-3 text-right tabular-nums font-semibold text-amber-900">
                      {fmtIndicadorValor(ind.valor_comparacao, ind.unidade)}
                    </td>
                  )}
                  <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                    <div>
                      {fmtIndicadorValor(ind.mediana_porte_500k_1m, ind.unidade)}
                      <span className="text-slate-400"> / </span>
                      <span className="text-slate-800 font-medium">
                        {fmtIndicadorValor(ind.p80_porte_500k_1m, ind.unidade)}
                      </span>
                    </div>
                    {ind.rank_porte_500k_1m !== null && (
                      <div className="text-[11px] text-slate-400">
                        #{ind.rank_porte_500k_1m}/{ind.total_porte_500k_1m}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">{ind.pasta_principal}</p>
                    {ind.pastas_corresponsaveis.length > 0 && (
                      <p className="text-[11px] text-slate-500">
                        {ind.pastas_corresponsaveis.join(' · ')}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {ind.sobreposicao_indices.length > 0 ? (
                      <p className="font-medium text-teal-800">
                        {ind.sobreposicao_indices.join(' · ')}
                      </p>
                    ) : (
                      <p className="text-slate-400">Exclusivo IPS</p>
                    )}
                  </td>
                </tr>
              ))}
              {indicadoresFiltrados.length === 0 && (
                <tr>
                  <td colSpan={peer ? 9 : 8} className="py-8 text-center text-slate-500">
                    Nenhum indicador encontrado para os filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
          <span>
            Exibindo {indicadoresFiltrados.length} de{' '}
            {incluirHistorico2024
              ? resumo.indicadores.length
              : resumo.resumo_catalogo.total_ativos_2026}{' '}
            indicadores oficiais do IPS Brasil.
          </span>
          <span>
            Todos os valores extraídos diretamente das planilhas CSV oficiais (2024–2026)
          </span>
        </div>
      </section>

      {/* Auditoria de Ingestão das 4 Planilhas CSV */}
      <details className="bg-white border border-slate-200 rounded-xl group">
        <summary className="px-5 py-4 cursor-pointer list-none flex items-center justify-between gap-4 text-xs font-semibold text-slate-700 hover:text-slate-900">
          <span className="inline-flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-teal-700" />
            Auditoria de Ingestão — {resumo.auditoria_arquivos.length} Planilhas CSV do IPS Brasil (SHA-256)
          </span>
          <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Arquivo</th>
                <th className="py-2.5 px-3">Edição</th>
                <th className="py-2.5 px-3">SHA-256</th>
                <th className="py-2.5 px-3 text-right">Tamanho</th>
                <th className="py-2.5 px-3 text-right">Linhas / Cols</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {resumo.auditoria_arquivos.map((arq) => (
                <tr key={arq.arquivo}>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-800">{arq.arquivo}</td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-700">{arq.edicao ?? '—'}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{arq.sha256_curto}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                    {fmtTamanhoKb(arq.tamanho_bytes)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                    {arq.linhas !== undefined && arq.colunas !== undefined
                      ? `${fmtInt(arq.linhas)} / ${arq.colunas} (${arq.indicadores_mapeados ?? 0} ind.)`
                      : '—'}
                  </td>
                  <td className="py-2.5 px-4">
                    {arq.status === 'incorporado' ? (
                      <span className="font-semibold text-emerald-700">Incorporado</span>
                    ) : (
                      <span className="font-semibold text-amber-800">
                        Duplicado ignorado{arq.motivo ? ` — ${arq.motivo}` : ''}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};
