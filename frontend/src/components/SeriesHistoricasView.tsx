import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, Info, ShieldCheck, X } from 'lucide-react';
import {
  ANO_BASE_IBGE_PADRAO,
  FAIXA_POP_MAX_PADRAO,
  FAIXA_POP_MIN_PADRAO,
  INDICADORES_PUBLICOS,
  BenchmarkMetricKey,
  MunicipioBenchmark,
} from '../data/citinsightData';
import type { ApiMedicao } from '../services/api';
import {
  calcularSerieHistoricaLocal,
  filtrarPorFaixaPopulacional,
} from '../utils/benchmarkStats';
import { ConfiancaBadge } from './ConfiancaBadge';

interface SeriesHistoricasViewProps {
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  onNavigateAuditoria: () => void;
}

const PEER_COLORS = ['#6366F1', '#D97706', '#64748B'];

export const SeriesHistoricasView: React.FC<SeriesHistoricasViewProps> = ({
  municipios,
  medicoes,
  onNavigateAuditoria,
}) => {
  const [codigoBase, setCodigoBase] = useState<string>('4209102');
  const [indicadorKey, setIndicadorKey] = useState<BenchmarkMetricKey>('receita_per_capita');
  const [popMin, setPopMin] = useState<number>(FAIXA_POP_MIN_PADRAO);
  const [popMax, setPopMax] = useState<number>(FAIXA_POP_MAX_PADRAO);
  const [codigosPares, setCodigosPares] = useState<string[]>(['4205407', '3549904']);

  const municipiosOrdenados = useMemo(
    () =>
      [...municipios].sort((a, b) => {
        if (a.is_principal && !b.is_principal) return -1;
        if (!a.is_principal && b.is_principal) return 1;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      }),
    [municipios]
  );

  const municipioBase = useMemo(
    () => municipios.find((m) => m.codigo_ibge === codigoBase) ?? municipios[0],
    [municipios, codigoBase]
  );

  const indicadorMeta = useMemo(
    () => INDICADORES_PUBLICOS.find((i) => i.key === indicadorKey) ?? INDICADORES_PUBLICOS[0],
    [indicadorKey]
  );

  const faixaEfetiva = useMemo(() => {
    const min = Math.min(popMin, popMax);
    const max = Math.max(popMin, popMax);
    return { min, max };
  }, [popMin, popMax]);

  const municipiosFaixa = useMemo(
    () => filtrarPorFaixaPopulacional(municipios, faixaEfetiva.min, faixaEfetiva.max),
    [municipios, faixaEfetiva]
  );

  const paresAtivos = useMemo(
    () =>
      codigosPares
        .filter((cod) => cod !== municipioBase?.codigo_ibge)
        .map((cod) => municipios.find((m) => m.codigo_ibge === cod))
        .filter((m): m is MunicipioBenchmark => Boolean(m))
        .slice(0, 3),
    [codigosPares, municipios, municipioBase]
  );

  const serie = useMemo(
    () =>
      calcularSerieHistoricaLocal(
        municipiosFaixa,
        medicoes,
        indicadorMeta,
        municipioBase?.codigo_ibge ?? '4209102',
        paresAtivos.map((p) => p.codigo_ibge),
        2019,
        2025
      ),
    [municipiosFaixa, medicoes, indicadorMeta, municipioBase, paresAtivos]
  );

  const pontosValidosBase = useMemo(() => serie.filter((p) => p.valorBase !== null), [serie]);
  const primeiroPonto = pontosValidosBase[0] ?? null;
  const ultimoPonto = pontosValidosBase[pontosValidosBase.length - 1] ?? null;

  const variacaoPeriodo = useMemo(() => {
    if (!primeiroPonto || !ultimoPonto || primeiroPonto.ano === ultimoPonto.ano) return null;
    if (primeiroPonto.valorBase === null || ultimoPonto.valorBase === null) return null;
    const diff = ultimoPonto.valorBase - primeiroPonto.valorBase;
    const pct =
      primeiroPonto.valorBase !== 0 ? (diff / primeiroPonto.valorBase) * 100 : null;
    const positivoParaGestao = indicadorMeta.menorEMelhor ? diff <= 0 : diff >= 0;
    return { diff, pct, positivoParaGestao };
  }, [primeiroPonto, ultimoPonto, indicadorMeta]);

  const anosSemColeta = useMemo(
    () => serie.filter((p) => p.nMunicipiosCalculo === 0).map((p) => p.ano),
    [serie]
  );

  const chartData = useMemo(
    () =>
      serie.map((p) => {
        const row: Record<string, string | number | null> = {
          ano: String(p.ano),
          base: p.valorBase,
          media: p.mediaFaixa !== null ? Number(p.mediaFaixa.toFixed(2)) : null,
          mediana: p.medianaFaixa !== null ? Number(p.medianaFaixa.toFixed(2)) : null,
        };
        for (const par of paresAtivos) {
          row[`peer_${par.codigo_ibge}`] = p.valoresPares[par.codigo_ibge] ?? null;
        }
        return row;
      }),
    [serie, paresAtivos]
  );

  const handleAdicionarPar = (cod: string) => {
    if (!cod || cod === municipioBase?.codigo_ibge) return;
    if (codigosPares.includes(cod)) return;
    setCodigosPares((prev) => [...prev.slice(0, 2), cod]);
  };

  const handleRemoverPar = (cod: string) => {
    setCodigosPares((prev) => prev.filter((item) => item !== cod));
  };

  const opcoesParesDisponiveis = useMemo(
    () =>
      municipiosOrdenados.filter(
        (m) =>
          m.codigo_ibge !== municipioBase?.codigo_ibge &&
          !paresAtivos.some((p) => p.codigo_ibge === m.codigo_ibge)
      ),
    [municipiosOrdenados, municipioBase, paresAtivos]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Séries Históricas (2019–2025)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Evolução anual de {municipioBase?.nome ?? 'Joinville'} frente a pares e à faixa
            populacional IBGE ({ANO_BASE_IBGE_PADRAO}), preservando lacunas oficiais sem
            interpolação
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateAuditoria}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100/70 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Auditoria das 8 Bases
        </button>
      </div>

      {/* Controles de série */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="series-municipio-base"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Município de referência
            </label>
            <select
              id="series-municipio-base"
              value={municipioBase?.codigo_ibge ?? ''}
              onChange={(e) => setCodigoBase(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
            >
              {municipiosOrdenados.map((m) => (
                <option key={m.codigo_ibge} value={m.codigo_ibge}>
                  {m.nome} ({m.uf}) · {m.populacao_estimada.toLocaleString('pt-BR')} hab
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="series-indicador"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Indicador público ({indicadorMeta.fonte})
            </label>
            <select
              id="series-indicador"
              value={indicadorKey}
              onChange={(e) => setIndicadorKey(e.target.value as BenchmarkMetricKey)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
            >
              {INDICADORES_PUBLICOS.map((ind) => (
                <option key={ind.key} value={ind.key}>
                  {ind.torre === 'torre1' ? 'T1 · ' : 'T2 · '}
                  {ind.label} ({ind.fonte})
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-1.5">
              Faixa populacional IBGE ({ANO_BASE_IBGE_PADRAO}) · {municipiosFaixa.length} cidades
            </span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                aria-label="População mínima"
                min={0}
                step={50000}
                value={popMin}
                onChange={(e) => setPopMin(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
              />
              <span className="text-xs text-slate-400">a</span>
              <input
                type="number"
                aria-label="População máxima"
                min={0}
                step={50000}
                value={popMax}
                onChange={(e) => setPopMax(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Pares sobrepostos (até 3):</span>
            {paresAtivos.map((par, idx) => (
              <span
                key={par.codigo_ibge}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-slate-50 border border-slate-200 text-slate-700 rounded-md"
              >
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: PEER_COLORS[idx % PEER_COLORS.length] }}
                />
                {par.nome} ({par.uf})
                <button
                  type="button"
                  onClick={() => handleRemoverPar(par.codigo_ibge)}
                  aria-label={`Remover ${par.nome}`}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {paresAtivos.length < 3 && (
              <select
                aria-label="Adicionar município par"
                value=""
                onChange={(e) => handleAdicionarPar(e.target.value)}
                className="px-2.5 py-1 text-xs bg-white border border-dashed border-slate-300 rounded-md text-slate-600 focus:outline-none focus:border-teal-600"
              >
                <option value="">+ Adicionar par...</option>
                {opcoesParesDisponiveis.map((m) => (
                  <option key={m.codigo_ibge} value={m.codigo_ibge}>
                    {m.nome} ({m.uf})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setPopMin(500_000);
                setPopMax(1_000_000);
              }}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                faixaEfetiva.min === 500_000 && faixaEfetiva.max === 1_000_000
                  ? 'bg-teal-50 border-teal-200 text-teal-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              500 mil – 1 milhão
            </button>
            <button
              type="button"
              onClick={() => {
                setPopMin(350_000);
                setPopMax(1_000_000);
              }}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                faixaEfetiva.min === 350_000 && faixaEfetiva.max === 1_000_000
                  ? 'bg-teal-50 border-teal-200 text-teal-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              350 mil – 1 milhão (incl. Sul)
            </button>
          </div>
        </div>
      </section>

      {/* KPIs do período */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Último valor · {municipioBase?.nome}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {ultimoPonto && ultimoPonto.valorBase !== null
              ? indicadorMeta.format(ultimoPonto.valorBase)
              : 'Sem dado'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {ultimoPonto ? `Competência ${ultimoPonto.ano} · ${indicadorMeta.fonte}` : indicadorMeta.fonte}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Variação ({primeiroPonto?.ano ?? '—'} → {ultimoPonto?.ano ?? '—'})
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {variacaoPeriodo && variacaoPeriodo.pct !== null
                ? `${variacaoPeriodo.pct >= 0 ? '+' : ''}${variacaoPeriodo.pct.toFixed(1)}%`
                : '—'}
            </p>
            {variacaoPeriodo && (
              <span
                className={`inline-flex items-center text-xs font-medium ${
                  variacaoPeriodo.positivoParaGestao ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {variacaoPeriodo.diff >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {variacaoPeriodo &&
            primeiroPonto &&
            ultimoPonto &&
            primeiroPonto.valorBase !== null &&
            ultimoPonto.valorBase !== null
              ? `${indicadorMeta.format(primeiroPonto.valorBase)} → ${indicadorMeta.format(ultimoPonto.valorBase)}`
              : 'Série insuficiente para delta'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Posição na faixa ({ultimoPonto?.ano ?? '—'})</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {ultimoPonto?.posicao !== null && ultimoPonto
              ? `${ultimoPonto.posicao}º / ${ultimoPonto.nMunicipiosCalculo}`
              : 'Fora/N.D.'}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {ultimoPonto?.percentil !== null && ultimoPonto
              ? `Percentil ${ultimoPonto.percentil.toFixed(1)}% · ${
                  indicadorMeta.menorEMelhor ? 'Menor é melhor' : 'Maior é melhor'
                }`
              : 'Município sem posição na faixa filtrada'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">
            Amostra no último ano ({ultimoPonto?.ano ?? '—'})
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {ultimoPonto
                ? `${ultimoPonto.nMunicipiosCalculo} / ${ultimoPonto.totalMunicipiosFaixa}`
                : `0 / ${municipiosFaixa.length}`}
            </p>
          </div>
          <div className="mt-1.5">
            {ultimoPonto && (
              <ConfiancaBadge confianca={ultimoPonto.confianca} showFepeseTag compact />
            )}
          </div>
        </div>
      </section>

      {/* Gráfico Recharts 2019-2025 */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Trajetória Anual · {indicadorMeta.label}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fonte: {indicadorMeta.fonte} · Unidade: {indicadorMeta.unidade} · Comparativo frente
              à média e cidade do meio das {municipiosFaixa.length} cidades da faixa
            </p>
          </div>
        </div>

        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 20, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis
                dataKey="ano"
                tick={{ fontSize: 12, fill: '#475569' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                }}
                formatter={(value: unknown, name: unknown) => {
                  const num = typeof value === 'number' ? value : Number(value);
                  return [
                    Number.isFinite(num) ? indicadorMeta.format(num) : 'Sem dado',
                    String(name ?? ''),
                  ];
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />

              <Line
                type="monotone"
                dataKey="base"
                name={`${municipioBase?.nome ?? 'Base'} (${municipioBase?.uf ?? ''})`}
                stroke="#0F766E"
                strokeWidth={2.75}
                dot={{ r: 4, fill: '#0F766E' }}
                activeDot={{ r: 6 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="media"
                name="Média da Faixa"
                stroke="#0F172A"
                strokeWidth={2}
                strokeDasharray="6 4"
                dot={{ r: 3, fill: '#0F172A' }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="mediana"
                name="Cidade do meio da faixa"
                stroke="#0284C7"
                strokeWidth={1.75}
                strokeDasharray="2 3"
                dot={{ r: 2.5, fill: '#0284C7' }}
                connectNulls={false}
              />
              {paresAtivos.map((par, idx) => (
                <Line
                  key={par.codigo_ibge}
                  type="monotone"
                  dataKey={`peer_${par.codigo_ibge}`}
                  name={`${par.nome} (${par.uf})`}
                  stroke={PEER_COLORS[idx % PEER_COLORS.length]}
                  strokeWidth={1.75}
                  dot={{ r: 3 }}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        {anosSemColeta.length > 0 && (
          <div className="flex items-start gap-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
            <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
            <p>
              <strong>Lacunas preservadas (sem estimativa):</strong> não há dado carregado no
              CitInsight para os anos{' '}
              <span className="font-mono font-medium text-slate-800">
                {anosSemColeta.join(', ')}
              </span>{' '}
              neste indicador. A lacuna pode ser do próprio calendário oficial (o IDEB só sai em
              anos ímpares) ou de carga ainda pendente da fonte.
            </p>
          </div>
        )}
      </section>

      {/* Tabela anual auditável */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Tabela Anual Auditável (2019–2025)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Contagem exata de municípios (<span className="font-mono">n / N</span>) que entraram na
            média e na cidade do meio em cada ano
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-4">Ano</th>
                <th className="py-3 px-4 text-right">{municipioBase?.nome}</th>
                <th className="py-3 px-4 text-right">Δ Anual</th>
                <th className="py-3 px-4 text-right">Média Faixa</th>
                <th className="py-3 px-4 text-right">Cidade do meio</th>
                <th className="py-3 px-4 text-right">Posição</th>
                <th className="py-3 px-4 text-right">Amostra (n/N)</th>
                <th className="py-3 pl-4 pr-6">Confiança Amostral</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {serie.map((ponto, idx) => {
                let prevVal: number | null = null;
                for (let j = idx - 1; j >= 0; j -= 1) {
                  if (serie[j].valorBase !== null) {
                    prevVal = serie[j].valorBase;
                    break;
                  }
                }
                const deltaPct =
                  ponto.valorBase !== null && prevVal !== null && prevVal !== 0
                    ? ((ponto.valorBase - prevVal) / prevVal) * 100
                    : null;

                return (
                  <tr key={ponto.ano} className="hover:bg-slate-50">
                    <td className="py-3 pl-6 pr-4 font-mono font-semibold text-slate-900">
                      {ponto.ano}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-teal-800">
                      {ponto.valorBase !== null ? indicadorMeta.format(ponto.valorBase) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {deltaPct !== null
                        ? `${deltaPct >= 0 ? '+' : ''}${deltaPct.toFixed(1)}%`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {ponto.mediaFaixa !== null ? indicadorMeta.format(ponto.mediaFaixa) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {ponto.medianaFaixa !== null
                        ? indicadorMeta.format(ponto.medianaFaixa)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {ponto.posicao !== null ? `${ponto.posicao}º` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {ponto.nMunicipiosCalculo} / {ponto.totalMunicipiosFaixa}
                    </td>
                    <td className="py-3 pl-4 pr-6">
                      <ConfiancaBadge confianca={ponto.confianca} showFepeseTag compact />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
