import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  MUNICIPIOS_REFERENCIA,
  MunicipioBenchmark,
  TorreId,
  formatarMoeda,
} from '../data/citinsightData';

type MetricDef = {
  key: keyof MunicipioBenchmark;
  label: string;
  torre: TorreId;
  fonte: string;
  format: (v: number) => string;
};

const METRICAS: MetricDef[] = [
  {
    key: 'receita_per_capita',
    label: 'Receita per Capita',
    torre: 'torre1',
    fonte: 'Siconfi I-C / IBGE',
    format: formatarMoeda,
  },
  {
    key: 'investimento_per_capita',
    label: 'Investimento per Capita',
    torre: 'torre1',
    fonte: 'Siconfi I-D / IBGE',
    format: formatarMoeda,
  },
  {
    key: 'pct_despesa_ti_126',
    label: '% Subfunção 126 (TI)',
    torre: 'torre2',
    fonte: 'Siconfi I-E',
    format: (v) => `${v.toFixed(2)}%`,
  },
  {
    key: 'banda_larga_fixa_scm_100hab',
    label: 'Banda Larga Fixa (SCM)',
    torre: 'torre2',
    fonte: 'Anatel / IBGE',
    format: (v) => `${v.toFixed(2)} / 100 hab`,
  },
  {
    key: 'tempo_abertura_empresas_horas',
    label: 'Abertura Empresas (RedeSIM)',
    torre: 'torre2',
    fonte: 'Mapa de Empresas',
    format: (v) => `${v.toFixed(1)} h`,
  },
];

export const BenchmarkingView: React.FC = () => {
  const [metricKey, setMetricKey] = useState<keyof MunicipioBenchmark>('pct_despesa_ti_126');
  const metrica = METRICAS.find((m) => m.key === metricKey) ?? METRICAS[0];

  const sortedChart = [...MUNICIPIOS_REFERENCIA]
    .sort((a, b) => Number(b[metrica.key]) - Number(a[metrica.key]))
    .map((m) => ({
      nome: `${m.nome} (${m.uf})`,
      valor: Number(m[metrica.key]),
      isPrincipal: m.is_principal,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Benchmarking Nacional (5 Municípios)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Joinville comparada a Florianópolis, Blumenau, Londrina e Caxias do Sul nos indicadores
          das camadas Silver Onda 1 e Torre 2
        </p>
      </div>

      {/* Interactive metric selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div
          role="tablist"
          aria-label="Selecionar indicador para ranking"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          {METRICAS.map((item) => (
            <button
              key={String(item.key)}
              type="button"
              role="tab"
              aria-selected={metricKey === item.key}
              onClick={() => setMetricKey(item.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                metricKey === item.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ranking bar chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ranking — {metrica.label}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {metrica.torre === 'torre1'
                ? 'Torre 1: Serviços Urbanos'
                : 'Torre 2: Tecnologia e Conectividade'}{' '}
              · Fonte: {metrica.fonte}
            </p>
          </div>
        </div>

        <div className="h-64 mt-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={sortedChart}
              layout="vertical"
              margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
              />
              <YAxis
                type="category"
                dataKey="nome"
                width={132}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#1E293B', fontSize: 12 }}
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
                formatter={(v: number) => [metrica.format(v), metrica.label]}
              />
              <Bar dataKey="valor" fill="#0F766E" radius={[0, 4, 4, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Complete 5-city table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Matriz Consolidada de Benchmarking
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Todos os valores padronizados pelo código IBGE de 7 dígitos
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-4">Município · IBGE</th>
                <th className="py-3 px-4 text-right">População</th>
                <th className="py-3 px-4 text-right">Receita/hab</th>
                <th className="py-3 px-4 text-right">Invest./hab</th>
                <th className="py-3 px-4 text-right">TI 126 (%)</th>
                <th className="py-3 px-4 text-right">SCM/100 hab</th>
                <th className="py-3 pl-4 pr-6 text-right">RedeSIM (h)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {MUNICIPIOS_REFERENCIA.map((m) => (
                <tr
                  key={m.codigo_ibge}
                  className={m.is_principal ? 'bg-teal-50/40 font-medium' : 'hover:bg-slate-50'}
                >
                  <td className="py-3.5 pl-6 pr-4 whitespace-nowrap">
                    <span className="text-slate-900 font-semibold">
                      {m.nome}, {m.uf}
                    </span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-300">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-500">{m.codigo_ibge}</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {m.populacao_estimada.toLocaleString('pt-BR')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                    {formatarMoeda(m.receita_per_capita)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatarMoeda(m.investimento_per_capita)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                    {m.pct_despesa_ti_126.toFixed(2)}%
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                    {m.banda_larga_fixa_scm_100hab.toFixed(2)}
                  </td>
                  <td className="py-3.5 pl-4 pr-6 text-right font-mono tabular-nums text-slate-700">
                    {m.tempo_abertura_empresas_horas.toFixed(1)} h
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
