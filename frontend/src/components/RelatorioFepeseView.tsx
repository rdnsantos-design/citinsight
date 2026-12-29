import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, FileWarning, Printer } from 'lucide-react';
import {
  ANO_BASE_IBGE_PADRAO,
  FAIXA_POP_MAX_PADRAO,
  FAIXA_POP_MIN_PADRAO,
  INDICADORES_PUBLICOS,
  BenchmarkMetricKey,
  MunicipioBenchmark,
} from '../data/citinsightData';
import type { DataSourceMode } from '../hooks/useCitinsightData';
import type { ApiAuditoriaOnda1, ApiMedicao } from '../services/api';
import {
  calcularEstatisticasFaixa,
  calcularSerieHistoricaLocal,
  filtrarPorFaixaPopulacional,
  resolverAnosPorIndicador,
} from '../utils/benchmarkStats';
import { ConfiancaBadge } from './ConfiancaBadge';
import { AvisoModeloReferenciaBanner } from './SeletorCidade';

interface RelatorioFepeseViewProps {
  mode: DataSourceMode;
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  auditoria: ApiAuditoriaOnda1;
  lastSyncLabel: string;
  onBack: () => void;
}

const INDICADORES_HISTORICO_RESUMO: BenchmarkMetricKey[] = [
  'receita_per_capita',
  'investimento_per_capita',
  'coleta_esgoto_pct',
  'ideb_anos_iniciais',
  'pct_despesa_ti_126',
  'tempo_abertura_empresas_horas',
];

