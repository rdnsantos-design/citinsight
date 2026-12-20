import React, { useMemo, useState } from 'react';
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
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw } from 'lucide-react';
import {
  MunicipioBenchmark,
  TorreId,
  formatarMoeda,
} from '../data/citinsightData';

interface BenchmarkingViewProps {
  municipios: MunicipioBenchmark[];
}

type NumericMetricKey =
  | 'populacao_estimada'
  | 'receita_per_capita'
  | 'despesa_per_capita'
  | 'investimento_per_capita'
  | 'pct_despesa_ti_126'
  | 'banda_larga_fixa_scm_100hab'
  | 'banda_larga_movel_smp_100hab'
  | 'tempo_abertura_empresas_horas';

type SortField = 'nome' | NumericMetricKey;

type MetricDef = {
  key: NumericMetricKey;
  label: string;
  torre: TorreId;
  fonte: string;
  menorEMelhor?: boolean;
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
    key: 'banda_larga_movel_smp_100hab',
    label: 'Banda Larga Móvel (SMP)',
    torre: 'torre2',
    fonte: 'Anatel / IBGE',
    format: (v) => `${v.toFixed(1)} / 100 hab`,
  },
  {
    key: 'tempo_abertura_empresas_horas',
    label: 'Abertura Empresas (RedeSIM)',
    torre: 'torre2',
    fonte: 'Mapa de Empresas',
    menorEMelhor: true,
    format: (v) => `${v.toFixed(1)} h`,
  },
];

const TABLE_COLUMNS: Array<{
  field: SortField;
  label: string;
  align: 'left' | 'right';
}> = [
  { field: 'nome', label: 'Município · IBGE', align: 'left' },
  { field: 'populacao_estimada', label: 'População', align: 'right' },
  { field: 'receita_per_capita', label: 'Receita/hab', align: 'right' },
  { field: 'despesa_per_capita', label: 'Despesa/hab', align: 'right' },
  { field: 'investimento_per_capita', label: 'Invest./hab', align: 'right' },
  { field: 'pct_despesa_ti_126', label: 'TI 126 (%)', align: 'right' },
  { field: 'banda_larga_fixa_scm_100hab', label: 'SCM/100 hab', align: 'right' },
  { field: 'banda_larga_movel_smp_100hab', label: 'SMP/100 hab', align: 'right' },
  { field: 'tempo_abertura_empresas_horas', label: 'RedeSIM (h)', align: 'right' },
];

