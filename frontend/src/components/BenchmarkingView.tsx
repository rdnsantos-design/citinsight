import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import {
  ANO_BASE_IBGE_PADRAO,
  BenchmarkMetricKey,
  FONTE_POPULACAO_IBGE,
  INDICADORES_PUBLICOS,
  MunicipioBenchmark,
  TorreId,
  formatarMoeda,
} from '../data/citinsightData';
import { ApiMedicao } from '../services/api';
import {
  ROTULO_STATUS_ALVO,
  calcularEstatisticasFaixa,
  classificarConfiancaAmostral,
  filtrarPorFaixaPopulacional,
  formatarEsforcoAlvo,
  resolverAnosPorIndicador,
} from '../utils/benchmarkStats';
import { ConfiancaBadge } from './ConfiancaBadge';
import { RadarComparativoCidades } from './RadarComparativoCidades';

interface BenchmarkingViewProps {
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  onNavigateAuditoria: () => void;
}

type BenchmarkMode = 'faixa' | 'livre';
type SortField = 'nome' | 'populacao_estimada' | BenchmarkMetricKey;

const POP_MIN_PADRAO = 500_000;
const POP_MAX_PADRAO = 1_000_000;

const MATRIX_COLUMNS: Array<{
  field: SortField;
  label: string;
  align: 'left' | 'right';
  metricKey?: BenchmarkMetricKey;
}> = [
  { field: 'nome', label: 'Município · IBGE', align: 'left' },
  { field: 'populacao_estimada', label: 'Pop. IBGE', align: 'right' },
  { field: 'receita_per_capita', label: 'Receita/hab', align: 'right', metricKey: 'receita_per_capita' },
  { field: 'investimento_per_capita', label: 'Invest./hab', align: 'right', metricKey: 'investimento_per_capita' },
  { field: 'coleta_esgoto_pct', label: 'Esgoto (%)', align: 'right', metricKey: 'coleta_esgoto_pct' },
  { field: 'ideb_anos_iniciais', label: 'IDEB Inic.', align: 'right', metricKey: 'ideb_anos_iniciais' },
  { field: 'cobertura_atencao_basica_pct', label: 'Aten. Bás.', align: 'right', metricKey: 'cobertura_atencao_basica_pct' },
  { field: 'indice_transparencia_tcesc', label: 'TCE-SC', align: 'right', metricKey: 'indice_transparencia_tcesc' },
  { field: 'pct_despesa_ti_126', label: 'TI 126 (%)', align: 'right', metricKey: 'pct_despesa_ti_126' },
  { field: 'banda_larga_fixa_scm_100hab', label: 'SCM/100', align: 'right', metricKey: 'banda_larga_fixa_scm_100hab' },
  { field: 'tempo_abertura_empresas_horas', label: 'RedeSIM (h)', align: 'right', metricKey: 'tempo_abertura_empresas_horas' },
];

