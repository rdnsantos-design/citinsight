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
import { ChevronRight } from 'lucide-react';
import {
  ANO_BASE_IBGE_PADRAO,
  BenchmarkMetricKey,
  MunicipioBenchmark,
  TORRE_META,
  formatarMoeda,
} from '../data/citinsightData';
import { filtrarPorFaixaPopulacional } from '../utils/benchmarkStats';

interface OverviewViewProps {
  municipios: MunicipioBenchmark[];
  lastSyncLabel: string;
  onNavigateBenchmarking: () => void;
  onNavigateOkrs: () => void;
}

const POP_MIN_FAIXA = 500_000;
const POP_MAX_FAIXA = 1_000_000;

function formatOrDash(val: number | null | undefined, formatter: (v: number) => string): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return formatter(val);
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  municipios,
  lastSyncLabel,
  onNavigateBenchmarking,
  onNavigateOkrs,
}) => {
  const joinville = municipios.find((m) => m.is_principal) ?? municipios[0];
  const faixaPadrao = useMemo(
    () => filtrarPorFaixaPopulacional(municipios, POP_MIN_FAIXA, POP_MAX_FAIXA),
    [municipios]
  );

  const resumoFaixa = (key: BenchmarkMetricKey) => {
    const validos = faixaPadrao
      .map((m) => m[key])
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (validos.length === 0) return { media: null, n: 0, total: faixaPadrao.length };
    const media = validos.reduce((a, b) => a + b, 0) / validos.length;
    return { media, n: validos.length, total: faixaPadrao.length };
  };

  const statReceita = resumoFaixa('receita_per_capita');
  const statInvest = resumoFaixa('investimento_per_capita');
  const statEsgoto = resumoFaixa('coleta_esgoto_pct');
  const statIdeb = resumoFaixa('ideb_anos_iniciais');
  const statTi = resumoFaixa('pct_despesa_ti_126');
  const statScm = resumoFaixa('banda_larga_fixa_scm_100hab');
  const statSmp = resumoFaixa('banda_larga_movel_smp_100hab');
  const statRedesim = resumoFaixa('tempo_abertura_empresas_horas');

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
        <div className="flex items-center gap-4 self-start sm:self-auto shrink-0">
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
            OKRs estratégicos
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Torre 1 KPIs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-lg font-semibold text-slate-900">{TORRE_META.torre1.nome}</h2>
          <span className="text-xs text-slate-500">
            {TORRE_META.torre1.subtitulo} · IBGE + Siconfi + SNIS + Inep + DataSUS + TCE-SC
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Receita Orçamentária per Capita</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(joinville.receita_per_capita, formatarMoeda)}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              Média 500k–1M: {formatOrDash(statReceita.media, formatarMoeda)} (n={statReceita.n}/
              {statReceita.total})
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Investimento Empenhado per Capita</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(joinville.investimento_per_capita, formatarMoeda)}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              Média 500k–1M: {formatOrDash(statInvest.media, formatarMoeda)} (n={statInvest.n}/
              {statInvest.total})
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Cobertura de Esgoto Sanitário</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(
                joinville.coleta_esgoto_pct,
                (v) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%`
              )}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-amber-700 font-medium tabular-nums">
              Média 500k–1M: {formatOrDash(statEsgoto.media, (v) => `${v.toFixed(1)}%`)} (n=
              {statEsgoto.n}/{statEsgoto.total})
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">IDEB — Anos Iniciais (Rede Municipal)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(joinville.ideb_anos_iniciais, (v) =>
                v.toLocaleString('pt-BR', { minimumFractionDigits: 1 })
              )}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-emerald-700 font-medium tabular-nums">
              1º na faixa · Média: {formatOrDash(statIdeb.media, (v) => v.toFixed(1))} (n=
              {statIdeb.n}/{statIdeb.total})
            </p>
          </div>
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
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Despesa em TI (Subfunção 126)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(
                joinville.pct_despesa_ti_126,
                (v) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}%`
              )}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-amber-700 tabular-nums">
              Média 500k–1M: {formatOrDash(statTi.media, (v) => `${v.toFixed(2)}%`)} (n={statTi.n}/
              {statTi.total})
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Banda Larga Fixa (Anatel SCM)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(joinville.banda_larga_fixa_scm_100hab, (v) =>
                v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
              )}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              acessos/100 hab · Média: {formatOrDash(statScm.media, (v) => v.toFixed(2))} (n=
              {statScm.n}/{statScm.total})
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Banda Larga Móvel (Anatel SMP)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(joinville.banda_larga_movel_smp_100hab, (v) =>
                v.toLocaleString('pt-BR', { minimumFractionDigits: 1 })
              )}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              acessos/100 hab · Média: {formatOrDash(statSmp.media, (v) => v.toFixed(1))} (n=
              {statSmp.n}/{statSmp.total})
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Abertura de Empresas (RedeSIM)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatOrDash(
                joinville.tempo_abertura_empresas_horas,
                (v) => `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} h`
              )}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-emerald-700 font-medium tabular-nums">
              Média 500k–1M: {formatOrDash(statRedesim.media, (v) => `${v.toFixed(1)} h`)} (n=
              {statRedesim.n}/{statRedesim.total})
            </p>
          </div>
        </div>
      </section>

      {/* Comparative charts row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Torre 1 · Receita per Capita (Faixa 500k–1M)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Siconfi DCA Anexo I-C + IBGE {anoBase} · Cobertura: {chartFiscal.length} de{' '}
                {faixaPadrao.length} municípios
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
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.nomeCompleto ?? ''
                  }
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
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Torre 2 · Subfunção 126 TI % (Faixa 500k–1M)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Siconfi DCA Anexo I-E · Cobertura parcial:{' '}
                <span className="text-amber-700 font-medium">
                  {chartTorre2.length} de {faixaPadrao.length} municípios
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
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.nomeCompleto ?? ''
                  }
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