export const BenchmarkingView: React.FC<BenchmarkingViewProps> = ({ municipios }) => {
  const peerCities = useMemo(() => municipios.filter((m) => !m.is_principal), [municipios]);
  const [selectedPeerCodes, setSelectedPeerCodes] = useState<string[]>(() =>
    peerCities.map((c) => c.codigo_ibge)
  );
  const [metricKey, setMetricKey] = useState<NumericMetricKey>('pct_despesa_ti_126');
  const [sortField, setSortField] = useState<SortField>('pct_despesa_ti_126');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');

  const metrica = METRICAS.find((m) => m.key === metricKey) ?? METRICAS[0];

  const activeMunicipios = useMemo(
    () =>
      municipios.filter((m) => m.is_principal || selectedPeerCodes.includes(m.codigo_ibge)),
    [municipios, selectedPeerCodes]
  );

  const togglePeer = (codigoIbge: string) => {
    setSelectedPeerCodes((prev) =>
      prev.includes(codigoIbge) ? prev.filter((c) => c !== codigoIbge) : [...prev, codigoIbge]
    );
  };

  const selectAllPeers = () => {
    setSelectedPeerCodes(peerCities.map((c) => c.codigo_ibge));
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'nome' || field === 'tempo_abertura_empresas_horas' ? 'asc' : 'desc');
    }
  };

  const sortedChart = useMemo(() => {
    const dir = metrica.menorEMelhor ? 1 : -1;
    return [...activeMunicipios]
      .sort((a, b) => (a[metrica.key] - b[metrica.key]) * dir)
      .map((m) => ({
        codigo_ibge: m.codigo_ibge,
        nome: `${m.nome} (${m.uf})`,
        valor: m[metrica.key],
        isPrincipal: m.is_principal,
      }));
  }, [activeMunicipios, metrica]);

  const sortedTable = useMemo(() => {
    return [...activeMunicipios].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'nome') {
        cmp = a.nome.localeCompare(b.nome, 'pt-BR');
      } else {
        cmp = a[sortField] - b[sortField];
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [activeMunicipios, sortField, sortDirection]);

  const joinville = municipios.find((m) => m.is_principal);
  const activePeers = activeMunicipios.filter((m) => !m.is_principal);
  const mediaParesSelecionados =
    activePeers.length > 0
      ? activePeers.reduce((acc, item) => acc + item[metrica.key], 0) / activePeers.length
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Benchmarking Nacional
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Selecione as cidades pares para comparar com Joinville nos indicadores das camadas Silver
          Onda 1 (IBGE/Siconfi) e Torre 2 (Anatel/RedeSIM)
        </p>
      </div>

      {/* Controls: Metric selector + Peer city filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">
              Cidades pares comparadas a Joinville (SC):
            </span>
            {selectedPeerCodes.length < peerCities.length && (
              <button
                type="button"
                onClick={selectAllPeers}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Selecionar todas ({peerCities.length})
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1.5 text-xs font-semibold bg-teal-50 text-teal-900 border border-teal-700/30 rounded-lg whitespace-nowrap shrink-0">
              Joinville (SC) · Referência
            </span>
            {peerCities.map((city) => {
              const active = selectedPeerCodes.includes(city.codigo_ibge);
              return (
                <button
                  key={city.codigo_ibge}
                  type="button"
                  aria-pressed={active}
                  onClick={() => togglePeer(city.codigo_ibge)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {city.nome} ({city.uf})
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100">
          <div
            role="tablist"
            aria-label="Selecionar indicador para ranking"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
          >
            {METRICAS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={metricKey === item.key}
                onClick={() => {
                  setMetricKey(item.key);
                  setSortField(item.key);
                  setSortDirection(item.menorEMelhor ? 'asc' : 'desc');
                }}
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
              {metrica.menorEMelhor ? ' · Menor valor é melhor' : ''}
            </p>
          </div>
          {joinville && mediaParesSelecionados !== null && (
            <div className="text-xs text-slate-600 font-mono tabular-nums shrink-0">
              Joinville: <strong className="text-teal-800">{metrica.format(joinville[metrica.key])}</strong>
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              Média {activePeers.length} pares: <strong>{metrica.format(mediaParesSelecionados)}</strong>
            </div>
          )}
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
                width={136}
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
              <Bar dataKey="valor" radius={[0, 4, 4, 0]} barSize={24}>
                {sortedChart.map((entry) => (
                  <Cell
                    key={entry.codigo_ibge}
                    fill={entry.isPrincipal ? '#0F766E' : '#94A3B8'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Complete sortable comparative table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Matriz Comparativa Ordenável ({sortedTable.length}{' '}
              {sortedTable.length === 1 ? 'município' : 'municípios'})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em qualquer cabeçalho de coluna para ordenar do maior para o menor ou do menor
              para o maior valor
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
            Ordenação:{' '}
            {TABLE_COLUMNS.find((c) => c.field === sortField)?.label} (
            {sortDirection === 'desc' ? 'maior → menor' : 'menor → maior'})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                {TABLE_COLUMNS.map((col, idx) => {
                  const isSorted = sortField === col.field;
                  const paddingClass =
                    idx === 0
                      ? 'pl-6 pr-3'
                      : idx === TABLE_COLUMNS.length - 1
                      ? 'pl-3 pr-6'
                      : 'px-3';

                  return (
                    <th
                      key={col.field}
                      aria-sort={
                        isSorted
                          ? sortDirection === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                      className={`py-3 ${paddingClass} ${
                        col.align === 'right' ? 'text-right' : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.field)}
                        className={`inline-flex items-center gap-1 hover:text-slate-900 transition-colors whitespace-nowrap ${
                          isSorted ? 'text-teal-800 font-semibold' : ''
                        }`}
                      >
                        {col.label}
                        {isSorted ? (
                          sortDirection === 'desc' ? (
                            <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedTable.map((m) => (
                <tr
                  key={m.codigo_ibge}
                  className={m.is_principal ? 'bg-teal-50/50 font-medium' : 'hover:bg-slate-50'}
                >
                  <td className="py-3.5 pl-6 pr-3 whitespace-nowrap">
                    <span className="text-slate-900 font-semibold">
                      {m.nome}, {m.uf}
                    </span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-300">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-500">{m.codigo_ibge}</span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {m.populacao_estimada.toLocaleString('pt-BR')}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {formatarMoeda(m.receita_per_capita)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatarMoeda(m.despesa_per_capita)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatarMoeda(m.investimento_per_capita)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    {m.pct_despesa_ti_126.toFixed(2)}%
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {m.banda_larga_fixa_scm_100hab.toFixed(2)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {m.banda_larga_movel_smp_100hab.toFixed(1)}
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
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