function formatCompactPop(pop: number): string {
  if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(2).replace('.', ',')}M`;
  return `${Math.round(pop / 1_000)}k`;
}

function formatCellValue(val: number | null, formatter: (v: number) => string): string {
  if (val === null || !Number.isFinite(val)) return '—';
  return formatter(val);
}

export const BenchmarkingView: React.FC<BenchmarkingViewProps> = ({
  municipios,
  medicoes,
  onNavigateAuditoria,
}) => {
  const defaultBaseCode = useMemo(
    () => (municipios.find((m) => m.is_principal) ?? municipios[0])?.codigo_ibge ?? '4209102',
    [municipios]
  );

  const [mode, setMode] = useState<BenchmarkMode>('faixa');
  const [codigoBase, setCodigoBase] = useState<string>(defaultBaseCode);
  const [popMinInput, setPopMinInput] = useState<string>(String(POP_MIN_PADRAO));
  const [popMaxInput, setPopMaxInput] = useState<string>(String(POP_MAX_PADRAO));
  const [torreFiltro, setTorreFiltro] = useState<'todas' | TorreId>('todas');
  const [somenteSegurosFepese, setSomenteSegurosFepese] = useState<boolean>(false);
  const [selectedMetricKey, setSelectedMetricKey] =
    useState<BenchmarkMetricKey>('pct_despesa_ti_126');

  const [selectedPeerCodes, setSelectedPeerCodes] = useState<string[]>(() =>
    municipios
      .filter(
        (m) =>
          m.codigo_ibge !== defaultBaseCode &&
          m.populacao_estimada >= POP_MIN_PADRAO &&
          m.populacao_estimada <= POP_MAX_PADRAO
      )
      .map((m) => m.codigo_ibge)
  );
  const [buscaCidade, setBuscaCidade] = useState('');
  const [sortField, setSortField] = useState<SortField>('pct_despesa_ti_126');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');

  const anosPorIndicador = useMemo(() => resolverAnosPorIndicador(medicoes), [medicoes]);
  const metaPorKey = useMemo(
    () => new Map(INDICADORES_PUBLICOS.map((item) => [item.key, item])),
    []
  );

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

  const anoBaseIbge = municipioBase?.ano_populacao_ibge ?? ANO_BASE_IBGE_PADRAO;

  const popMin = useMemo(() => {
    const parsed = Number(popMinInput.replace(/\D/g, ''));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [popMinInput]);

  const popMax = useMemo(() => {
    const parsed = Number(popMaxInput.replace(/\D/g, ''));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 50_000_000;
  }, [popMaxInput]);

  const faixaValida = popMin <= popMax;

  const municipiosNaFaixa = useMemo(() => {
    if (!faixaValida) return [];
    return filtrarPorFaixaPopulacional(municipios, popMin, popMax);
  }, [municipios, popMin, popMax, faixaValida]);

  const baseEstaNaFaixa = useMemo(
    () => municipiosNaFaixa.some((m) => m.codigo_ibge === municipioBase?.codigo_ibge),
    [municipiosNaFaixa, municipioBase]
  );

  const estatisticasFaixa = useMemo(
    () => calcularEstatisticasFaixa(municipiosNaFaixa, municipioBase, anosPorIndicador),
    [municipiosNaFaixa, municipioBase, anosPorIndicador]
  );

  const resumoConfiancaFaixa = useMemo(() => {
    return estatisticasFaixa.reduce(
      (acc, item) => {
        acc[item.confianca.nivel] += 1;
        return acc;
      },
      { boa: 0, parcial: 0, baixa: 0 }
    );
  }, [estatisticasFaixa]);

  const estatisticasFiltradas = useMemo(
    () =>
      estatisticasFaixa.filter((item) => {
        if (torreFiltro !== 'todas' && item.meta.torre !== torreFiltro) return false;
        if (somenteSegurosFepese && !item.confianca.seguro_fepese) return false;
        return true;
      }),
    [estatisticasFaixa, torreFiltro, somenteSegurosFepese]
  );

  const statAtiva = useMemo(
    () =>
      estatisticasFaixa.find((e) => e.meta.key === selectedMetricKey) ?? estatisticasFaixa[0],
    [estatisticasFaixa, selectedMetricKey]
  );

  // --- Modo Livre ---
  const candidatosPares = useMemo(() => {
    const termo = buscaCidade.trim().toLowerCase();
    return municipiosOrdenados.filter((m) => {
      if (m.codigo_ibge === municipioBase?.codigo_ibge) return false;
      if (!termo) return true;
      return (
        m.nome.toLowerCase().includes(termo) ||
        m.uf.toLowerCase().includes(termo) ||
        m.codigo_ibge.includes(termo)
      );
    });
  }, [municipiosOrdenados, municipioBase, buscaCidade]);

  const activeMunicipiosLivre = useMemo(() => {
    const baseCode = municipioBase?.codigo_ibge;
    return municipios.filter(
      (m) => m.codigo_ibge === baseCode || selectedPeerCodes.includes(m.codigo_ibge)
    );
  }, [municipios, municipioBase, selectedPeerCodes]);

  const metricaAtiva = useMemo(
    () => INDICADORES_PUBLICOS.find((i) => i.key === selectedMetricKey) ?? INDICADORES_PUBLICOS[0],
    [selectedMetricKey]
  );

  const anoMetricaAtiva =
    anosPorIndicador[metricaAtiva.codigoApi] ?? metricaAtiva.anoCompetencia;

  const chartLivre = useMemo(() => {
    const dir = metricaAtiva.menorEMelhor ? 1 : -1;
    return activeMunicipiosLivre
      .filter((m) => m[metricaAtiva.key] !== null)
      .sort((a, b) => ((a[metricaAtiva.key] ?? 0) - (b[metricaAtiva.key] ?? 0)) * dir)
      .map((m) => ({
        codigo_ibge: m.codigo_ibge,
        nome: `${m.nome} (${m.uf})`,
        valor: m[metricaAtiva.key] as number,
        isBase: m.codigo_ibge === municipioBase?.codigo_ibge,
      }));
  }, [activeMunicipiosLivre, metricaAtiva, municipioBase]);

  const confiancaLivre = useMemo(
    () => classificarConfiancaAmostral(chartLivre.length, activeMunicipiosLivre.length),
    [chartLivre.length, activeMunicipiosLivre.length]
  );

  const mediaParesLivre = useMemo(() => {
    const peersValidos = activeMunicipiosLivre
      .filter((m) => m.codigo_ibge !== municipioBase?.codigo_ibge && m[metricaAtiva.key] !== null)
      .map((m) => m[metricaAtiva.key] as number);
    if (peersValidos.length === 0) return null;
    return {
      valor: peersValidos.reduce((acc, v) => acc + v, 0) / peersValidos.length,
      n: peersValidos.length,
    };
  }, [activeMunicipiosLivre, municipioBase, metricaAtiva]);

  const sortedTableLivre = useMemo(() => {
    return [...activeMunicipiosLivre].sort((a, b) => {
      if (sortField === 'nome') {
        const cmp = a.nome.localeCompare(b.nome, 'pt-BR');
        return sortDirection === 'asc' ? cmp : -cmp;
      }
      if (sortField === 'populacao_estimada') {
        const cmp = a.populacao_estimada - b.populacao_estimada;
        return sortDirection === 'asc' ? cmp : -cmp;
      }
      const valA = a[sortField];
      const valB = b[sortField];
      if (valA === null && valB === null) return a.nome.localeCompare(b.nome, 'pt-BR');
      if (valA === null) return 1;
      if (valB === null) return -1;
      const cmp = valA - valB;
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [activeMunicipiosLivre, sortField, sortDirection]);

  const contagemValidosColuna = useMemo(() => {
    const counts: Partial<Record<BenchmarkMetricKey, number>> = {};
    for (const meta of INDICADORES_PUBLICOS) {
      counts[meta.key] = activeMunicipiosLivre.filter((m) => m[meta.key] !== null).length;
    }
    return counts;
  }, [activeMunicipiosLivre]);

  const handleChangeBase = (novoCodigo: string) => {
    setCodigoBase(novoCodigo);
    setSelectedPeerCodes((prev) => prev.filter((c) => c !== novoCodigo));
  };

  const togglePeer = (codigo: string) => {
    setSelectedPeerCodes((prev) =>
      prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo]
    );
  };

  const applyPresetFaixa = (min: number, max: number) => {
    setPopMinInput(String(min));
    setPopMaxInput(String(max));
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'nome' || field === 'tempo_abertura_empresas_horas' ? 'asc' : 'desc'
      );
    }
  };

  const chartHeightFaixa = Math.max(240, (statAtiva?.cidadesComDado.length ?? 4) * 34 + 36);
  const chartHeightLivre = Math.max(220, chartLivre.length * 36 + 36);

  return (
    <div className="space-y-6">
      {/* Header + Mode switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Benchmarking Nacional (Dados Abertos)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare Joinville ou qualquer município do banco por faixa populacional automática (
            {FONTE_POPULACAO_IBGE} · Ano-base {anoBaseIbge}) ou seleção livre entre cidades
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Modo de benchmarking"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto lg:shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'faixa'}
            onClick={() => setMode('faixa')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'faixa'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Faixa Populacional IBGE
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'livre'}
            onClick={() => setMode('livre')}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              mode === 'livre'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Comparação Livre (Cidade vs. Cidades)
          </button>
        </div>
      </div>

      {/* Comparação em Radar (por Tema / Pasta) */}
      <RadarComparativoCidades />

      {/* Shared Reference City + Mode-Specific Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="select-municipio-base"
              className="block text-xs font-medium text-slate-700"
            >
              Município de referência ({municipios.length} disponíveis)
            </label>
            <select
              id="select-municipio-base"
              value={municipioBase?.codigo_ibge ?? ''}
              onChange={(e) => handleChangeBase(e.target.value)}
              className="w-full px-3 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
            >
              {municipiosOrdenados.map((m) => (
                <option key={m.codigo_ibge} value={m.codigo_ibge}>
                  {m.nome} ({m.uf}) — {m.populacao_estimada.toLocaleString('pt-BR')} hab.
                </option>
              ))}
            </select>
          </div>

          {mode === 'faixa' ? (
            <>
              <div className="lg:col-span-3 space-y-1.5">
                <label
                  htmlFor="input-pop-min"
                  className="block text-xs font-medium text-slate-700"
                >
                  População mínima (hab.)
                </label>
                <input
                  id="input-pop-min"
                  type="number"
                  min={0}
                  step={50000}
                  value={popMinInput}
                  onChange={(e) => setPopMinInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <label
                  htmlFor="input-pop-max"
                  className="block text-xs font-medium text-slate-700"
                >
                  População máxima (hab.)
                </label>
                <input
                  id="input-pop-max"
                  type="number"
                  min={0}
                  step={50000}
                  value={popMaxInput}
                  onChange={(e) => setPopMaxInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="lg:col-span-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyPresetFaixa(POP_MIN_PADRAO, POP_MAX_PADRAO)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  500k – 1M
                </button>
              </div>
            </>
          ) : (
            <div className="lg:col-span-8 flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={buscaCidade}
                  onChange={(e) => setBuscaCidade(e.target.value)}
                  placeholder="Filtrar cidades por nome, UF ou IBGE..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedPeerCodes(
                      municipios
                        .filter(
                          (m) =>
                            m.codigo_ibge !== municipioBase?.codigo_ibge &&
                            m.populacao_estimada >= POP_MIN_PADRAO &&
                            m.populacao_estimada <= POP_MAX_PADRAO
                        )
                        .map((m) => m.codigo_ibge)
                    )
                  }
                  className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap"
                >
                  Faixa 500k–1M
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedPeerCodes(
                      municipios
                        .filter(
                          (m) => m.codigo_ibge !== municipioBase?.codigo_ibge && m.uf === 'SC'
                        )
                        .map((m) => m.codigo_ibge)
                    )
                  }
                  className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap"
                >
                  Apenas SC
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedPeerCodes(
                      municipios
                        .filter((m) => m.codigo_ibge !== municipioBase?.codigo_ibge)
                        .map((m) => m.codigo_ibge)
                    )
                  }
                  className="px-2.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg whitespace-nowrap"
                >
                  Todas ({municipios.length - 1})
                </button>
                {selectedPeerCodes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPeerCodes([])}
                    className="px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Mode A metadata strip OR Mode B peer chips */}
        {mode === 'faixa' ? (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-600 tabular-nums">
                <strong className="text-slate-900">
                  {municipiosNaFaixa.length}{' '}
                  {municipiosNaFaixa.length === 1 ? 'município' : 'municípios'} na faixa
                </strong>{' '}
                ({popMin.toLocaleString('pt-BR')} a {popMax.toLocaleString('pt-BR')} hab.)
                <span aria-hidden="true" className="mx-2 text-slate-300">
                  ·
                </span>
                IBGE Tabela 6579 (Ano-base {anoBaseIbge})
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => applyPresetFaixa(350_000, 1_000_000)}
                  className="text-teal-700 hover:text-teal-900 font-medium whitespace-nowrap"
                >
                  350 mil – 1 milhão
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => applyPresetFaixa(0, 5_000_000)}
                  className="text-teal-700 hover:text-teal-900 font-medium whitespace-nowrap"
                >
                  Todos os {municipios.length} municípios
                </button>
              </div>
            </div>

            {!faixaValida && (
              <p className="text-xs text-rose-700 font-medium">
                A população mínima deve ser menor ou igual à população máxima.
              </p>
            )}

            {faixaValida && municipiosNaFaixa.length > 0 && (
              <p className="text-xs text-slate-500 leading-relaxed">
                Grupo da faixa:{' '}
                {municipiosNaFaixa
                  .map((m) => `${m.nome}/${m.uf} (${formatCompactPop(m.populacao_estimada)})`)
                  .join(' · ')}
              </p>
            )}

            {faixaValida && municipioBase && !baseEstaNaFaixa && municipiosNaFaixa.length > 0 && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {municipioBase.nome} ({municipioBase.populacao_estimada.toLocaleString('pt-BR')}{' '}
                hab.) está fora da faixa selecionada. Os valores da cidade seguem visíveis ao lado
                da média e mediana do grupo, mas posição e percentil só são calculados para
                municípios dentro da faixa.
              </p>
            )}
          </div>
        ) : (
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <p className="text-xs text-slate-600">
              Comparando{' '}
              <strong className="text-teal-900">
                {municipioBase?.nome} ({municipioBase?.uf})
              </strong>{' '}
              contra{' '}
              <strong className="text-slate-900">
                {selectedPeerCodes.length}{' '}
                {selectedPeerCodes.length === 1
                  ? 'município selecionado'
                  : 'municípios selecionados'}
              </strong>
              :
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {candidatosPares.map((city) => {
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
                    {city.nome} ({city.uf}) · {formatCompactPop(city.populacao_estimada)}
                  </button>
                );
              })}
              {candidatosPares.length === 0 && (
                <span className="text-xs text-slate-500">
                  Nenhum município encontrado para "{buscaCidade}".
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ==================== MODE A: FAIXA POPULACIONAL ==================== */}
      {mode === 'faixa' && (
        <>
          {municipiosNaFaixa.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center space-y-2">
              <p className="text-base font-semibold text-slate-900">
                Nenhum município disponível nessa faixa populacional
              </p>
              <p className="text-sm text-slate-500">
                Amplie o intervalo de população IBGE ({anoBaseIbge}) ou restaure a faixa padrão de
                500 mil a 1 milhão de habitantes.
              </p>
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => applyPresetFaixa(POP_MIN_PADRAO, POP_MAX_PADRAO)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar faixa 500 mil – 1 milhão
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* FEPESE Sample Confidence Summary Strip */}
              <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                    Confiança na faixa:
                  </span>
                  <span className="text-emerald-700 font-medium tabular-nums">
                    {resumoConfiancaFaixa.boa} Amostra boa (seguros p/ FEPESE)
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-amber-700 font-medium tabular-nums">
                    {resumoConfiancaFaixa.parcial} Amostra parcial
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-rose-700 font-medium tabular-nums">
                    {resumoConfiancaFaixa.baixa} Cobertura baixa/pendente
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onNavigateAuditoria}
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium whitespace-nowrap self-start sm:self-auto shrink-0"
                >
                  Auditoria das 8 bases
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Active indicator distribution chart with Mean & Median reference lines */}
              {statAtiva && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="pb-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                          Distribuição na Faixa — {statAtiva.meta.label}
                        </h2>
                        <ConfiancaBadge confianca={statAtiva.confianca} showFepeseTag />
                      </div>
                      <p className="text-xs text-slate-500">
                        Fonte oficial: <strong className="text-slate-700">{statAtiva.meta.fonte}</strong>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          ·
                        </span>
                        Competência/Ano-base:{' '}
                        <strong className="font-mono text-slate-700">
                          {statAtiva.anoCompetencia}
                        </strong>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300">
                          ·
                        </span>
                        Amostra:{' '}
                        <strong className="font-mono text-slate-700">
                          {statAtiva.nMunicipiosCalculo} / {statAtiva.totalMunicipiosFaixa}
                        </strong>
                        {statAtiva.meta.menorEMelhor ? ' · Menor valor é melhor' : ''}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 text-xs font-mono tabular-nums shrink-0">
                      <div>
                        <p className="font-sans text-slate-500">{municipioBase?.nome}</p>
                        <p className="text-sm font-semibold text-teal-800">
                          {formatCellValue(statAtiva.valorBase, statAtiva.meta.format)}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-slate-500">Média · Mediana</p>
                        <p className="text-sm font-semibold text-slate-900">
                          {formatCellValue(statAtiva.media, statAtiva.meta.format)}
                          <span className="text-slate-300 mx-1">/</span>
                          <span className="text-sky-700">
                            {formatCellValue(statAtiva.mediana, statAtiva.meta.format)}
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-slate-500">Posição · Percentil</p>
                        <p className="text-sm font-semibold text-slate-900">
                          {statAtiva.posicao !== null
                            ? `${statAtiva.posicao}º/${statAtiva.nMunicipiosCalculo} · P${statAtiva.percentil?.toFixed(0)}`
                            : baseEstaNaFaixa
                            ? 'Sem dado'
                            : 'Fora da faixa'}
                        </p>
                      </div>
                      <div>
                        <p className="font-sans text-slate-500">Amostra (n / N)</p>
                        <p
                          className={`text-sm font-semibold ${
                            statAtiva.confianca.nivel === 'boa'
                              ? 'text-emerald-700'
                              : statAtiva.confianca.nivel === 'parcial'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {statAtiva.nMunicipiosCalculo} / {statAtiva.totalMunicipiosFaixa} (
                          {statAtiva.coberturaPct.toFixed(0)}%)
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Gap para o Alvo (Mediana P50 e Top 20% / P80) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/60">
                    <div>
                      <p className="text-slate-500">Gap para o Alvo · Status</p>
                      <p
                        className={`mt-0.5 text-sm font-semibold ${
                          statAtiva.statusAlvo === 'ACIMA_DO_ALVO'
                            ? 'text-emerald-700'
                            : statAtiva.statusAlvo === 'PROXIMO'
                            ? 'text-amber-700'
                            : statAtiva.statusAlvo === 'ABAIXO_DO_ALVO'
                            ? 'text-rose-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {ROTULO_STATUS_ALVO[statAtiva.statusAlvo]}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                        Ano {statAtiva.anoCompetencia} · {statAtiva.nMunicipiosCalculo}/
                        {statAtiva.totalMunicipiosFaixa} cidades
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">
                        Distância até a Mediana (P50:{' '}
                        <span className="font-mono text-slate-700">
                          {formatCellValue(statAtiva.mediana, statAtiva.meta.format)}
                        </span>
                        )
                      </p>
                      <p className="mt-0.5 font-medium text-slate-900 tabular-nums">
                        {formatarEsforcoAlvo(
                          statAtiva.gapParaMediana,
                          'Mediana',
                          statAtiva.meta.unidade,
                          statAtiva.meta.menorEMelhor
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">
                        Distância até o Top 20% (P80:{' '}
                        <span className="font-mono text-slate-700">
                          {formatCellValue(statAtiva.p80, statAtiva.meta.format)}
                        </span>
                        )
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                        {formatarEsforcoAlvo(
                          statAtiva.gapParaP80,
                          'P80',
                          statAtiva.meta.unidade,
                          statAtiva.meta.menorEMelhor
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Direct FEPESE citation guidance */}
                  <div
                    className={`text-xs rounded-lg px-3.5 py-2 border ${
                      statAtiva.confianca.nivel === 'boa'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : statAtiva.confianca.nivel === 'parcial'
                        ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                        : 'bg-rose-50/80 border-rose-200 text-rose-900'
                    }`}
                  >
                    <strong>Uso em conversa com a FEPESE:</strong> {statAtiva.confianca.nota_fepese}
                  </div>

                  {statAtiva.cidadesComDado.length > 0 ? (
                    <>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                          {municipioBase?.nome}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                          Municípios da faixa
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-4 border-t-2 border-dashed border-slate-900 inline-block" />
                          Média ({formatCellValue(statAtiva.media, statAtiva.meta.format)})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-4 border-t-2 border-dotted border-sky-600 inline-block" />
                          Mediana ({formatCellValue(statAtiva.mediana, statAtiva.meta.format)})
                        </span>
                        {statAtiva.p80 !== null && (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-4 border-t-2 border-dashed border-amber-600 inline-block" />
                            Alvo P80 ({formatCellValue(statAtiva.p80, statAtiva.meta.format)})
                          </span>
                        )}
                      </div>

                      <div style={{ height: `${chartHeightFaixa}px` }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={statAtiva.cidadesComDado.map((c) => ({
                              ...c,
                              label: `${c.nome} (${c.uf})`,
                            }))}
                            layout="vertical"
                            margin={{ top: 8, right: 28, left: 16, bottom: 4 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#E2E8F0"
                              horizontal={false}
                            />
                            <XAxis
                              type="number"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                            />
                            <YAxis
                              type="category"
                              dataKey="label"
                              width={168}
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
                              formatter={(v: number) => [
                                statAtiva.meta.format(v),
                                statAtiva.meta.label,
                              ]}
                            />
                            {statAtiva.media !== null && (
                              <ReferenceLine
                                x={statAtiva.media}
                                stroke="#0F172A"
                                strokeWidth={1.5}
                                strokeDasharray="4 4"
                              />
                            )}
                            {statAtiva.mediana !== null && (
                              <ReferenceLine
                                x={statAtiva.mediana}
                                stroke="#0284C7"
                                strokeWidth={1.5}
                                strokeDasharray="2 2"
                              />
                            )}
                            {statAtiva.p80 !== null && (
                              <ReferenceLine
                                x={statAtiva.p80}
                                stroke="#D97706"
                                strokeWidth={1.5}
                                strokeDasharray="6 3"
                              />
                            )}
                            <Bar dataKey="valor" radius={[0, 4, 4, 0]} barSize={20}>
                              {statAtiva.cidadesComDado.map((entry) => (
                                <Cell
                                  key={entry.codigo_ibge}
                                  fill={entry.isBase ? '#0F766E' : '#94A3B8'}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500 py-8 text-center">
                      Nenhum município da faixa possui dado publicado para este indicador.
                    </p>
                  )}
                </section>
              )}

              {/* Complete 12-indicator statistical summary table */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Resumo Estatístico da Faixa ({popMin.toLocaleString('pt-BR')} –{' '}
                      {popMax.toLocaleString('pt-BR')} hab.)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Exibe fonte oficial, ano-base/competência, amostra exata (n / N) e selo de
                      confiança. Clique na linha para abrir o gráfico.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
                    <button
                      type="button"
                      aria-pressed={somenteSegurosFepese}
                      onClick={() => setSomenteSegurosFepese((prev) => !prev)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        somenteSegurosFepese
                          ? 'bg-emerald-700 border-emerald-700 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Apenas seguros FEPESE ({resumoConfiancaFaixa.boa})
                    </button>

                    <div
                      role="tablist"
                      aria-label="Filtrar indicadores por torre"
                      className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                    >
                      {(
                        [
                          { id: 'todas', label: 'Todas' },
                          { id: 'torre1', label: 'Torre 1' },
                          { id: 'torre2', label: 'Torre 2' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={torreFiltro === tab.id}
                          onClick={() => setTorreFiltro(tab.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            torreFiltro === tab.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                        <th className="py-3 pl-6 pr-3">Indicador · Fonte Oficial · Competência</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          {municipioBase?.nome}
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Média</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Mediana · P80</th>
                        <th className="py-3 px-3 whitespace-nowrap">Gap para o Alvo</th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">
                          Posição · Percentil
                        </th>
                        <th className="py-3 px-3 text-right whitespace-nowrap">Amostra (n / N)</th>
                        <th className="py-3 pl-3 pr-6 whitespace-nowrap">Confiança Amostral</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {estatisticasFiltradas.map((row) => {
                        const isSelected = row.meta.key === selectedMetricKey;
                        const statusAlvoCor =
                          row.statusAlvo === 'ACIMA_DO_ALVO'
                            ? 'text-emerald-700'
                            : row.statusAlvo === 'PROXIMO'
                            ? 'text-amber-700'
                            : row.statusAlvo === 'ABAIXO_DO_ALVO'
                            ? 'text-rose-700'
                            : 'text-slate-400';

                        return (
                          <tr
                            key={row.meta.key}
                            onClick={() => setSelectedMetricKey(row.meta.key)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3.5 pl-6 pr-3">
                              <p className="font-medium text-slate-900">
                                {row.meta.label}
                                {row.meta.menorEMelhor && (
                                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                                    (menor é melhor)
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500">
                                {row.meta.fonte}
                                <span aria-hidden="true" className="mx-1.5 text-slate-300">
                                  ·
                                </span>
                                <span className="font-mono">Ano {row.anoCompetencia}</span>
                              </p>
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono font-semibold tabular-nums text-teal-800 whitespace-nowrap">
                              {formatCellValue(row.valorBase, row.meta.format)}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                              {formatCellValue(row.media, row.meta.format)}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              <span className="text-sky-800">
                                {formatCellValue(row.mediana, row.meta.format)}
                              </span>
                              <p className="text-[11px] text-amber-700">
                                P80: {formatCellValue(row.p80, row.meta.format)}
                              </p>
                            </td>
                            <td className="py-3.5 px-3 text-xs tabular-nums">
                              <p className="font-medium text-slate-900 whitespace-nowrap">
                                {formatarEsforcoAlvo(
                                  row.gapParaP80,
                                  'P80',
                                  row.meta.unidade,
                                  row.meta.menorEMelhor
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500 whitespace-nowrap">
                                <span className={`font-medium ${statusAlvoCor}`}>
                                  {ROTULO_STATUS_ALVO[row.statusAlvo]}
                                </span>
                                {row.gapParaMediana !== null && (
                                  <>
                                    <span aria-hidden="true" className="mx-1 text-slate-300">
                                      ·
                                    </span>
                                    <span>
                                      {formatarEsforcoAlvo(
                                        row.gapParaMediana,
                                        'Mediana',
                                        row.meta.unidade,
                                        row.meta.menorEMelhor
                                      )}
                                    </span>
                                  </>
                                )}
                              </p>
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {row.posicao !== null && row.percentil !== null ? (
                                <>
                                  <span className="font-semibold text-slate-900">
                                    {row.posicao}º / {row.nMunicipiosCalculo}
                                  </span>
                                  <span aria-hidden="true" className="mx-1.5 text-slate-300">
                                    ·
                                  </span>
                                  <span className="text-xs text-slate-600">
                                    P{row.percentil.toFixed(0)}
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  {baseEstaNaFaixa ? 'Sem dado' : 'Fora da faixa'}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                              <span className="font-semibold text-slate-900">
                                {row.nMunicipiosCalculo} / {row.totalMunicipiosFaixa}
                              </span>
                              <span className="text-slate-400 ml-1">
                                ({row.coberturaPct.toFixed(0)}%)
                              </span>
                            </td>
                            <td className="py-3.5 pl-3 pr-6 whitespace-nowrap">
                              <ConfiancaBadge confianca={row.confianca} showFepeseTag compact />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}

      {/* ==================== MODE B: COMPARAÇÃO LIVRE ==================== */}
      {mode === 'livre' && (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div
              role="tablist"
              aria-label="Selecionar indicador público para ranking"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
            >
              {INDICADORES_PUBLICOS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={selectedMetricKey === item.key}
                  onClick={() => {
                    setSelectedMetricKey(item.key);
                    setSortField(item.key);
                    setSortDirection(item.menorEMelhor ? 'asc' : 'desc');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedMetricKey === item.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.shortLabel}
                </button>
              ))}
            </div>

            <div className="pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Comparação — {metricaAtiva.label}
                  </h2>
                  <ConfiancaBadge confianca={confiancaLivre} showFepeseTag compact />
                </div>
                <p className="text-xs text-slate-500">
                  Fonte oficial: <strong className="text-slate-700">{metricaAtiva.fonte}</strong> ·
                  Competência: <strong className="font-mono text-slate-700">{anoMetricaAtiva}</strong>{' '}
                  · Amostra:{' '}
                  <strong className="font-mono text-slate-700">
                    {chartLivre.length} / {activeMunicipiosLivre.length}
                  </strong>{' '}
                  cidades selecionadas
                  {metricaAtiva.menorEMelhor ? ' · Menor valor é melhor' : ''}
                </p>
              </div>
              {municipioBase && (
                <div className="text-xs text-slate-600 font-mono tabular-nums shrink-0">
                  {municipioBase.nome}:{' '}
                  <strong className="text-teal-800">
                    {formatCellValue(municipioBase[metricaAtiva.key], metricaAtiva.format)}
                  </strong>
                  {mediaParesLivre && (
                    <>
                      <span aria-hidden="true" className="mx-2 text-slate-300">
                        ·
                      </span>
                      Média {mediaParesLivre.n} pares:{' '}
                      <strong>{metricaAtiva.format(mediaParesLivre.valor)}</strong>
                    </>
                  )}
                </div>
              )}
            </div>

            {chartLivre.length > 0 ? (
              <div style={{ height: `${chartHeightLivre}px` }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartLivre}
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
                      width={168}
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
                      formatter={(v: number) => [metricaAtiva.format(v), metricaAtiva.label]}
                    />
                    <Bar dataKey="valor" radius={[0, 4, 4, 0]} barSize={20}>
                      {chartLivre.map((entry) => (
                        <Cell
                          key={entry.codigo_ibge}
                          fill={entry.isBase ? '#0F766E' : '#94A3B8'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">
                Nenhuma das cidades selecionadas possui registro público para este indicador.
              </p>
            )}
          </section>

          {/* Complete sortable matrix */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Matriz Comparativa Ordenável ({sortedTableLivre.length}{' '}
                  {sortedTableLivre.length === 1 ? 'município' : 'municípios'})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cada coluna informa o ano-base e a amostra real n/N; células com “—” indicam
                  ausência na fonte original
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                Ordenação: {MATRIX_COLUMNS.find((c) => c.field === sortField)?.label} (
                {sortDirection === 'desc' ? 'maior → menor' : 'menor → maior'})
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                    {MATRIX_COLUMNS.map((col, idx) => {
                      const isSorted = sortField === col.field;
                      const nValid = col.metricKey
                        ? contagemValidosColuna[col.metricKey]
                        : undefined;
                      const metaCol = col.metricKey ? metaPorKey.get(col.metricKey) : undefined;
                      const anoCol = metaCol
                        ? anosPorIndicador[metaCol.codigoApi] ?? metaCol.anoCompetencia
                        : col.field === 'populacao_estimada'
                        ? anoBaseIbge
                        : undefined;
                      const paddingClass =
                        idx === 0
                          ? 'pl-6 pr-3'
                          : idx === MATRIX_COLUMNS.length - 1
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
                          {(nValid !== undefined || anoCol !== undefined) && (
                            <div
                              className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                                nValid !== undefined && nValid < activeMunicipiosLivre.length
                                  ? 'text-amber-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              {anoCol ? `${anoCol}` : ''}
                              {nValid !== undefined
                                ? `${anoCol ? ' · ' : ''}${nValid}/${activeMunicipiosLivre.length}`
                                : ''}
                            </div>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {sortedTableLivre.map((m) => {
                    const isBase = m.codigo_ibge === municipioBase?.codigo_ibge;
                    return (
                      <tr
                        key={m.codigo_ibge}
                        className={isBase ? 'bg-teal-50/50 font-medium' : 'hover:bg-slate-50'}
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
                          {formatCellValue(m.receita_per_capita, formatarMoeda)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(m.investimento_per_capita, formatarMoeda)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(m.coleta_esgoto_pct, (v) => `${v.toFixed(1)}%`)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(m.ideb_anos_iniciais, (v) => v.toFixed(1))}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(
                            m.cobertura_atencao_basica_pct,
                            (v) => `${v.toFixed(1)}%`
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(
                            m.indice_transparencia_tcesc,
                            (v) => `${v.toFixed(1)}%`
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatCellValue(m.pct_despesa_ti_126, (v) => `${v.toFixed(2)}%`)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(m.banda_larga_fixa_scm_100hab, (v) => v.toFixed(2))}
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatCellValue(
                            m.tempo_abertura_empresas_horas,
                            (v) => `${v.toFixed(1)} h`
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
