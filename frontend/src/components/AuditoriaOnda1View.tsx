import React, { useMemo, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import {
  MunicipioBenchmark,
} from '../data/citinsightData';
import { DataSourceMode } from '../hooks/useCitinsightData';
import { ApiAuditoriaOnda1, ApiMedicao } from '../services/api';
import {
  ConfiancaNivel,
  calcularEstatisticasFaixa,
  filtrarPorFaixaPopulacional,
  resolverAnosPorIndicador,
} from '../utils/benchmarkStats';
import { ConfiancaBadge } from './ConfiancaBadge';

interface AuditoriaOnda1ViewProps {
  mode: DataSourceMode;
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  auditoria: ApiAuditoriaOnda1;
  isRefreshing: boolean;
  onRefresh: () => Promise<boolean>;
  onNavigateBenchmarking: () => void;
  onNavigateEtl: () => void;
}

const POP_MIN_FAIXA = 500_000;
const POP_MAX_FAIXA = 1_000_000;

const STATUS_BASE_META: Record<
  'carregada' | 'em_coleta' | 'vazia',
  { label: string; badgeClass: string; dotClass: string }
> = {
  carregada: {
    label: 'Carregada',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600',
  },
  em_coleta: {
    label: 'Em coleta',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-600',
  },
  vazia: {
    label: 'Vazia',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-600',
  },
};

export const AuditoriaOnda1View: React.FC<AuditoriaOnda1ViewProps> = ({
  mode,
  municipios,
  medicoes,
  auditoria,
  isRefreshing,
  onRefresh,
  onNavigateBenchmarking,
  onNavigateEtl,
}) => {
  const [filtroConfianca, setFiltroConfianca] = useState<'todos' | ConfiancaNivel>('todos');

  const joinville = municipios.find((m) => m.is_principal) ?? municipios[0];
  const faixaPadrao = useMemo(
    () => filtrarPorFaixaPopulacional(municipios, POP_MIN_FAIXA, POP_MAX_FAIXA),
    [municipios]
  );
  const anosPorIndicador = useMemo(() => resolverAnosPorIndicador(medicoes), [medicoes]);

  const estatisticasIndicadores = useMemo(
    () => calcularEstatisticasFaixa(faixaPadrao, joinville, anosPorIndicador),
    [faixaPadrao, joinville, anosPorIndicador]
  );

  const resumoFepese = useMemo(() => {
    return estatisticasIndicadores.reduce(
      (acc, item) => {
        acc[item.confianca.nivel] += 1;
        return acc;
      },
      { boa: 0, parcial: 0, baixa: 0 }
    );
  }, [estatisticasIndicadores]);

  const indicadoresFiltrados = useMemo(
    () =>
      estatisticasIndicadores.filter(
        (item) => filtroConfianca === 'todos' || item.confianca.nivel === filtroConfianca
      ),
    [estatisticasIndicadores, filtroConfianca]
  );

  const origemLabel =
    auditoria.origem_auditoria === 'banco_ao_vivo' && mode === 'live'
      ? 'Auditoria direta no banco ao vivo (GET /api/v1/auditoria/onda1)'
      : 'Auditoria sobre o cache local consolidado (conecte à API FastAPI para inspecionar o banco ao vivo)';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Auditoria da Onda 1 — Bases Públicas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparência integral de fontes oficiais, competências, amostra exata (n / N) e
            critério de segurança para conversas técnicas com a FEPESE
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            disabled={isRefreshing}
            onClick={() => void onRefresh()}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Atualizando...' : 'Reauditar agora'}
          </button>
          <button
            type="button"
            onClick={onNavigateBenchmarking}
            className="px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg whitespace-nowrap"
          >
            Ir para Benchmarking
          </button>
        </div>
      </div>

      {/* Quick FEPESE readiness summary cards */}
      <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Bases públicas carregadas (Onda 1)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {auditoria.resumo_bases.carregadas} / {auditoria.resumo_bases.total}
          </p>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            {auditoria.resumo_bases.em_coleta} em coleta · {auditoria.resumo_bases.vazias} vazias
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">Seguros p/ citar com a FEPESE</p>
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {resumoFepese.boa} / {estatisticasIndicadores.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Amostra boa (≥ 90% da faixa 500k–1M e n ≥ 3)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Citar com ressalva de cobertura</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {resumoFepese.parcial} / {estatisticasIndicadores.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Amostra parcial (50% a 89% da faixa — declarar n/N)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Cobertura baixa ou pendente</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {resumoFepese.baixa} / {estatisticasIndicadores.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            &lt; 50% ou n &lt; 3 — citar apenas dado individual
          </p>
        </div>
      </section>

      {/* Section 1: Quick Status of the 8 Public Bases */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Situação Real das 8 Bases Públicas (Banco Atual)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{origemLabel}</p>
          </div>
          <button
            type="button"
            onClick={onNavigateEtl}
            className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap self-start sm:self-auto"
          >
            Abrir Pipeline ETL
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 pl-6 pr-3">Base Oficial · Órgão</th>
                <th className="py-3 px-3 whitespace-nowrap">Status no Banco</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Registros</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Amostra (n / N)</th>
                <th className="py-3 px-3 whitespace-nowrap">Ano-base / Comp.</th>
                <th className="py-3 pl-3 pr-6 whitespace-nowrap">Confiança · Escopo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {auditoria.bases.map((base) => {
                const statusMeta = STATUS_BASE_META[base.status];
                const anosLabel =
                  base.anos_competencia.length > 0 ? base.anos_competencia.join(', ') : '—';

                return (
                  <tr key={base.id} className="hover:bg-slate-50">
                    <td className="py-3.5 pl-6 pr-3">
                      <p className="font-semibold text-slate-900">{base.nome}</p>
                      <p className="text-xs text-slate-500">{base.orgao}</p>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium border rounded-md ${statusMeta.badgeClass}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}
                        />
                        {statusMeta.label}
                        {auditoria.origem_auditoria === 'cache_local' &&
                        base.status === 'carregada'
                          ? ' (cache)'
                          : ''}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {base.registros_banco.toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {base.municipios_com_dado} / {base.total_municipios_banco}
                      </span>
                      <span className="text-slate-400 ml-1">
                        ({base.cobertura_pct.toFixed(0)}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {anosLabel}
                    </td>
                    <td className="py-3.5 pl-3 pr-6">
                      <div className="flex flex-col items-start gap-1">
                        <ConfiancaBadge confianca={base.confianca_amostral} compact />
                        <span className="text-xs text-slate-500 leading-snug">
                          {base.escopo_observacao}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Indicator-by-indicator FEPESE Citation Audit */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Auditoria por Indicador — Faixa 500 mil – 1 milhão hab. (IBGE {auditoria.ano_base_ibge})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Critério objetivo para conversa com a FEPESE baseado na cobertura real n / N sem
              mascarar lacunas
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar indicadores por confiança amostral"
            className="inline-flex flex-wrap lg:flex-nowrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto lg:overflow-x-auto"
          >
            {(
              [
                { id: 'todos', label: `Todos (${estatisticasIndicadores.length})` },
                { id: 'boa', label: `Seguros FEPESE (${resumoFepese.boa})` },
                { id: 'parcial', label: `Parciais (${resumoFepese.parcial})` },
                { id: 'baixa', label: `Baixa/Pendente (${resumoFepese.baixa})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filtroConfianca === tab.id}
                onClick={() => setFiltroConfianca(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filtroConfianca === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 pl-6 pr-3">Indicador · Torre</th>
                <th className="py-3 px-3">Fonte Oficial</th>
                <th className="py-3 px-3 whitespace-nowrap">Ano-base / Comp.</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Amostra (n / N)</th>
                <th className="py-3 px-3 whitespace-nowrap">Confiança Amostral</th>
                <th className="py-3 pl-3 pr-6">Uso na conversa com a FEPESE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {indicadoresFiltrados.map((row) => (
                <tr key={row.meta.key} className="hover:bg-slate-50">
                  <td className="py-3.5 pl-6 pr-3">
                    <p className="font-medium text-slate-900">{row.meta.label}</p>
                    <p className="text-xs text-slate-500">
                      {row.meta.torre === 'torre1' ? 'Torre 1: Serviços Urbanos' : 'Torre 2: TI e Conectividade'}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-700">{row.meta.fonte}</td>
                  <td className="py-3.5 px-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                    {row.anoCompetencia}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-slate-900">
                      {row.nMunicipiosCalculo} / {row.totalMunicipiosFaixa}
                    </span>
                    <span className="text-slate-400 ml-1">({row.coberturaPct.toFixed(0)}%)</span>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <ConfiancaBadge confianca={row.confianca} showFepeseTag />
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-xs text-slate-600">
                    {row.confianca.nota_fepese}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
