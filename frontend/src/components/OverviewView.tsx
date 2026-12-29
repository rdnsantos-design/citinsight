import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import {
  ANO_BASE_IBGE_PADRAO,
  ANO_SICONFI,
  BenchmarkMetricKey,
  INDICADORES_PUBLICOS,
  MunicipioBenchmark,
  TORRE_META,
  formatarMoeda,
} from '../data/citinsightData';
import { ApiAuditoriaOnda1, ApiMedicao } from '../services/api';
import {
  classificarConfiancaAmostral,
  filtrarPorFaixaPopulacional,
  resolverAnosPorIndicador,
} from '../utils/benchmarkStats';
import { ConfiancaBadge } from './ConfiancaBadge';

interface OverviewViewProps {
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  auditoria: ApiAuditoriaOnda1;
  lastSyncLabel: string;
  onNavigateBenchmarking: () => void;
  onNavigateOkrs: () => void;
  onNavigateAuditoria: () => void;
}

const POP_MIN_FAIXA = 500_000;
const POP_MAX_FAIXA = 1_000_000;

function formatOrDash(val: number | null | undefined, formatter: (v: number) => string): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return formatter(val);
}

const TORRE1_CARD_KEYS: BenchmarkMetricKey[] = [
  'receita_per_capita',
  'investimento_per_capita',
  'coleta_esgoto_pct',
  'ideb_anos_iniciais',
];

const TORRE2_CARD_KEYS: BenchmarkMetricKey[] = [
  'pct_despesa_ti_126',
  'banda_larga_fixa_scm_100hab',
  'banda_larga_movel_smp_100hab',
  'tempo_abertura_empresas_horas',
];

