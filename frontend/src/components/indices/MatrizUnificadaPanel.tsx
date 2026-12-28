import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Layers,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  MATRIZ_UNIFICADA_RESUMO,
  type MatrizUnificadaTema,
} from '../../data/matrizUnificadaData';
import { SeloDesatualizado } from '../dados/DadoDesatualizado';

type FiltroSobreposicao = 'todos' | '3' | '2plus' | '1';

export const MatrizUnificadaPanel: React.FC = () => {
  const [sobreposicaoFiltro, setSobreposicaoFiltro] = useState<FiltroSobreposicao>('todos');
  const [fonteFiltro, setFonteFiltro] = useState<string>('');
  const [pastaFiltro, setPastaFiltro] = useState<string>('');
  const [macroAreaFiltro, setMacroAreaFiltro] = useState<string>('');
  const [busca, setBusca] = useState<string>('');
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({});

  const resumo = MATRIZ_UNIFICADA_RESUMO;

  const macroAreasUnicas = useMemo(
    () => Array.from(new Set(resumo.temas.map((t) => t.macroArea))).sort(),
    [resumo.temas]
  );

  const pastasUnicas = useMemo(
    () => Array.from(new Set(resumo.temas.map((t) => t.pastaPrincipal))).sort(),
    [resumo.temas]
  );

  const temasFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return resumo.temas.filter((t) => {
      if (sobreposicaoFiltro === '3' && t.qtdIndices !== 3) return false;
      if (sobreposicaoFiltro === '2plus' && t.qtdIndices < 2) return false;
      if (sobreposicaoFiltro === '1' && t.qtdIndices !== 1) return false;
      if (fonteFiltro && t.fonteNormalizada !== fonteFiltro) return false;
      if (pastaFiltro && t.pastaPrincipal !== pastaFiltro) return false;
      if (macroAreaFiltro && t.macroArea !== macroAreaFiltro) return false;
      if (q) {
        const hay = [
          t.temaNome,
          t.macroArea,
          t.fonteNormalizada,
          t.pastaPrincipal,
          ...t.pastasCorresponsaveis,
          ...t.ips.map((i) => i.nome),
          ...t.iegm.map((i) => `${i.codigo} ${i.nome}`),
          ...t.csc.map((i) => `${i.nome} ${i.codigoIso ?? ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resumo.temas, sobreposicaoFiltro, fonteFiltro, pastaFiltro, macroAreaFiltro, busca]);

  const toggleExpand = (temaId: string) => {
    setExpandidos((prev) => ({ ...prev, [temaId]: !prev[temaId] }));
  };

  const renderIndicadorCount = (count: number, label: string) => {
    if (count === 0) return <span className="text-slate-300">—</span>;
    return (
      <span className="font-semibold text-slate-900 tabular-nums">
        {count} <span className="font-normal text-slate-500">{label}</span>
      </span>
    );
  };

  const renderDetalheTema = (t: MatrizUnificadaTema) => (
    <tr className="bg-slate-50/70">
      <td colSpan={7} className="p-4 border-t border-slate-100">
        <div className="space-y-3">
          <div className="text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Alavancagem de coleta:</span> {t.alavancagemNota}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {/* IPS 2026 */}
            <div className="bg-white border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                IPS Brasil 2026 ({t.ips.length})
              </div>
              {t.ips.length === 0 ? (
                <p className="text-xs text-slate-400">Não consta no IPS Brasil 2026.</p>
              ) : (
                <ul className="space-y-1.5">
                  {t.ips.map((item) => (
                    <li key={item.codigo} className="text-xs text-slate-700 leading-snug">
                      <div className="font-medium text-slate-900">{item.nome}</div>
                      <SeloDesatualizado chave={`ips-${item.codigo}`} />
                      <div className="text-[11px] text-slate-500 flex items-center justify-between gap-2">
                        <span>{item.componente}</span>
                        <span className="font-semibold text-slate-800 tabular-nums shrink-0">
                          {item.valorJoinville2026 !== null
                            ? `${item.valorJoinville2026.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${item.unidade}`
                            : 's/ dado'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* IEGM Brasil */}
            <div className="bg-white border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                IEGM TCE-SC ({t.iegm.length})
              </div>
              {t.iegm.length === 0 ? (
                <p className="text-xs text-slate-400">Não vinculado diretamente a dimensão do IEGM.</p>
              ) : (
                <ul className="space-y-1.5">
                  {t.iegm.map((dim) => (
                    <li key={dim.codigo} className="text-xs text-slate-700 leading-snug">
                      <div className="font-medium text-slate-900">
                        {dim.codigo} · {dim.nome}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        Média SC/TCESC 2024:{' '}
                        {dim.notaSc2024 !== null
                          ? `${dim.notaSc2024.toFixed(2).replace('.', ',')} (Faixa ${dim.faixaSc2024 ?? '—'})`
                          : 's/ dado'}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* CSC 2026 */}
            <div className="bg-white border border-slate-200 rounded-lg p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Ranking CSC 2026 ({t.csc.length})
              </div>
              {t.csc.length === 0 ? (
                <p className="text-xs text-slate-400">Não consta nos 75 indicadores do CSC 2026.</p>
              ) : (
                <ul className="space-y-1.5">
                  {t.csc.map((ind) => (
                    <li key={ind.id} className="text-xs text-slate-700 leading-snug">
                      <div className="font-medium text-slate-900">
                        #{ind.numero} · {ind.nome}
                      </div>
                      <SeloDesatualizado chave={`csc-${ind.id}`} />
                      <div className="text-[11px] text-slate-500">
                        {ind.eixo} · {ind.codigoIso ?? 'Sem ISO'} · {ind.fonteOficial}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </td>
    </tr>
  );

  return (
    <div className="space-y-6">
      {/* KPIs Executivos da Deduplicação */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Base Bruta Integrada</span>
            <Layers className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {resumo.totalBruto}
            </span>
            <span className="text-xs text-slate-500">itens somados</span>
          </div>
          <p className="mt-2 text-xs text-slate-600 tabular-nums">
            {resumo.totalIpsAtivos2026} IPS 2026 · {resumo.totalIegmDimensoes} dimensões IEGM · {resumo.totalCsc2026}{' '}
            indicadores CSC 2026.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Temas Canônicos Únicos</span>
            <Sparkles className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-blue-700 tabular-nums">
              {resumo.totalTemasUnicos}
            </span>
            <span className="text-xs font-semibold text-emerald-700 tabular-nums">
              -{resumo.reducaoColetaPct.toFixed(1).replace('.', ',')}% esforço
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Eliminação de coletas duplicadas ao consolidar indicadores equivalentes por fonte oficial.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Alta Alavancagem (2 ou 3 índices)</span>
            <Database className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {resumo.temasEm2OuMais}
            </span>
            <span className="text-xs text-slate-600 tabular-nums">
              ({resumo.temasEm3Indices} em 3 índices · {resumo.temasEm2Indices} em 2)
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Cada atualização nestes temas movimenta dois ou três rankings nacionais simultaneamente.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Temas Exclusivos (1 índice)</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {resumo.temasExclusivos1Indice}
            </span>
            <span className="text-xs text-slate-500">específicos</span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Indicadores próprios de apenas um índice (ex.: liberdade individual no IPS ou 5G/startups no CSC).
          </p>
        </div>
      </div>

      {/* Fontes Oficiais com Maior Alavancagem */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Fontes Oficiais com Maior Alavancagem Multi-Índice
            </h3>
            <p className="text-xs text-slate-500">
              Clique em uma fonte para filtrar a matriz abaixo e ver todos os indicadores alimentados por uma única
              extração.
            </p>
          </div>
          {fonteFiltro && (
            <button
              type="button"
              onClick={() => setFonteFiltro('')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              Limpar filtro de fonte ({fonteFiltro})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {resumo.fontesResumo.slice(0, 8).map((f) => {
            const ativo = fonteFiltro === f.fonte;
            return (
              <button
                key={f.fonte}
                type="button"
                onClick={() => setFonteFiltro(ativo ? '' : f.fonte)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  ativo
                    ? 'bg-blue-50/80 border-blue-400'
                    : 'bg-slate-50/50 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 truncate">{f.fonte}</span>
                  <span className="text-[11px] font-semibold text-blue-700 tabular-nums shrink-0">
                    {f.temasMultiIndice} multi
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-slate-600 tabular-nums">
                  {f.totalTemas} temas · IPS {f.qtdIps} · IEGM {f.qtdIegm} · CSC {f.qtdCsc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabela Principal — Matriz Unificada */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'todos', label: `Todos (${resumo.totalTemasUnicos})` },
                { id: '3', label: `3 índices (${resumo.temasEm3Indices})` },
                { id: '2plus', label: `2+ índices (${resumo.temasEm2OuMais})` },
                { id: '1', label: `Exclusivos 1 índice (${resumo.temasExclusivos1Indice})` },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setSobreposicaoFiltro(btn.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  sobreposicaoFiltro === btn.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar tema, indicador ou ISO..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 w-56"
              />
            </div>
            <select
              value={macroAreaFiltro}
              onChange={(e) => setMacroAreaFiltro(e.target.value)}
              aria-label="Filtrar por macro-área"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="">Todas as Macro-áreas</option>
              {macroAreasUnicas.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={fonteFiltro}
              onChange={(e) => setFonteFiltro(e.target.value)}
              aria-label="Filtrar por fonte primária"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="">Todas as Fontes</option>
              {resumo.fontesResumo.map((f) => (
                <option key={f.fonte} value={f.fonte}>
                  {f.fonte}
                </option>
              ))}
            </select>
            <select
              value={pastaFiltro}
              onChange={(e) => setPastaFiltro(e.target.value)}
              aria-label="Filtrar por Pasta principal"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="">Todas as Pastas</option>
              {pastasUnicas.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-xs text-slate-500 tabular-nums">
          Exibindo <span className="font-semibold text-slate-800">{temasFiltrados.length}</span> temas canônicos
          (clique em qualquer linha para abrir os indicadores exatos em IPS, IEGM e CSC).
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                <th className="py-2.5 px-3 w-8" />
                <th className="py-2.5 px-3">Tema Canônico &amp; Macro-área</th>
                <th className="py-2.5 px-3 w-36">Fonte Primária</th>
                <th className="py-2.5 px-3 w-24 text-center">IPS 2026</th>
                <th className="py-2.5 px-3 w-24 text-center">IEGM</th>
                <th className="py-2.5 px-3 w-24 text-center">CSC 2026</th>
                <th className="py-2.5 px-3 w-40">Pasta Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {temasFiltrados.map((t) => {
                const aberto = Boolean(expandidos[t.temaId]);
                return (
                  <React.Fragment key={t.temaId}>
                    <tr
                      onClick={() => toggleExpand(t.temaId)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 text-slate-400">
                        {aberto ? (
                          <ChevronDown className="w-4 h-4 text-slate-600" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 flex items-center gap-2">
                          <span>{t.temaNome}</span>
                          {t.qtdIndices === 3 && (
                            <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                              · 3 índices
                            </span>
                          )}
                          {t.qtdIndices === 2 && (
                            <span className="text-[11px] font-semibold text-blue-700 shrink-0">
                              · 2 índices
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{t.macroArea}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <div className="font-medium">{t.fonteNormalizada}</div>
                        {t.fontesSecundarias.length > 0 && (
                          <div className="text-[11px] text-slate-400 truncate">
                            +{t.fontesSecundarias.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {renderIndicadorCount(t.ips.length, 'ind.')}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {t.iegm.length > 0 ? (
                          <span className="font-semibold text-slate-900">
                            {t.iegm.map((d) => d.codigo).join(', ')}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {renderIndicadorCount(t.csc.length, 'ind.')}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{t.pastaPrincipal}</div>
                        {t.pastasCorresponsaveis.length > 0 && (
                          <div className="text-[11px] text-slate-500">
                            {t.pastasCorresponsaveis.join(', ')}
                          </div>
                        )}
                      </td>
                    </tr>
                    {aberto && renderDetalheTema(t)}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
