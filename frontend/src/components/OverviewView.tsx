import React from 'react';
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
  MunicipioBenchmark,
  TORRE_META,
  formatarMoeda,
} from '../data/citinsightData';

interface OverviewViewProps {
  municipios: MunicipioBenchmark[];
  lastSyncLabel: string;
  onNavigateBenchmarking: () => void;
  onNavigateOkrs: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  municipios,
  lastSyncLabel,
  onNavigateBenchmarking,
  onNavigateOkrs,
}) => {
  const joinville = municipios.find((m) => m.is_principal) ?? municipios[0];
  const pares = municipios.filter((m) => !m.is_principal);

  const mediaPares = (key: keyof MunicipioBenchmark) => {
    if (pares.length === 0) return Number(joinville[key]);
    const valores = pares.map((p) => Number(p[key]));
    return valores.reduce((a, b) => a + b, 0) / valores.length;
  };

  const chartFiscal = municipios.map((m) => ({
    nome: m.nome,
    isPrincipal: m.is_principal,
    receitaPerCapita: m.receita_per_capita,
  }));

  const chartTorre2 = municipios.map((m) => ({
    nome: m.nome,
    isPrincipal: m.is_principal,
    tiPct: m.pct_despesa_ti_126,
  }));

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Hub de Indicadores Municipais — Joinville
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Arquitetura de duas torres comparando Joinville ({joinville.codigo_ibge}) aos{' '}
            {pares.length} pares nacionais · {lastSyncLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateOkrs}
          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          Acompanhar OKRs estratégicos
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Torre 1 KPIs */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
          <h2 className="text-lg font-semibold text-slate-900">{TORRE_META.torre1.nome}</h2>
          <span className="text-xs text-slate-500">
            {TORRE_META.torre1.subtitulo} · IBGE + Siconfi
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Receita Orçamentária per Capita</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatarMoeda(joinville.receita_per_capita)}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              Média pares: {formatarMoeda(mediaPares('receita_per_capita'))}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Investimento Empenhado per Capita</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatarMoeda(joinville.investimento_per_capita)}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              Média pares: {formatarMoeda(mediaPares('investimento_per_capita'))}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Cobertura de Esgoto Sanitário</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {joinville.coleta_esgoto_pct.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}%
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-amber-700 font-medium tabular-nums">
              Atenção · Média pares: {mediaPares('coleta_esgoto_pct').toFixed(1)}%
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">IDEB — Anos Iniciais (Rede Municipal)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {joinville.ideb_anos_iniciais.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-emerald-700 font-medium tabular-nums">
              1º no grupo · Média pares: {mediaPares('ideb_anos_iniciais').toFixed(1)}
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
              {joinville.pct_despesa_ti_126.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}%
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              {formatarMoeda(joinville.despesa_ti_per_capita)}/hab · Pares:{' '}
              {mediaPares('pct_despesa_ti_126').toFixed(2)}%
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Banda Larga Fixa (Anatel SCM)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {joinville.banda_larga_fixa_scm_100hab.toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
              })}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              acessos / 100 hab · Pares: {mediaPares('banda_larga_fixa_scm_100hab').toFixed(2)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Banda Larga Móvel (Anatel SMP)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {joinville.banda_larga_movel_smp_100hab.toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
              })}
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
              acessos / 100 hab · Pares: {mediaPares('banda_larga_movel_smp_100hab').toFixed(1)}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs text-slate-500">Abertura de Empresas (RedeSIM)</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {joinville.tempo_abertura_empresas_horas.toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
              })}{' '}
              h
            </p>
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-emerald-700 font-medium tabular-nums">
              Abaixo da média pares ({mediaPares('tempo_abertura_empresas_horas').toFixed(1)} h)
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
                Torre 1 · Receita per Capita (R$/hab)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Benchmarking Siconfi DCA Anexo I-C cruzado com IBGE Tabela 6579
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
              <BarChart data={chartFiscal} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="nome"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#334155', fontSize: 12 }}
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
                  formatter={(v: number) => [formatarMoeda(v), 'Receita per capita']}
                />
                <Bar dataKey="receitaPerCapita" radius={[4, 4, 0, 0]} barSize={32}>
                  {chartFiscal.map((entry) => (
                    <Cell
                      key={entry.nome}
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
                Torre 2 · Participação da Subfunção 126 (TI %)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Percentual de despesa empenhada em Tecnologia da Informação (DCA Anexo I-E)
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
              <BarChart data={chartTorre2} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="nome"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#334155', fontSize: 12 }}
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
                  formatter={(v: number) => [`${v.toFixed(2)}%`, 'Subfunção 126 (TI)']}
                />
                <Bar dataKey="tiPct" radius={[4, 4, 0, 0]} barSize={32}>
                  {chartTorre2.map((entry) => (
                    <Cell
                      key={entry.nome}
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