export const OverviewView: React.FC<OverviewViewProps> = ({
  municipios,
  medicoes,
  auditoria,
  lastSyncLabel,
  onNavigateBenchmarking,
  onNavigateOkrs,
  onNavigateAuditoria,
}) => {
  const joinville = municipios.find((m) => m.is_principal) ?? municipios[0];
  const faixaPadrao = useMemo(
    () => filtrarPorFaixaPopulacional(municipios, POP_MIN_FAIXA, POP_MAX_FAIXA),
    [municipios]
  );
  const anosPorIndicador = useMemo(() => resolverAnosPorIndicador(medicoes), [medicoes]);

  const metaPorKey = useMemo(
    () => new Map(INDICADORES_PUBLICOS.map((item) => [item.key, item])),
    []
  );

  const resumoIndicador = (key: BenchmarkMetricKey) => {
    const meta = metaPorKey.get(key)!;
    const validos = faixaPadrao
      .map((m) => m[key])
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const media =
      validos.length > 0 ? validos.reduce((a, b) => a + b, 0) / validos.length : null;
    const confianca = classificarConfiancaAmostral(validos.length, faixaPadrao.length);
    const ano = anosPorIndicador[meta.codigoApi] ?? meta.anoCompetencia;

    return {
      meta,
      valorJoinville: joinville?.[key] ?? null,
      media,
      n: validos.length,
      total: faixaPadrao.length,
      confianca,
      ano,
    };
  };

  const totalSegurosFepese = useMemo(() => {
    return INDICADORES_PUBLICOS.filter((meta) => {
      const n = faixaPadrao.filter((m) => m[meta.key] !== null).length;
      return classificarConfiancaAmostral(n, faixaPadrao.length).seguro_fepese;
    }).length;
  }, [faixaPadrao]);

  const chartFiscal = useMemo(
    () =>
      faixaPadrao
        .filter((m) => m.receita_per_capita !== null)
        .sort((a, b) => (b.receita_per_capita ?? 0) - (a.receita_per_capita ?? 0))
        .map((m) => ({
          nome: m.nome.length > 14 ? `${m.nome.slice(0, 12)}…` : m.nome,
          nomeCompleto: `${m.nome} (${m.uf})`,
          isPrincipal: m.is_principal,
          receitaPerCapita: m.receita_per_capita as number,
        })),
    [faixaPadrao]
  );

  const chartTorre2 = useMemo(
    () =>
      faixaPadrao
        .filter((m) => m.pct_despesa_ti_126 !== null)
        .sort((a, b) => (b.pct_despesa_ti_126 ?? 0) - (a.pct_despesa_ti_126 ?? 0))
        .map((m) => ({
          nome: m.nome.length > 14 ? `${m.nome.slice(0, 12)}…` : m.nome,
          nomeCompleto: `${m.nome} (${m.uf})`,
          isPrincipal: m.is_principal,
          tiPct: m.pct_despesa_ti_126 as number,
        })),
    [faixaPadrao]
  );

  const anoBase = joinville?.ano_populacao_ibge ?? ANO_BASE_IBGE_PADRAO;
  const confiancaFiscalChart = classificarConfiancaAmostral(chartFiscal.length, faixaPadrao.length);
  const confiancaTiChart = classificarConfiancaAmostral(chartTorre2.length, faixaPadrao.length);

  const renderKpiCard = (key: BenchmarkMetricKey) => {
    const info = resumoIndicador(key);
    return (
      <div
        key={key}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-medium text-slate-600 leading-snug">{info.meta.label}</p>
            <ConfiancaBadge confianca={info.confianca} compact />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatOrDash(info.valorJoinville, info.meta.format)}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-1 text-xs">
          <p className="text-slate-700 tabular-nums">
            Média 500k–1M:{' '}
            <strong className="font-mono">{formatOrDash(info.media, info.meta.format)}</strong>
            <span aria-hidden="true" className="mx-1.5 text-slate-300">
              ·
            </span>
            <span className="font-mono text-slate-600">
              n={info.n}/{info.total}
            </span>
          </p>
          <p className="text-[11px] text-slate-500">
            {info.meta.fonte} · Ano {info.ano}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Hub de Indicadores Municipais — Joinville
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Dados públicos/abertos · Faixa 500 mil – 1 milhão hab. ({faixaPadrao.length} municípios
            · IBGE {anoBase}) · {lastSyncLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={onNavigateBenchmarking}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
          >
            Abrir faixa populacional
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNavigateOkrs}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            Metas estratégicas
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Onda 1 Audit Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-slate-900">
              Auditoria Onda 1 · {auditoria.resumo_bases.carregadas} de{' '}
              {auditoria.resumo_bases.total} bases públicas carregadas ({auditoria.resumo_bases.vazias}{' '}
              vazias, {auditoria.resumo_bases.em_coleta} em coleta)
            </p>
            <p className="text-slate-600">
              <strong className="text-emerald-700">
                {totalSegurosFepese} de {INDICADORES_PUBLICOS.length} indicadores
              </strong>{' '}
              com <strong>Amostra boa</strong> na faixa 500k–1M (seguros para citar na conversa com
              a FEPESE) · Origem:{' '}
              {auditoria.origem_auditoria === 'banco_ao_vivo' ? 'banco ao vivo' : 'cache local'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onNavigateAuditoria}
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap self-start lg:self-auto shrink-0"
        >
          Ver auditoria das 8 bases
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </section>

      {/* Torre 1 KPIs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-lg font-semibold text-slate-900">{TORRE_META.torre1.nome}</h2>
          <span className="text-xs text-slate-500">
            {TORRE_META.torre1.subtitulo} · IBGE + Siconfi + SNIS + Inep + DataSUS + Transparência
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {TORRE1_CARD_KEYS.map(renderKpiCard)}
        </div>
      </section>

      {/* Torre 2 KPIs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-lg font-semibold text-slate-900">{TORRE_META.torre2.nome}</h2>
          <span className="text-xs text-slate-500">
            {TORRE_META.torre2.subtitulo} · Siconfi Subfunção 126 + Anatel + RedeSIM
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {TORRE2_CARD_KEYS.map(renderKpiCard)}
        </div>
      </section>

      {/* Comparative charts row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Torre 1 · Receita per Capita (Faixa 500k–1M)
                </h3>
                <ConfiancaBadge confianca={confiancaFiscalChart} compact />
              </div>
              <p className="text-xs text-slate-500">
                Fonte: Siconfi DCA Anexo I-C + IBGE · Exercício {ANO_SICONFI} · Amostra:{' '}
                {chartFiscal.length} / {faixaPadrao.length} municípios
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateBenchmarking}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
            >
              Detalhar
            </button>
          </div>
          <div className="h-64 mt-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartFiscal} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="nome"
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={48}
                  tick={{ fill: '#334155', fontSize: 10 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.nomeCompleto ?? ''}
                  formatter={(v: number) => [formatarMoeda(v), 'Receita per capita']}
                />
                <Bar dataKey="receitaPerCapita" radius={[4, 4, 0, 0]} barSize={22}>
                  {chartFiscal.map((entry) => (
                    <Cell
                      key={entry.nomeCompleto}
                      fill={entry.isPrincipal ? '#0F766E' : '#94A3B8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Torre 2 · Subfunção 126 TI % (Faixa 500k–1M)
                </h3>
                <ConfiancaBadge confianca={confiancaTiChart} compact />
              </div>
              <p className="text-xs text-slate-500">
                Fonte: Siconfi DCA Anexo I-E · Exercício {ANO_SICONFI} · Amostra:{' '}
                <span className="text-amber-700 font-medium">
                  {chartTorre2.length} / {faixaPadrao.length} municípios
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateBenchmarking}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
            >
              Detalhar
            </button>
          </div>
          <div className="h-64 mt-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartTorre2} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="nome"
                  axisLine={false}
                  tickLine={false}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={48}
                  tick={{ fill: '#334155', fontSize: 10 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.nomeCompleto ?? ''}
                  formatter={(v: number) => [`${v.toFixed(2)}%`, 'Subfunção 126 (TI)']}
                />
                <Bar dataKey="tiPct" radius={[4, 4, 0, 0]} barSize={22}>
                  {chartTorre2.map((entry) => (
                    <Cell
                      key={entry.nomeCompleto}
                      fill={entry.isPrincipal ? '#0F766E' : '#94A3B8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
};
