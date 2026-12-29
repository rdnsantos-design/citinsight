import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  FileSpreadsheet,
  Search,
} from 'lucide-react';
import {
  ApiIegmResumoResponse,
  getIegmPlanilhaResumo,
} from '../../services/api';
import {
  IEGM_CIDADES_DO_PORTE,
  IEGM_JOINVILLE_2023,
  IEGM_JOINVILLE_2024,
  IEGM_MUNICIPAL_FONTE,
  textoNotaIegm,
  type DimensaoIegm,
} from '../../data/iegmMunicipal';

function fmtNota(valor: number | null | undefined, casas = 2): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function fmtDelta(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  const sinal = valor > 0 ? '+' : '';
  return `${sinal}${valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtInt(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—';
  return Math.round(valor).toLocaleString('pt-BR');
}

function corFaixaTexto(faixa: string | null | undefined): string {
  if (!faixa) return 'text-slate-400';
  if (faixa === 'A' || faixa === 'B+') return 'text-emerald-700 font-semibold';
  if (faixa === 'B') return 'text-teal-800 font-semibold';
  if (faixa === 'C+') return 'text-amber-800 font-semibold';
  return 'text-rose-700 font-semibold';
}

export const IegmBrasilPanel: React.FC = () => {
  const [data, setData] = useState<ApiIegmResumoResponse | null>(null);
  const [exercicioSelecionado, setExercicioSelecionado] = useState<number>(2024);
  const [buscaTribunal, setBuscaTribunal] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelado = false;
    setLoading(true);
    void getIegmPlanilhaResumo(2024)
      .then((resp) => {
        if (!cancelado) {
          setData(resp.data);
          setExercicioSelecionado(
            resp.data.exercicios_disponiveis.includes(2024)
              ? 2024
              : resp.data.exercicio_selecionado
          );
        }
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  const detalheExercicio = useMemo(() => {
    if (!data) return null;
    return data.exercicios[String(exercicioSelecionado)] ?? null;
  }, [data, exercicioSelecionado]);

  const tribunaisFiltrados = useMemo(() => {
    if (!detalheExercicio) return [];
    const termo = buscaTribunal
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
    if (!termo) return detalheExercicio.tribunais;
    return detalheExercicio.tribunais.filter((t) =>
      `${t.uf} ${t.tribunal}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(termo)
    );
  }, [detalheExercicio, buscaTribunal]);

  const sc2024 = useMemo(
    () => data?.sc_evolucao.find((e) => e.exercicio === 2024) ?? null,
    [data]
  );
  const sc2023 = useMemo(
    () => data?.sc_evolucao.find((e) => e.exercicio === 2023) ?? null,
    [data]
  );

  if (loading && !data) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Carregando dados do IEGM Brasil">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse space-y-3">
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-20 bg-slate-200 rounded" />
              <div className="h-3 w-40 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null;

  const deltaSc2324 =
    sc2024?.iegm_nota !== null &&
    sc2024?.iegm_nota !== undefined &&
    sc2023?.iegm_nota !== null &&
    sc2023?.iegm_nota !== undefined
      ? Number((sc2024.iegm_nota - sc2023.iegm_nota).toFixed(2))
      : null;

  const diffMedia2024 =
    sc2024?.iegm_nota !== null &&
    sc2024?.iegm_nota !== undefined &&
    sc2024?.media_nacional !== null &&
    sc2024?.media_nacional !== undefined
      ? Number((sc2024.iegm_nota - sc2024.media_nacional).toFixed(3))
      : null;

  return (
    <div className="space-y-8">
      {/* Nota de Joinville, dos dados abertos por município */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 space-y-1">
          <h2 className="font-display text-base font-bold text-slate-900">
            Joinville no IEGM 2024: {textoNotaIegm(IEGM_JOINVILLE_2024.IEGM)}
          </h2>
          <p className="text-xs text-slate-600">
            {IEGM_JOINVILLE_2024.IEGM.sc.posicao}º entre {IEGM_JOINVILLE_2024.IEGM.sc.total}{' '}
            municípios de Santa Catarina e {IEGM_JOINVILLE_2024.IEGM.porte.posicao}º entre as{' '}
            {IEGM_JOINVILLE_2024.IEGM.porte.total} cidades de 500 mil a 1 milhão de habitantes com
            dado (de {IEGM_CIDADES_DO_PORTE}). Em 2023:{' '}
            {textoNotaIegm(IEGM_JOINVILLE_2023.IEGM)}, {IEGM_JOINVILLE_2023.IEGM.sc.posicao}º de{' '}
            {IEGM_JOINVILLE_2023.IEGM.sc.total}.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Área</th>
                <th className="py-3 px-4">Pasta</th>
                <th className="py-3 px-4 text-right">2023</th>
                <th className="py-3 px-4 text-right">2024</th>
                <th className="py-3 px-4 text-right">Média SC 2024</th>
                <th className="py-3 px-4 text-right">Lugar em SC</th>
                <th className="py-3 px-4 text-right">Mesmo porte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sc_dimensoes_2023_2024.map((dim) => {
                const de2023 = IEGM_JOINVILLE_2023[dim.codigo as DimensaoIegm];
                const de2024 = IEGM_JOINVILLE_2024[dim.codigo as DimensaoIegm];
                return (
                  <tr key={dim.codigo} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900">{dim.codigo}</span>
                      <span className="text-slate-500 ml-2">{dim.nome}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{dim.pasta_principal}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">
                      {fmtNota(de2023.nota)}{' '}
                      <span className={corFaixaTexto(de2023.faixa)}>{de2023.faixa}</span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                      {fmtNota(de2024.nota)}{' '}
                      <span className={corFaixaTexto(de2024.faixa)}>{de2024.faixa}</span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">
                      {fmtNota(dim.nota_2024)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-900">
                      {de2024.sc.posicao}º de {de2024.sc.total}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-900">
                      {de2024.porte.posicao}º de {de2024.porte.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 text-xs text-slate-600">
          Fonte: {IEGM_MUNICIPAL_FONTE}. As posições foram contadas pelo CitInsight. O arquivo
          oficial de 2025 para Santa Catarina ainda está vazio.
        </p>
      </section>

      {/* Aviso sobre as planilhas por tribunal, usadas nas tabelas abaixo */}
      <div
        role="note"
        className="bg-amber-50/40 border border-amber-200 rounded-xl p-4 sm:p-5 flex items-start gap-3"
      >
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-900">
            As tabelas abaixo mostram médias por Tribunal de Contas, não a nota de Joinville
          </h2>
          <p className="text-xs text-slate-700 leading-relaxed">
            {data.aviso_transparencia}
          </p>
        </div>
      </div>

      {/* 4 KPIs de Santa Catarina (TCESC — referência estadual 2024) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            IEGM Santa Catarina (2024)
          </p>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {fmtNota(sc2024?.iegm_nota)}
            </span>
            <span className={`text-sm ${corFaixaTexto(sc2024?.iegm_faixa)}`}>
              Faixa {sc2024?.iegm_faixa ?? '—'}
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {deltaSc2324 !== null
              ? `${fmtDelta(deltaSc2324)} vs 2023 (${fmtNota(sc2023?.iegm_nota)} · ${sc2023?.iegm_faixa ?? '—'})`
              : 'Referência estadual TCESC'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Municípios Avaliados (SC)
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-teal-800 tabular-nums">
              {fmtInt(sc2024?.qtd_municipios)}
            </span>
            <span className="text-xs text-slate-500">100% do estado</span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Em 2023: {fmtInt(sc2023?.qtd_municipios)} municípios avaliados pelo TCESC
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Posição Nacional TCESC
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              #{sc2024?.posicao_nacional ?? '—'}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              / {sc2024?.total_tribunais ?? '—'} tribunais (2024)
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            Em 2023: #{sc2023?.posicao_nacional ?? '—'} / {sc2023?.total_tribunais ?? '—'} tribunais · ausente em 2022 e 2025
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Média Nacional (2024)
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
              {fmtNota(sc2024?.media_nacional, 3)}
            </span>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {diffMedia2024 !== null
              ? `SC ${diffMedia2024 >= 0 ? '+' : ''}${fmtNota(diffMedia2024, 3)} frente à média nacional`
              : 'Média entre tribunais participantes'}
          </p>
        </div>
      </div>

      {/* Evolução das 7 Dimensões de SC (2023 → 2024) vinculadas às Pastas de Joinville */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              As 7 Dimensões do IEGM em Santa Catarina (TCESC · 2023 → 2024)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vínculo estrutural de cada dimensão do TCE-SC às Pastas responsáveis na Prefeitura de Joinville.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Escala 0,00 a 1,00 · Faixas C a A
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Dimensão IEGM</th>
                <th className="py-3 px-4">Pasta Principal · Corresponsáveis</th>
                <th className="py-3 px-4 text-right">SC 2023</th>
                <th className="py-3 px-4 text-right">SC 2024</th>
                <th className="py-3 px-4 text-right">Δ 23→24</th>
                <th className="py-3 px-4 w-44">Desempenho 2024</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sc_dimensoes_2023_2024.map((dim) => {
                const pct = dim.nota_2024 !== null ? Math.max(0, Math.min(100, dim.nota_2024 * 100)) : 0;
                const deltaCor =
                  dim.delta_2023_2024 === null || dim.delta_2023_2024 === 0
                    ? 'text-slate-500'
                    : dim.delta_2023_2024 > 0
                    ? 'text-emerald-700'
                    : 'text-rose-700';

                return (
                  <tr key={dim.codigo} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900">{dim.codigo}</span>
                      <span className="text-slate-500 ml-2">{dim.nome}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900">{dim.pasta_principal}</span>
                      {dim.pastas_corresponsaveis.length > 0 && (
                        <span className="text-slate-500">
                          {' '}· {dim.pastas_corresponsaveis.join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-600">
                      {fmtNota(dim.nota_2023)}{' '}
                      <span className={corFaixaTexto(dim.faixa_2023)}>{dim.faixa_2023 ?? '—'}</span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                      {fmtNota(dim.nota_2024)}{' '}
                      <span className={corFaixaTexto(dim.faixa_2024)}>{dim.faixa_2024 ?? '—'}</span>
                    </td>
                    <td className={`py-3 px-4 text-right tabular-nums font-semibold ${deltaCor}`}>
                      {fmtDelta(dim.delta_2023_2024)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-700 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Comparativo Nacional por Exercício (2022–2025) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Comparativo Nacional por Tribunal de Contas / UF — Exercício {exercicioSelecionado}
            </h2>
            {detalheExercicio && (
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {detalheExercicio.total_tribunais} tribunais · {fmtInt(detalheExercicio.total_municipios_avaliados)} municípios avaliados ·
                Média nacional {fmtNota(detalheExercicio.media_nacional, 3)} · Cidade do meio {fmtNota(detalheExercicio.mediana_nacional, 3)}
                {!detalheExercicio.possui_sc ? ' · Santa Catarina (TCESC) não consta neste exercício' : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Exercício do IEGM Brasil"
              className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200"
            >
              {data.resumo_exercicios.map((ex) => {
                const ativo = exercicioSelecionado === ex.exercicio;
                return (
                  <button
                    key={ex.exercicio}
                    type="button"
                    onClick={() => setExercicioSelecionado(ex.exercicio)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      ativo
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {ex.exercicio}
                    {ex.possui_sc ? ' · SC' : ''}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={buscaTribunal}
                onChange={(e) => setBuscaTribunal(e.target.value)}
                placeholder="Filtrar UF ou Tribunal..."
                className="h-9 pl-8 pr-3 w-48 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3 w-12">Pos.</th>
                <th className="py-3 px-3">UF / Tribunal</th>
                <th className="py-3 px-3 text-right">Mun.</th>
                <th className="py-3 px-3 text-right">IEGM</th>
                {data.dimensoes_catalogo.map((d) => (
                  <th key={d.codigo} className="py-3 px-2.5 text-right whitespace-nowrap">
                    {d.codigo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tribunaisFiltrados.map((t) => (
                <tr
                  key={`${t.uf}-${t.tribunal}`}
                  className={
                    t.eh_santa_catarina
                      ? 'bg-teal-50/70 font-semibold text-slate-900'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="py-2.5 px-3 tabular-nums font-semibold text-slate-600">
                    #{t.posicao_nacional ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className={t.eh_santa_catarina ? 'font-bold text-teal-900' : 'font-semibold text-slate-900'}>
                      {t.uf}
                    </span>
                    <span className="text-slate-500 ml-1.5">{t.tribunal}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                    {fmtInt(t.qtd_municipios)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                    <span className="font-bold text-slate-900">{fmtNota(t.iegm_nota)}</span>{' '}
                    <span className={corFaixaTexto(t.iegm_faixa)}>{t.iegm_faixa ?? '—'}</span>
                  </td>
                  {data.dimensoes_catalogo.map((d) => {
                    const cel = t.dimensoes[d.codigo];
                    return (
                      <td key={d.codigo} className="py-2.5 px-2.5 text-right tabular-nums whitespace-nowrap text-slate-700">
                        {cel?.nota !== null && cel?.nota !== undefined ? (
                          <>
                            <span>{fmtNota(cel.nota)}</span>{' '}
                            <span className={`text-[11px] ${corFaixaTexto(cel.faixa)}`}>
                              {cel.faixa ?? ''}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {tribunaisFiltrados.length === 0 && (
                <tr>
                  <td colSpan={4 + data.dimensoes_catalogo.length} className="py-8 text-center text-slate-500">
                    Nenhum tribunal encontrado para o filtro aplicado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Legenda oficial de faixas */}
        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Faixas oficiais IRB/TC:</span>
          {Object.entries(data.faixas_legenda).map(([faixa, desc]) => (
            <span key={faixa} className="tabular-nums">
              <strong className={corFaixaTexto(faixa)}>{faixa}</strong>: {desc}
            </span>
          ))}
        </div>
      </section>

      {/* Auditoria das 4 Planilhas CSV */}
      <details className="bg-white border border-slate-200 rounded-xl group">
        <summary className="px-5 py-4 cursor-pointer list-none flex items-center justify-between gap-4 text-xs font-semibold text-slate-700 hover:text-slate-900">
          <span className="inline-flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-teal-700" />
            Auditoria de Ingestão — {data.auditoria_arquivos.length} Planilhas CSV do IEGM Brasil (SHA-256)
          </span>
          <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-slate-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Arquivo</th>
                <th className="py-2.5 px-3">Exercício</th>
                <th className="py-2.5 px-3">SHA-256</th>
                <th className="py-2.5 px-3 text-right">Tribunais</th>
                <th className="py-2.5 px-3">SC / TCESC</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.auditoria_arquivos.map((arq) => (
                <tr key={arq.arquivo}>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-800">{arq.arquivo}</td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-700">{arq.edicao ?? '—'}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{arq.sha256_curto}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                    {arq.linhas ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {arq.possui_sc ? 'Presente' : 'Ausente no arquivo'}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-emerald-700">Incorporado</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};
