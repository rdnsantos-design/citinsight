import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  BookmarkPlus,
  Check,
  Compass,
  Copy,
  EyeOff,
  Info,
  Target,
} from 'lucide-react';
import type {
  DiagnosticoMetrica,
  FatorTresFatores,
  IpaItem,
  OkrSugerido,
  PastaConsultorData,
} from '../../types/pastaConsultor';
import {
  ROTULO_FAIXA_PRIORIDADE,
  calcularPrioridadeParaIpaItem,
  formatarScorePrioridade,
  formatarSeloPesos,
  type FaixaPrioridade,
  type PrioridadeIpaItemDetalhe,
} from '../../utils/prioridadeScore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';

export interface PastaConsultorPanelProps {
  data: PastaConsultorData;
  onSaveOkr: (okr: OkrSugerido) => Promise<void>;
  municipioReferencia?: string; // Ex: "Joinville" — exibe aviso discreto se trocar de cidade
  ocultarAvisoCidadeReferencia?: boolean;
  onNavigateOkrs?: (pastaSigla?: string) => void;
}

const FATOR_META: Record<
  FatorTresFatores,
  { label: string; badgeClass: string; descricao: string }
> = {
  BASICO: {
    label: 'Fator Básico',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
    descricao: 'Falha gera insatisfação alta; presença é obrigatória',
  },
  DESEMPENHO: {
    label: 'Fator Desempenho',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
    descricao: 'Relação linear entre entrega e satisfação',
  },
  EXCITACAO: {
    label: 'Fator Excitação',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-900',
    descricao: 'Gera diferenciação e salto de percepção cidadã',
  },
};

const DIAGNOSTICO_ESTILO: Record<
  DiagnosticoMetrica['status'],
  { card: string; label: string; valor: string; nota: string }
> = {
  critico: {
    card: 'border-rose-200 bg-rose-50/55',
    label: 'text-rose-800',
    valor: 'text-rose-900',
    nota: 'text-rose-900/90',
  },
  atencao: {
    card: 'border-amber-200 bg-amber-50/50',
    label: 'text-amber-900',
    valor: 'text-slate-900',
    nota: 'text-amber-950/85',
  },
  bom: {
    card: 'border-emerald-200 bg-emerald-50/45',
    label: 'text-emerald-800',
    valor: 'text-emerald-950',
    nota: 'text-emerald-900/85',
  },
  sem_dado: {
    card: 'border-slate-200 bg-slate-50/80',
    label: 'text-slate-600',
    valor: 'text-slate-700',
    nota: 'text-slate-600',
  },
};

const FAIXA_PRIORIDADE_ESTILO: Record<FaixaPrioridade, string> = {
  CRITICA: 'border-rose-200 bg-rose-50 text-rose-800',
  ALTA: 'border-amber-200 bg-amber-50 text-amber-900',
  MEDIA: 'border-teal-200 bg-teal-50 text-teal-900',
  MONITORAR: 'border-slate-200 bg-slate-50 text-slate-700',
  SEM_DADOS: 'border-slate-200 bg-slate-100 text-slate-500',
};

function montarTooltipPrioridade(detalhe: PrioridadeIpaItemDetalhe): string {
  const gapTxt = detalhe.gapPerformance !== null ? `${detalhe.gapPerformance}` : 'null';
  const impTxt = detalhe.importanciaIpa !== null ? `${detalhe.importanciaIpa}` : 'null';
  if (detalhe.ouvidoriaNull) {
    return `Pesos 60/40 (Ouvidoria null — sem vínculo direto, nunca convertido em zero) · Gap performance: ${gapTxt} · Importância IPA: ${impTxt}`;
  }
  const ouvTxt =
    detalhe.volumeOuvidoria !== null
      ? `${detalhe.pressaoOuvidoria} (${detalhe.volumeOuvidoria.toLocaleString('pt-BR')} demandas: ${detalhe.demandasOuvidoria.join(' + ')})`
      : `${detalhe.pressaoOuvidoria}`;
  return `Pesos 45/30/25 · Gap performance: ${gapTxt} · Importância IPA: ${impTxt} · Pressão Ouvidoria (log): ${ouvTxt}`;
}