export const RelatorioFepeseView: React.FC<RelatorioFepeseViewProps> = ({
  mode,
  municipios,
  medicoes,
  auditoria,
  lastSyncLabel,
  onBack,
}) => {
  const [codigoBase, setCodigoBase] = useState<string>('4209102');
  const [popMin, setPopMin] = useState<number>(FAIXA_POP_MIN_PADRAO);
  const [popMax, setPopMax] = useState<number>(FAIXA_POP_MAX_PADRAO);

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

  const municipiosFaixa = useMemo(
    () => filtrarPorFaixaPopulacional(municipios, popMin, popMax),
    [municipios, popMin, popMax]
  );

  const anosPorIndicador = useMemo(() => resolverAnosPorIndicador(medicoes), [medicoes]);

  const estatisticas = useMemo(
    () => calcularEstatisticasFaixa(municipiosFaixa, municipioBase, anosPorIndicador),
    [municipiosFaixa, municipioBase, anosPorIndicador]
  );

  const segurosFepese = useMemo(
    () => estatisticas.filter((e) => e.confianca.seguro_fepese),
    [estatisticas]
  );
  const comRessalva = useMemo(
    () => estatisticas.filter((e) => !e.confianca.seguro_fepese),
    [estatisticas]
  );

  const linhasHistoricas = useMemo(() => {
    const cod = municipioBase?.codigo_ibge ?? '4209102';
    return INDICADORES_HISTORICO_RESUMO.map((key) => {
      const meta = INDICADORES_PUBLICOS.find((i) => i.key === key)!;
      const pontos = calcularSerieHistoricaLocal(
        municipiosFaixa,
        medicoes,
        meta,
        cod,
        [],
        2019,
        2025
      );
      const porAno = Object.fromEntries(pontos.map((p) => [p.ano, p]));
      const validos = pontos.filter((p) => p.valorBase !== null);
      const primeiro = validos[0] ?? null;
      const ultimo = validos[validos.length - 1] ?? null;
      const variacaoPct =
        primeiro?.valorBase !== null &&
        ultimo?.valorBase !== null &&
        primeiro &&
        ultimo &&
        primeiro.ano !== ultimo.ano &&
        primeiro.valorBase !== 0
          ? ((ultimo.valorBase - primeiro.valorBase) / primeiro.valorBase) * 100
          : null;
      return { meta, porAno, ultimo, variacaoPct };
    });
  }, [municipiosFaixa, medicoes, municipioBase]);

  const dataEmissao = useMemo(
    () =>
      new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  return (
    <div className="space-y-6">
      {/* Barra de ações (oculta na impressão PDF) */}
      <div className="print:hidden flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar
          </button>

          <select
            aria-label="Selecionar município do relatório"
            value={municipioBase?.codigo_ibge ?? ''}
            onChange={(e) => setCodigoBase(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-600"
          >
            {municipiosOrdenados.map((m) => (
              <option key={m.codigo_ibge} value={m.codigo_ibge}>
                {m.nome} ({m.uf})
              </option>
            ))}
          </select>

          <select
            aria-label="Selecionar faixa populacional do relatório"
            value={`${popMin}-${popMax}`}
            onChange={(e) => {
              const [minStr, maxStr] = e.target.value.split('-');
              setPopMin(Number(minStr));
              setPopMax(Number(maxStr));
            }}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-600"
          >
            <option value="500000-1000000">Faixa 500 mil – 1 milhão hab. (IBGE {ANO_BASE_IBGE_PADRAO})</option>
            <option value="350000-1000000">Faixa 350 mil – 1 milhão hab. (incl. Sul)</option>
            <option value="0-5000000">Todos os {municipios.length} municípios no banco</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4" />
          Imprimir / Salvar PDF (FEPESE)
        </button>
      </div>

      {/* Aviso discreto quando cidade ativa não for Joinville */}
      <AvisoModeloReferenciaBanner />

      {/* Documento Executivo Imprimível */}
      <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-10 print:border-0 print:p-0 print:rounded-none space-y-8">
        {/* Cabeçalho do Relatório */}
        <header className="pb-6 border-b border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                CitInsight · Nota Técnica de Benchmarking Público (FEPESE)
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {municipioBase?.nome ?? 'Joinville'} ({municipioBase?.uf ?? 'SC'}) — Diagnóstico
                Comparativo
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Benchmarking exclusivo com bases públicas/abertas na faixa de{' '}
                <span className="font-mono font-medium text-slate-800">
                  {popMin.toLocaleString('pt-BR')} a {popMax.toLocaleString('pt-BR')} hab.
                </span>{' '}
                (IBGE Tabela 6579 · {ANO_BASE_IBGE_PADRAO})
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-slate-500 space-y-0.5 shrink-0">
              <p className="font-medium text-slate-800">Emitido em {dataEmissao}</p>
              <p className="font-mono">IBGE {municipioBase?.codigo_ibge}</p>
              <p>
                {mode === 'live'
                  ? `API FastAPI ao vivo · ${lastSyncLabel}`
                  : 'Snapshot consolidado de bases abertas'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-lg">
              <p className="text-xs text-slate-500">População IBGE ({ANO_BASE_IBGE_PADRAO})</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900">
                {municipioBase?.populacao_estimada.toLocaleString('pt-BR')} hab
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Grupo de comparação: {municipiosFaixa.length} municípios na faixa
              </p>
            </div>

            <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-lg">
              <p className="text-xs text-emerald-800 font-medium">
                Indicadores seguros p/ citar à FEPESE
              </p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-900">
                {segurosFepese.length} de {estatisticas.length}
              </p>
              <p className="text-[11px] text-emerald-800/80 mt-0.5">
                Cobertura ≥ 90% na faixa selecionada (Amostra boa)
              </p>
            </div>

            <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-lg">
              <p className="text-xs text-amber-900 font-medium">
                Indicadores com ressalva amostral
              </p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-amber-950">
                {comRessalva.length} de {estatisticas.length}
              </p>
              <p className="text-[11px] text-amber-900/80 mt-0.5">
                Citar sempre informando n/N e escopo da base
              </p>
            </div>
          </div>
        </header>

        {/* Seção 1: Scorecard de Benchmarking */}
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              1. Scorecard de Benchmarking na Faixa ({municipiosFaixa.length} municípios)
            </h2>
            <p className="text-xs text-slate-500">
              Média, cidade do meio, posição e confiança amostral exata (<span className="font-mono">n / N</span>) por indicador público
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs print:text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                  <th className="py-2.5 pl-4 pr-3">Indicador · Fonte/Ano</th>
                  <th className="py-2.5 px-3 text-right">{municipioBase?.nome}</th>
                  <th className="py-2.5 px-3 text-right">Média</th>
                  <th className="py-2.5 px-3 text-right">Cidade do meio</th>
                  <th className="py-2.5 px-3 text-right">Posição</th>
                  <th className="py-2.5 px-3 text-right">Amostra</th>
                  <th className="py-2.5 pl-3 pr-4">Confiança</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {estatisticas.map((item) => (
                  <tr key={item.meta.key}>
                    <td className="py-2.5 pl-4 pr-3">
                      <p className="font-medium text-slate-900">{item.meta.label}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.meta.fonte} · {item.anoCompetencia}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-teal-800 whitespace-nowrap">
                      {item.valorBase !== null ? item.meta.format(item.valorBase) : 'N/D'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.media !== null ? item.meta.format(item.media) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.mediana !== null ? item.meta.format(item.mediana) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.posicao !== null
                        ? `${item.posicao}º (${item.percentil?.toFixed(0)}%)`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {item.nMunicipiosCalculo}/{item.totalMunicipiosFaixa}
                    </td>
                    <td className="py-2.5 pl-3 pr-4">
                      <ConfiancaBadge confianca={item.confianca} showFepeseTag compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Seção 2: Evolução Histórica 2019–2025 */}
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              2. Evolução Histórica de {municipioBase?.nome} (2019–2025)
            </h2>
            <p className="text-xs text-slate-500">
              Principais marcos anuais das Duas Torres — células com &ldquo;—&rdquo; indicam anos
              sem fonte oficial carregada (ex.: ciclos bienais do IDEB). Valores em R$ são os de cada
              ano, sem descontar a inflação
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs print:text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                  <th className="py-2.5 pl-4 pr-3">Indicador</th>
                  <th className="py-2.5 px-3 text-right">2019</th>
                  <th className="py-2.5 px-3 text-right">2021</th>
                  <th className="py-2.5 px-3 text-right">2023</th>
                  <th className="py-2.5 px-3 text-right">2024</th>
                  <th className="py-2.5 px-3 text-right">2025</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Δ Período</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {linhasHistoricas.map(({ meta, porAno, variacaoPct }) => (
                  <tr key={meta.key}>
                    <td className="py-2.5 pl-4 pr-3">
                      <span className="font-medium text-slate-900">{meta.shortLabel}</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">({meta.fonte})</span>
                    </td>
                    {[2019, 2021, 2023, 2024, 2025].map((ano) => {
                      const val = porAno[ano]?.valorBase ?? null;
                      return (
                        <td
                          key={ano}
                          className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap"
                        >
                          {val !== null ? meta.format(val) : '—'}
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-3 pr-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {variacaoPct !== null
                        ? `${variacaoPct >= 0 ? '+' : ''}${variacaoPct.toFixed(1)}%`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Seção 3: Auditoria das 8 Bases e Ressalvas FEPESE */}
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              3. Auditoria das 8 Bases Públicas (Onda 1) e Ressalvas Metodológicas
            </h2>
            <p className="text-xs text-slate-500">
              Situação real de carregamento no banco ({auditoria.resumo_bases.carregadas} de{' '}
              {auditoria.resumo_bases.total} bases com registros ativos em{' '}
              {auditoria.total_municipios_banco} municípios)
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs print:text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                  <th className="py-2.5 pl-4 pr-3">Base Pública</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Municípios (n/N)</th>
                  <th className="py-2.5 px-3">Anos Carregados</th>
                  <th className="py-2.5 pl-3 pr-4">Escopo / Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditoria.bases.map((base) => (
                  <tr key={base.id}>
                    <td className="py-2 pl-4 pr-3 font-medium text-slate-900 whitespace-nowrap">
                      {base.nome}{' '}
                      <span className="font-normal text-slate-500">({base.torre})</span>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {base.status === 'carregada' ? (
                        <span className="text-emerald-800 font-medium">Carregada</span>
                      ) : (
                        <span className="text-rose-700 font-medium">Pendente/Vazia</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {base.municipios_com_dado}/{base.total_municipios_banco}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {base.anos_competencia.length > 0
                        ? base.anos_competencia.length > 3
                          ? `${base.anos_competencia[0]}–${
                              base.anos_competencia[base.anos_competencia.length - 1]
                            }`
                          : base.anos_competencia.join(', ')
                        : '—'}
                    </td>
                    <td className="py-2 pl-3 pr-4 text-slate-600">{base.escopo_observacao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-1.5 text-xs text-emerald-950">
              <p className="font-semibold flex items-center gap-1.5 text-emerald-900">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Seguro citar na reunião com a FEPESE
              </p>
              <p className="leading-relaxed">
                Estatísticas fiscais (<strong>Siconfi DCA</strong>: Receita, Despesa e Investimento
                per capita) e base populacional (<strong>IBGE Tabela 6579 · {ANO_BASE_IBGE_PADRAO}</strong>) possuem
                cobertura integral das <strong>{municipiosFaixa.length} cidades</strong> na faixa
                selecionada, permitindo citar média, cidade do meio, posição e percentil sem viés amostral.
              </p>
            </div>

            <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-lg space-y-1.5 text-xs text-amber-950">
              <p className="font-semibold flex items-center gap-1.5 text-amber-900">
                <FileWarning className="w-4 h-4 shrink-0" />
                Ressalvas obrigatórias (transparência metodológica)
              </p>
              <p className="leading-relaxed">
                Saneamento, atenção primária, transparência, Anatel e RedeSIM vêm da planilha oficial do{' '}
                <strong>CLP 2026</strong>, que republica as fontes. Exibir sempre o{' '}
                <span className="font-mono">n/N</span> ao citar. Anos sem publicação oficial (como IDEB em anos pares) nunca são estimados ou zerados.
              </p>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
};
