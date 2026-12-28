import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Filter,
  Info,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  CSC_EIXOS_2026,
  CSC_INDICADORES_2026,
  CSC_JOINVILLE_EIXOS_2024,
  CSC_JOINVILLE_RESUMO,
  CSC_METODOLOGIA,
  CSC_TOP100_2026,
  type RegiaoBrasil,
} from '../../data/cscRankingData';
import { CSC_2026_JOINVILLE } from '../../data/csc2026Data';
import { AvisoModeloReferenciaBanner } from '../SeletorCidade';
import { SeloDesatualizado } from '../dados/DadoDesatualizado';

type CscSubTab = 'top100' | 'eixos' | 'catalogo';
type RecorteRapido = 'todos' | 'sc' | 'sul' | 'destaques';

export const CscRankingPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<CscSubTab>('top100');

  // Filtros do Top 100
  const [recorteRapido, setRecorteRapido] = useState<RecorteRapido>('todos');
  const [ufFiltro, setUfFiltro] = useState<string>('');
  const [regiaoFiltro, setRegiaoFiltro] = useState<string>('');
  const [buscaCidade, setBuscaCidade] = useState<string>('');

  // Filtros do Catálogo 75 Indicadores
  const [eixoFiltro, setEixoFiltro] = useState<string>('');
  const [fonteFiltro, setFonteFiltro] = useState<string>('');
  const [normaFiltro, setNormaFiltro] = useState<string>('');
  const [pastaFiltro, setPastaFiltro] = useState<string>('');
  const [buscaIndicador, setBuscaIndicador] = useState<string>('');

  const ufsDisponiveis = useMemo(
    () => Array.from(new Set(CSC_TOP100_2026.map((c) => c.uf))).sort(),
    []
  );

  const regioesDisponiveis: RegiaoBrasil[] = [
    'Sul',
    'Sudeste',
    'Centro-Oeste',
    'Nordeste',
    'Norte',
  ];

  const cidadesFiltradas = useMemo(() => {
    const q = buscaCidade.trim().toLowerCase();
    return CSC_TOP100_2026.filter((c) => {
      if (recorteRapido === 'sc' && c.uf !== 'SC') return false;
      if (recorteRapido === 'sul' && c.regiao !== 'Sul') return false;
      if (recorteRapido === 'destaques' && !c.destaque2026) return false;
      if (ufFiltro && c.uf !== ufFiltro) return false;
      if (regiaoFiltro && c.regiao !== regiaoFiltro) return false;
      if (q && !`${c.cidade} ${c.uf} ${c.regiao}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [recorteRapido, ufFiltro, regiaoFiltro, buscaCidade]);

  const eixosUnicos = useMemo(
    () => Array.from(new Set(CSC_INDICADORES_2026.map((i) => i.eixo))),
    []
  );
  const fontesUnicas = useMemo(
    () => Array.from(new Set(CSC_INDICADORES_2026.map((i) => i.fonteNormalizada))).sort(),
    []
  );
  const normasUnicas = useMemo(
    () => Array.from(new Set(CSC_INDICADORES_2026.map((i) => i.baseNormativa))),
    []
  );
  const pastasUnicas = useMemo(
    () => Array.from(new Set(CSC_INDICADORES_2026.map((i) => i.pastaPrincipal))).sort(),
    []
  );

  const indicadoresFiltrados = useMemo(() => {
    const q = buscaIndicador.trim().toLowerCase();
    return CSC_INDICADORES_2026.filter((ind) => {
      if (eixoFiltro && ind.eixo !== eixoFiltro) return false;
      if (fonteFiltro && ind.fonteNormalizada !== fonteFiltro) return false;
      if (normaFiltro && ind.baseNormativa !== normaFiltro) return false;
      if (pastaFiltro && ind.pastaPrincipal !== pastaFiltro) return false;
      if (q) {
        const hay = `${ind.nome} ${ind.eixo} ${ind.codigoIso ?? ''} ${ind.fonteOficial} ${ind.pastaPrincipal} ${ind.pastasCorresponsaveis.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [eixoFiltro, fonteFiltro, normaFiltro, pastaFiltro, buscaIndicador]);

  const aplicarRecorteRapido = (recorte: RecorteRapido) => {
    setRecorteRapido(recorte);
    if (recorte === 'sc') {
      setUfFiltro('');
      setRegiaoFiltro('');
    } else if (recorte === 'sul') {
      setUfFiltro('');
      setRegiaoFiltro('');
    }
  };

  return (
    <div className="space-y-6">
      <AvisoModeloReferenciaBanner />

      {/* KPIs Executivos — Joinville no Ranking CSC 2024 & 2026 */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Ranking CSC 2026 · Top 100 Brasil</span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {CSC_2026_JOINVILLE.posicaoTop100}º
            </span>
            <span className="text-xs font-semibold text-teal-800 tabular-nums">
              Nota 2026: {CSC_2026_JOINVILLE.nota2026.toLocaleString('pt-BR')}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Posição oficial de Joinville (IBGE {CSC_2026_JOINVILLE.ibge}) no Top 100 nacional divulgado pelo Connected Smart Cities.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Recorte Estadual & Região Sul</span>
            <Building2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {CSC_JOINVILLE_RESUMO.posicaoSc2026}º SC
            </span>
            <span className="text-sm font-semibold text-slate-600 tabular-nums">
              · {CSC_JOINVILLE_RESUMO.posicaoSul2026}º Sul
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            {CSC_JOINVILLE_RESUMO.totalScTop100_2026} cidades catarinenses no Top 100. Acima de Joinville em SC:
            Florianópolis (#5), Criciúma (#15), Blumenau (#18) e Chapecó (#21).
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Evolução 2024 → 2026</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-700 tabular-nums">
              +{CSC_2026_JOINVILLE.deltaPosicao} pos.
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {CSC_2026_JOINVILLE.posicao2024}º → {CSC_2026_JOINVILLE.posicaoTop100}º
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            Avanço de +{CSC_2026_JOINVILLE.deltaPosicao} posições frente ao {CSC_2026_JOINVILLE.posicao2024}º lugar no CSC 2024 (nota oficial{' '}
            <span className="font-semibold tabular-nums">
              {CSC_2026_JOINVILLE.nota2024.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}
            </span>
            ).
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Arquitetura CSC 2026</span>
            <Info className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 tabular-nums">
              {CSC_2026_JOINVILLE.totalIndicadores}
            </span>
            <span className="text-xs text-slate-500">
              indicadores · {CSC_2026_JOINVILLE.totalEixos} eixos
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold tabular-nums">
              {CSC_2026_JOINVILLE.alinhamentoIsoAbnt.totalAlinhados} (
              {CSC_2026_JOINVILLE.alinhamentoIsoAbnt.percentualAlinhados.toLocaleString('pt-BR', {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}
              %)
            </span>{' '}
            ISO/ABNT:{' '}
            {CSC_2026_JOINVILLE.alinhamentoIsoAbnt.normas
              .map((n) => `${n.codigo}: ${n.quantidade}`)
              .join(' · ')}
            .
          </p>
        </div>
      </div>

      {/* Nota Metodológica Única e Transparente */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-700 leading-relaxed space-y-1">
          <p>
            <span className="font-semibold text-slate-900">Transparência metodológica (Top 100 nacional):</span>{' '}
            {CSC_2026_JOINVILLE.notaMetodologicaTop100}
          </p>
          <p className="text-slate-600">{CSC_METODOLOGIA.edicao2026.avisoComparabilidade2024_2026}</p>
        </div>
      </div>

      {/* Sub-abas do Ranking CSC */}
      <div className="bg-white border border-slate-200 rounded-xl">
        <div className="border-b border-slate-200 px-4 pt-3 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSubTab('top100')}
              className={`px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'top100'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Top 100 Geral (2026 vs 2024)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('eixos')}
              className={`px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'eixos'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Eixos Temáticos (2026 &amp; Joinville 2024)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('catalogo')}
              className={`px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'catalogo'
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Catálogo dos 75 Indicadores (CSC 2026)
            </button>
          </div>
        </div>

        {/* SUB-ABA 1: TOP 100 GERAL */}
        {subTab === 'top100' && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'todos', label: 'Top 100 Brasil' },
                    { id: 'sc', label: 'Santa Catarina (11)' },
                    { id: 'sul', label: 'Região Sul' },
                    { id: 'destaques', label: 'Cidades Destaque 2026 (10)' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => aplicarRecorteRapido(btn.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      recorteRapido === btn.id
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
                    value={buscaCidade}
                    onChange={(e) => setBuscaCidade(e.target.value)}
                    placeholder="Buscar cidade ou UF..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 w-48"
                  />
                </div>
                <select
                  value={ufFiltro}
                  onChange={(e) => {
                    setUfFiltro(e.target.value);
                    if (e.target.value) setRecorteRapido('todos');
                  }}
                  aria-label="Filtrar por UF"
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Todas as UFs</option>
                  {ufsDisponiveis.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
                <select
                  value={regiaoFiltro}
                  onChange={(e) => {
                    setRegiaoFiltro(e.target.value);
                    if (e.target.value) setRecorteRapido('todos');
                  }}
                  aria-label="Filtrar por Região"
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:border-blue-500"
                >
                  <option value="">Todas as Regiões</option>
                  {regioesDisponiveis.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs text-slate-500 tabular-nums">
              Exibindo <span className="font-semibold text-slate-800">{cidadesFiltradas.length}</span> de 100 municípios
              do Top 100 oficial CSC 2026.
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 px-3 w-20"># 2026</th>
                    <th className="py-2.5 px-3">Município</th>
                    <th className="py-2.5 px-3 w-16">UF</th>
                    <th className="py-2.5 px-3 w-28">Região</th>
                    <th className="py-2.5 px-3 w-24 text-right"># 2024</th>
                    <th className="py-2.5 px-3 w-28 text-right">Nota 2024</th>
                    <th className="py-2.5 px-3 w-28 text-right">Δ Posição</th>
                    <th className="py-2.5 px-3 w-36">Observação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cidadesFiltradas.map((c) => {
                    const deltaTexto =
                      c.deltaPosicao === null
                        ? 'Novo no Top 100'
                        : c.deltaPosicao > 0
                        ? `+${c.deltaPosicao}`
                        : c.deltaPosicao < 0
                        ? `${c.deltaPosicao}`
                        : '0';
                    const deltaCor =
                      c.deltaPosicao === null
                        ? 'text-blue-700'
                        : c.deltaPosicao > 0
                        ? 'text-emerald-700 font-semibold'
                        : c.deltaPosicao < 0
                        ? 'text-rose-700'
                        : 'text-slate-500';

                    return (
                      <tr
                        key={`${c.posicao2026}-${c.cidade}`}
                        className={
                          c.ehJoinville
                            ? 'bg-blue-50/70 font-medium'
                            : 'hover:bg-slate-50/70 transition-colors'
                        }
                      >
                        <td className="py-2.5 px-3 font-semibold text-slate-900 tabular-nums">
                          {c.posicao2026}º
                        </td>
                        <td className="py-2.5 px-3 text-slate-900">
                          {c.cidade}
                          {c.ehJoinville && (
                            <span className="ml-2 text-[11px] font-semibold text-blue-700">
                              (Município foco)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">{c.uf}</td>
                        <td className="py-2.5 px-3 text-slate-600">{c.regiao}</td>
                        <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                          {c.posicao2024 !== null ? `${c.posicao2024}º` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                          {c.nota2024 !== null ? c.nota2024.toFixed(3).replace('.', ',') : '—'}
                        </td>
                        <td className={`py-2.5 px-3 text-right tabular-nums ${deltaCor}`}>
                          {deltaTexto}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {c.posicao2026 === 1
                            ? '1º Geral (62,94 pts)'
                            : c.destaque2026
                            ? 'Cidade Destaque 2026'
                            : c.uf === 'SC'
                            ? 'Recorte SC'
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-ABA 2: EIXOS TEMÁTICOS (2026 & JOINVILLE 2024) */}
        {subTab === 'eixos' && (
          <div className="p-4 space-y-6">
            {/* Joinville por Eixo no CSC 2024 */}
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Desempenho de Joinville nos 11 Eixos Temáticos — Ranking CSC 2024 (Urban Systems)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Posições e notas oficiais extraídas das tabelas por recorte do Relatório CSC 2024. Forças em
                  Mobilidade (#7), Economia (#14) e Empreendedorismo (#14); gargalos críticos em Meio Ambiente (fora do
                  Top 100), Governança (#95), Segurança (#87) e Saúde (#86).
                </p>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-3">Eixo CSC 2024</th>
                      <th className="py-2.5 px-3 w-28 text-right">Joinville</th>
                      <th className="py-2.5 px-3 w-28 text-right">Nota 2024</th>
                      <th className="py-2.5 px-3 w-24 text-right">Teto Eixo</th>
                      <th className="py-2.5 px-3">Líder 2024</th>
                      <th className="py-2.5 px-3">Leitura Executiva</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {CSC_JOINVILLE_EIXOS_2024.map((item) => {
                      const destaquePos =
                        item.status === 'fora_top100'
                          ? 'text-rose-700 font-semibold'
                          : item.status === 'nao_ranqueado'
                          ? 'text-slate-400'
                          : item.posicao2024 !== null && item.posicao2024 <= 20
                          ? 'text-emerald-700 font-semibold'
                          : item.posicao2024 !== null && item.posicao2024 >= 80
                          ? 'text-amber-700 font-semibold'
                          : 'text-slate-800 font-medium';

                      return (
                        <tr key={item.eixo} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-medium text-slate-900">{item.eixo}</td>
                          <td className={`py-2.5 px-3 text-right tabular-nums ${destaquePos}`}>
                            {item.posicao2024 !== null
                              ? `${item.posicao2024}º`
                              : item.status === 'fora_top100'
                              ? 'Fora Top 100'
                              : 'Não ranqueado'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-700 tabular-nums">
                            {item.nota2024 !== null ? item.nota2024.toFixed(3).replace('.', ',') : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-500 tabular-nums">
                            {item.tetoNota !== null ? item.tetoNota.toFixed(1).replace('.', ',') : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {item.lider2024 ? (
                              <span>
                                {item.lider2024}{' '}
                                {item.notaLider2024 !== null && (
                                  <span className="text-slate-500 tabular-nums">
                                    ({item.notaLider2024.toFixed(3).replace('.', ',')})
                                  </span>
                                )}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{item.observacao}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 13 Eixos Temáticos CSC 2026 */}
            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Nova Estrutura dos 13 Eixos Temáticos — Ranking CSC 2026 (Necta / SPIn / Scipopulis)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Apenas os 7 eixos com 5 ou mais indicadores possuem ranking temático oficial publicado no relatório
                  2026 (6 eixos com menos de 5 indicadores compõem a nota geral, sem ranking isolado).
                </p>
              </div>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-3">Eixo CSC 2026</th>
                      <th className="py-2.5 px-3 w-28 text-right">Indicadores</th>
                      <th className="py-2.5 px-3 w-36">Classificação</th>
                      <th className="py-2.5 px-3 w-48">1º Lugar 2026</th>
                      <th className="py-2.5 px-3">Nota Técnica</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {CSC_EIXOS_2026.map((eixo) => (
                      <tr key={eixo.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-medium text-slate-900">{eixo.nome}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-800 tabular-nums">
                          {eixo.qtdIndicadores}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={
                              eixo.ranqueado
                                ? 'text-emerald-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {eixo.ranqueado ? 'Ranqueado (≥5 ind.)' : 'Não ranqueado (<5)'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-800 font-medium">
                          {eixo.lider2026 ? `${eixo.lider2026} - ${eixo.liderUf}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{eixo.observacao}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Composição Normativa ISO */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Composição Normativa dos 75 Indicadores (CSC 2026)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                {CSC_METODOLOGIA.composicaoNormativa2026.map((item) => (
                  <div
                    key={item.base}
                    className="border border-slate-200 rounded-lg p-3 bg-slate-50/60"
                  >
                    <div className="text-[11px] font-medium text-slate-600 leading-tight min-h-[2rem]">
                      {item.base}
                    </div>
                    <div className="mt-1.5 flex items-baseline justify-between">
                      <span className="text-lg font-bold text-slate-900 tabular-nums">
                        {item.quantidade}
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {item.percentual.toFixed(1).replace('.', ',')}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUB-ABA 3: CATÁLOGO DOS 75 INDICADORES CSC 2026 */}
        {subTab === 'catalogo' && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={buscaIndicador}
                  onChange={(e) => setBuscaIndicador(e.target.value)}
                  placeholder="Buscar indicador, norma ISO, fonte ou Pasta..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <select
                value={eixoFiltro}
                onChange={(e) => setEixoFiltro(e.target.value)}
                aria-label="Filtrar por eixo CSC"
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
              >
                <option value="">Todos os 13 Eixos</option>
                {eixosUnicos.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
              <select
                value={fonteFiltro}
                onChange={(e) => setFonteFiltro(e.target.value)}
                aria-label="Filtrar por fonte oficial"
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
              >
                <option value="">Todas as Fontes</option>
                {fontesUnicas.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <select
                value={normaFiltro}
                onChange={(e) => setNormaFiltro(e.target.value)}
                aria-label="Filtrar por base normativa"
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
              >
                <option value="">Todas as Normas</option>
                {normasUnicas.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <select
                value={pastaFiltro}
                onChange={(e) => setPastaFiltro(e.target.value)}
                aria-label="Filtrar por Pasta Principal"
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
              >
                <option value="">Todas as Pastas</option>
                {pastasUnicas.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              {(eixoFiltro || fonteFiltro || normaFiltro || pastaFiltro || buscaIndicador) && (
                <button
                  type="button"
                  onClick={() => {
                    setEixoFiltro('');
                    setFonteFiltro('');
                    setNormaFiltro('');
                    setPastaFiltro('');
                    setBuscaIndicador('');
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Limpar filtros
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
              <Filter className="w-3.5 h-3.5" />
              <span>
                Exibindo <span className="font-semibold text-slate-800">{indicadoresFiltrados.length}</span> de{' '}
                {CSC_INDICADORES_2026.length} indicadores oficiais do Ranking CSC 2026 atribuídos às Pastas de
                Joinville.
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                    <th className="py-2.5 px-3 w-12">#</th>
                    <th className="py-2.5 px-3">Indicador Oficial (Anexo A · CSC 2026)</th>
                    <th className="py-2.5 px-3 w-44">Eixo Temático</th>
                    <th className="py-2.5 px-3 w-40">Base / ISO</th>
                    <th className="py-2.5 px-3 w-36">Fonte Oficial</th>
                    <th className="py-2.5 px-3 w-24">Período</th>
                    <th className="py-2.5 px-3 w-28">Ref. (Nota 100)</th>
                    <th className="py-2.5 px-3 w-36">Pasta Responsável</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {indicadoresFiltrados.map((ind) => (
                    <tr key={ind.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-2.5 px-3 text-slate-400 font-medium tabular-nums">
                        {ind.numero}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 leading-snug">{ind.nome}</div>
                        <SeloDesatualizado chave={`csc-${ind.id}`} />
                        <div className="text-[11px] text-slate-500 mt-0.5">Unidade: {ind.unidade}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{ind.eixo}</td>
                      <td className="py-2.5 px-3 text-slate-600">
                        <div className="font-medium text-slate-800">{ind.codigoIso ?? 'Sem ISO'}</div>
                        <div className="text-[11px] text-slate-500">{ind.baseNormativa}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">
                        <div className="font-medium">{ind.fonteNormalizada}</div>
                        {ind.fonteOficial !== ind.fonteNormalizada && (
                          <div className="text-[11px] text-slate-500">{ind.fonteOficial}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 tabular-nums">{ind.periodo}</td>
                      <td className="py-2.5 px-3 text-slate-700 tabular-nums">{ind.valorReferencia}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{ind.pastaPrincipal}</div>
                        {ind.pastasCorresponsaveis.length > 0 && (
                          <div className="text-[11px] text-slate-500">
                            Corresp.: {ind.pastasCorresponsaveis.join(', ')}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