function isItemSemDadoOuCegueira(item: IpaItem): boolean {
  return (
    item.quadrante === 'CEGUEIRA' ||
    item.importancia === null ||
    item.desempenho === null
  );
}

const CardIndicadorIpa: React.FC<{
  item: IpaItem;
  prioridade: PrioridadeIpaItemDetalhe;
}> = ({ item, prioridade }) => {
  const fator = FATOR_META[item.fator];
  const semDado = isItemSemDadoOuCegueira(item);
  const seloPesos = formatarSeloPesos(prioridade.pesosAplicados, prioridade.ouvidoriaNull);
  const tooltipPrioridade = montarTooltipPrioridade(prioridade);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <p className="text-xs font-semibold text-slate-900 leading-snug">
          {item.indicador}
        </p>
        <span
          title={fator.descricao}
          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap ${fator.badgeClass}`}
        >
          {fator.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="inline-flex items-center px-1.5 py-0.5 font-medium rounded border border-slate-200 bg-slate-50 text-slate-700">
          {item.origem}
        </span>
        <span className="inline-flex items-center px-1.5 py-0.5 font-mono font-medium rounded border border-slate-200 bg-white text-slate-700 tabular-nums">
          Imp: {item.importancia !== null ? item.importancia : 'null'} · Des:{' '}
          {item.desempenho !== null ? item.desempenho : 'null'}
        </span>
        <span
          title={tooltipPrioridade}
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 font-mono font-semibold rounded border tabular-nums ${FAIXA_PRIORIDADE_ESTILO[prioridade.faixaPrioridade]}`}
        >
          Prioridade: {formatarScorePrioridade(prioridade.scoreFinal)} · {seloPesos}
        </span>
        {semDado && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 font-semibold rounded border border-amber-300 bg-amber-50 text-amber-900">
            <EyeOff className="w-3 h-3 shrink-0" />
            Sem dado numérico completo
          </span>
        )}
      </div>

      <p className="text-[11px] text-slate-600 leading-relaxed pt-1 border-t border-slate-100">
        {item.acaoRecomendada}
      </p>
    </div>
  );
};

export const PastaConsultorPanel: React.FC<PastaConsultorPanelProps> = ({
  data,
  onSaveOkr,
  municipioReferencia = 'Joinville',
  ocultarAvisoCidadeReferencia = false,
  onNavigateOkrs,
}) => {
  const [okrsCopiados, setOkrsCopiados] = useState(false);
  const [okrsSalvosIds, setOkrsSalvosIds] = useState<Record<string, boolean>>({});
  const [salvandoId, setSalvandoId] = useState<string | null>(null);
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);
  const { podeEditar } = useEstadoMetas();

  useEffect(() => {
    setOkrsCopiados(false);
    setOkrsSalvosIds({});
    setErroAoSalvar(null);
  }, [data.pastaSigla]);

  const itensComPrioridade = data.matrizIpa
    .map((item) => ({
      item,
      prioridade: calcularPrioridadeParaIpaItem(item),
    }))
    .sort((a, b) => {
      if (a.prioridade.scoreFinal === null && b.prioridade.scoreFinal === null) {
        return (b.prioridade.pressaoOuvidoria ?? -1) - (a.prioridade.pressaoOuvidoria ?? -1);
      }
      if (a.prioridade.scoreFinal === null) return 1;
      if (b.prioridade.scoreFinal === null) return -1;
      return b.prioridade.scoreFinal - a.prioridade.scoreFinal;
    });

  // Regra de proteção contra null: qualquer item com importancia === null ou desempenho === null
  // vai automaticamente para a faixa Cegueira/Sem Dados, nunca para Q3/Q4 com valor 0.
  const cegueiraItens = itensComPrioridade.filter(({ item }) => isItemSemDadoOuCegueira(item));
  const q1Itens = itensComPrioridade.filter(
    ({ item }) => !isItemSemDadoOuCegueira(item) && item.quadrante === 'Q1'
  );
  const q2Itens = itensComPrioridade.filter(
    ({ item }) => !isItemSemDadoOuCegueira(item) && item.quadrante === 'Q2'
  );
  const q3Itens = itensComPrioridade.filter(
    ({ item }) => !isItemSemDadoOuCegueira(item) && item.quadrante === 'Q3'
  );
  const q4Itens = itensComPrioridade.filter(
    ({ item }) => !isItemSemDadoOuCegueira(item) && item.quadrante === 'Q4'
  );

  const exibirAvisoCidadeReferencia =
    !ocultarAvisoCidadeReferencia &&
    municipioReferencia.trim().toLowerCase() !== 'joinville';

  const copiarTodosOkrs = async () => {
    const blocos = data.okrsSugeridos.map((okr, idx) =>
      [
        `OKR ${idx + 1} (${okr.quadranteOrigem} · Pasta ${okr.pastaSigla})`,
        `Objetivo: ${okr.objetivo}`,
        ...okr.keyResults.map((kr, krIdx) => `KR${krIdx + 1}: ${kr}`),
      ].join('\n')
    );

    const texto = [
      `CONSULTOR DA PASTA ${data.pastaSigla} — ${data.pastaNome}`,
      `Schema v${data.versaoSchema} · Atualizado em ${data.atualizadoEm}`,
      `Cobertura FEPESE: ${data.coberturaFepese.semDado}/${data.coberturaFepese.totalIndicadores} sem painel · ${data.coberturaFepese.backlog} backlog · ${data.coberturaFepese.prontos} prontos`,
      '',
      ...blocos.flatMap((b) => [b, '']),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const area = document.createElement('textarea');
      area.value = texto;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setOkrsCopiados(true);
    window.setTimeout(() => setOkrsCopiados(false), 2200);
  };

  const handleSalvar = async (okr: OkrSugerido) => {
    setSalvandoId(okr.id);
    setErroAoSalvar(null);
    try {
      await onSaveOkr(okr);
      setOkrsSalvosIds((prev) => ({ ...prev, [okr.id]: true }));
    } catch (falha) {
      setErroAoSalvar(mensagemDeErro(falha));
    } finally {
      setSalvandoId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Disclaimer de cidade referência quando cidade ativa != Joinville */}
      {exibirAvisoCidadeReferencia && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950"
        >
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold">Modelo de referência Joinville (IBGE 4209102):</span>{' '}
            o município ativo é <span className="font-semibold">{municipioReferencia}</span>, mas o
            diagnóstico, a Matriz IPA e os OKRs da Pasta{' '}
            <span className="font-mono font-bold">{data.pastaSigla}</span> estão parametrizados para
            o modelo de referência de Joinville (IBGE 4209102).
          </p>
        </div>
      )}

      {/* Cabeçalho dinâmico da Pasta */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-teal-300 bg-teal-50 text-teal-900">
                Pasta {data.pastaSigla}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-700">
                Matriz IPA + Teoria dos 3 Fatores + OKRs
              </span>
              <span
                title="Indicadores sem painel operacional entregue na FEPESE (valor técnico: null)"
                className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono rounded border border-slate-200 bg-white text-slate-600 tabular-nums"
              >
                Sem painel: {data.coberturaFepese.semDado}/
                {data.coberturaFepese.totalIndicadores}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Consultor da Pasta {data.pastaSigla} — {data.pastaNome}
            </h2>
            <p className="text-xs text-slate-600 tabular-nums">
              Cobertura operacional FEPESE: {data.coberturaFepese.prontos} prontos ·{' '}
              {data.coberturaFepese.backlog} em backlog · {data.coberturaFepese.semDado} sem painel
              (de {data.coberturaFepese.totalIndicadores}) · Atualizado em {data.atualizadoEm}
            </p>
          </div>
        </div>

        {/* Diagnóstico dinâmico (preservando null explícito) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {data.diagnostico.map((metrica) => {
            const estilo = DIAGNOSTICO_ESTILO[metrica.status];
            return (
              <div
                key={metrica.label}
                className={`rounded-lg border p-3.5 space-y-1 ${estilo.card}`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <p
                    className={`text-[11px] font-semibold uppercase tracking-wide ${estilo.label}`}
                  >
                    {metrica.label}
                  </p>
                </div>
                <p className={`text-lg font-bold tabular-nums ${estilo.valor}`}>
                  {metrica.valor !== null ? metrica.valor : 'Sem dado municipal'}
                </p>
                {metrica.referencia && (
                  <p className="text-[10px] font-medium text-slate-500">
                    {metrica.referencia}
                  </p>
                )}
                {metrica.nota && (
                  <p className={`text-[11px] leading-snug pt-0.5 ${estilo.nota}`}>
                    {metrica.nota}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Aviso de calibração (opcional) */}
        {data.avisoCalibracao && (
          <div className="rounded-lg border border-teal-200 bg-teal-50/50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-teal-950">
            <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-semibold">{data.avisoCalibracao.titulo}:</span>{' '}
              {data.avisoCalibracao.descricao}
            </p>
          </div>
        )}
      </section>

      {/* Grade Visual: Matriz IPA (Q1-Q4 + Faixa Cegueira/Sem Dados) + Teoria dos 3 Fatores */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-teal-700 shrink-0" />
              <h3 className="text-base font-semibold text-slate-900">
                Matriz IPA × Teoria dos 3 Fatores — Pasta {data.pastaSigla}
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Itens com importância ou desempenho igual a <code className="font-mono">null</code>{' '}
              são alocados automaticamente na faixa Sem painel de acompanhamento / Sem dados.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(['BASICO', 'DESEMPENHO', 'EXCITACAO'] as const).map((key) => (
              <span
                key={key}
                title={FATOR_META[key].descricao}
                className={`inline-flex items-center px-2 py-0.5 font-semibold rounded border ${FATOR_META[key].badgeClass}`}
              >
                {FATOR_META[key].label}
              </span>
            ))}
          </div>
        </div>

        {/* Tabela ordenada por Score de Prioridade (0–100) */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-800">
              Ordenação Executiva por Score de Prioridade — Pasta {data.pastaSigla}
            </p>
            <span className="text-[11px] text-slate-500">
              Fórmula: 45% Gap + 30% IPA + 25% Ouvidoria (ou 60/40 quando Ouvidoria = null)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-white text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                  <th className="py-2.5 px-3">Indicador · Origem</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Quadrante / Fator</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Pesos aplicados</th>
                  <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                    Prioridade (0–100)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {itensComPrioridade.map(({ item, prioridade }, idx) => {
                  const fator = FATOR_META[item.fator];
                  const seloPesos = formatarSeloPesos(
                    prioridade.pesosAplicados,
                    prioridade.ouvidoriaNull
                  );
                  const tooltip = montarTooltipPrioridade(prioridade);

                  return (
                    <tr key={`prio-${item.id}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 pl-4 pr-2 font-mono font-semibold text-slate-400 tabular-nums align-top">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <p className="font-semibold text-slate-900 leading-snug">
                          {item.indicador}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {item.origem}
                          {prioridade.volumeOuvidoria !== null && (
                            <span>
                              {' '}
                              · Ouvidoria 2025:{' '}
                              <span className="font-mono font-medium text-slate-700 tabular-nums">
                                {prioridade.volumeOuvidoria.toLocaleString('pt-BR')}
                              </span>
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 align-top whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border border-slate-200 bg-slate-50 text-slate-700">
                            {isItemSemDadoOuCegueira(item) ? 'Sem dados' : item.quadrante}
                          </span>
                          <span
                            title={fator.descricao}
                            className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border ${fator.badgeClass}`}
                          >
                            {fator.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top whitespace-nowrap">
                        <span
                          title={tooltip}
                          className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-medium rounded border cursor-help ${
                            prioridade.ouvidoriaNull
                              ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                              : 'border-teal-200 bg-teal-50/70 text-teal-900'
                          }`}
                        >
                          {seloPesos}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 pr-4 align-top text-right whitespace-nowrap">
                        <div
                          title={tooltip}
                          className="inline-flex items-center justify-end gap-1.5 cursor-help"
                        >
                          <span className="font-mono font-bold text-slate-900 tabular-nums text-sm">
                            {formatarScorePrioridade(prioridade.scoreFinal)}
                          </span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border ${FAIXA_PRIORIDADE_ESTILO[prioridade.faixaPrioridade]}`}
                          >
                            {ROTULO_FAIXA_PRIORIDADE[prioridade.faixaPrioridade]}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2x2 Matriz IPA */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-rose-900">
                  Q1 · Concentrar Aqui
                </p>
                <p className="text-[11px] text-rose-800">
                  Alta importância · Baixo desempenho atual — prioridade máxima
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-rose-100 text-rose-900 tabular-nums">
                {q1Itens.length}
              </span>
            </div>
            {q1Itens.length === 0 ? (
              <div className="rounded-lg border border-dashed border-rose-200 bg-white/70 p-3.5 text-xs text-slate-500">
                Nenhum indicador com nota numérica alocado em Q1 neste ciclo.
              </div>
            ) : (
              <div className="space-y-2.5">
                {q1Itens.map(({ item, prioridade }) => (
                  <CardIndicadorIpa key={item.id} item={item} prioridade={prioridade} />
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                  Q2 · Manter e Proteger
                </p>
                <p className="text-[11px] text-emerald-800">
                  Alta importância · Bom desempenho relativo — sustentar e evitar perda de posição
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-emerald-100 text-emerald-900 tabular-nums">
                {q2Itens.length}
              </span>
            </div>
            {q2Itens.length === 0 ? (
              <div className="rounded-lg border border-dashed border-emerald-200 bg-white/70 p-3.5 text-xs text-slate-500">
                Nenhum indicador alocado em Q2 neste ciclo.
              </div>
            ) : (
              <div className="space-y-2.5">
                {q2Itens.map(({ item, prioridade }) => (
                  <CardIndicadorIpa key={item.id} item={item} prioridade={prioridade} />
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-800">
                  Q3 · Baixa Prioridade
                </p>
                <p className="text-[11px] text-slate-600">
                  Baixa visibilidade direta · Manter conformidade básica
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-slate-200 text-slate-800 tabular-nums">
                {q3Itens.length}
              </span>
            </div>
            {q3Itens.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-3.5 text-xs text-slate-500">
                Nenhum indicador com dados numéricos completos em Q3 (itens sem dado seguem na faixa
                Sem painel de acompanhamento / Sem dados abaixo).
              </div>
            ) : (
              <div className="space-y-2.5">
                {q3Itens.map(({ item, prioridade }) => (
                  <CardIndicadorIpa key={item.id} item={item} prioridade={prioridade} />
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Q4 · Possível Excesso de Foco
                </p>
                <p className="text-[11px] text-slate-500">
                  Baixa importância relativa · Alto desempenho — avaliar realocação de esforço
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-slate-100 text-slate-600 tabular-nums">
                {q4Itens.length}
              </span>
            </div>
            {q4Itens.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-3.5 text-xs text-slate-500">
                Nenhum indicador da Pasta {data.pastaSigla} classificado em excesso de foco no ciclo
                atual.
              </div>
            ) : (
              <div className="space-y-2.5">
                {q4Itens.map(({ item, prioridade }) => (
                  <CardIndicadorIpa key={item.id} item={item} prioridade={prioridade} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Faixa Sem Painel de Acompanhamento / Sem Dados */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-950">
                  Sem painel de acompanhamento / Sem dados
                </p>
                <p className="text-[11px] text-amber-900">
                  Indicadores sem medição disponível (<code className="font-mono">null</code>)
                  retidos fora de Q3/Q4 até a implantação do painel operacional
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-amber-100 text-amber-950 tabular-nums">
              {cegueiraItens.length}
            </span>
          </div>
          {cegueiraItens.length === 0 ? (
            <div className="rounded-lg border border-dashed border-amber-200 bg-white/70 p-3.5 text-xs text-amber-900">
              Todos os indicadores desta Pasta possuem importância e desempenho numericamente
              calibrados.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cegueiraItens.map(({ item, prioridade }) => (
                <CardIndicadorIpa key={item.id} item={item} prioridade={prioridade} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Playbook & Benchmarking */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Playbook da Pasta {data.pastaSigla} ({data.playbook.length} eixos)
              </h3>
              <p className="text-xs text-slate-600">
                Diretrizes técnicas e ações práticas vinculadas aos indicadores estratégicos
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {data.playbook.map((eixo, idx) => (
              <article
                key={`${eixo.eixo}-${idx}`}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {idx + 1}. {eixo.titulo}
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-900">
                      {eixo.eixo}
                    </span>
                    {eixo.prazoSugerido && (
                      <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-medium rounded border border-slate-200 bg-white text-slate-600">
                        {eixo.prazoSugerido}
                      </span>
                    )}
                  </div>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 leading-relaxed">
                  {eixo.acoes.map((acao) => (
                    <li key={acao}>{acao}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Benchmarking · Municípios de Referência
              </h3>
              <p className="text-xs text-slate-600">
                Referências nacionais acima de Joinville nos temas da Pasta {data.pastaSigla}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {data.benchmarking.map((bench) => (
              <div
                key={`${bench.cidade}-${bench.uf}`}
                className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {bench.cidade}/{bench.uf}
                  </span>
                  {bench.fonte && (
                    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-600 whitespace-nowrap">
                      {bench.fonte}
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-teal-800">{bench.destaque}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{bench.praticaReferencia}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* OKRs Sugeridos (Q1/Q2) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                OKRs Sugeridos — Pasta {data.pastaSigla} (Q1/Q2)
              </h3>
              <p className="text-xs text-slate-600">
                Objetivos vinculados diretamente aos quadrantes prioritários da Matriz IPA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void copiarTodosOkrs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            {okrsCopiados ? (
              <>
                <Check className="w-3.5 h-3.5" />
                OKRs copiados!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar OKRs
              </>
            )}
          </button>
        </div>

        {!podeEditar && <AcessoMetas />}
        <ErroAoSalvarMeta mensagem={erroAoSalvar} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {data.okrsSugeridos.map((okr, idx) => {
            const salvo = Boolean(okrsSalvosIds[okr.id]);
            return (
              <article
                key={okr.id}
                className="rounded-xl border border-teal-200/90 bg-teal-50/30 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-teal-300 bg-white text-teal-900">
                      OKR {idx + 1} · {okr.quadranteOrigem}
                    </span>
                    <span className="text-[11px] font-mono font-semibold text-teal-900">
                      Pasta {okr.pastaSigla}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                    {okr.objetivo}
                  </p>

                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {okr.keyResults.map((kr, krIdx) => (
                      <li
                        key={kr}
                        className="rounded-md border border-teal-100 bg-white/85 px-3 py-2 leading-relaxed"
                      >
                        <span className="font-mono font-bold text-teal-800 mr-1.5">
                          KR{krIdx + 1}:
                        </span>
                        {kr}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-teal-200/70">
                  {salvo ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <Check className="w-3.5 h-3.5" />
                        Salvo na aba OKRs
                      </span>
                      {onNavigateOkrs && (
                        <button
                          type="button"
                          onClick={() => onNavigateOkrs(okr.pastaSigla)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-50 rounded-md transition-colors"
                        >
                          Abrir OKRs
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!podeEditar || salvandoId !== null}
                      onClick={() => void handleSalvar(okr)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-100/70 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      {salvandoId === okr.id ? 'Salvando…' : 'Salvar na aba OKRs'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
