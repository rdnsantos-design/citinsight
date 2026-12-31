import React from 'react';
import { Activity, BarChart3, EyeOff, Plus, Trash2 } from 'lucide-react';
import { encontrarIpaItemParaIndicador } from '../../data/consultores';
import { dadoCongelado } from '../../data/dadosDesatualizados';
import { formatarNumeroPtBr } from '../../data/indicesCatalogoHome';
import type { ItemCoberturaPastaDetalhe } from '../../data/lacunasOperacionaisData';
import type { IndicadorOperacionalDerivado, OkrSalvoPasta } from '../../data/okrsLocalStore';
import { resolverPerformanceComparativaJoinville } from '../../data/performanceComparativa';
import { AcoesCongeladas } from '../dados/DadoDesatualizado';
import { IpaScoreBadge } from '../governanca/IpaScoreBadge';

/** Um ponto da árvore por dentro: nota no índice, painel da FEPESE, números do dia a dia e metas. */
export const DetalheIndicador: React.FC<{
  item: ItemCoberturaPastaDetalhe;
  pastaSigla: string;
  podeEditar: boolean;
  operacionais: IndicadorOperacionalDerivado[];
  metas: OkrSalvoPasta[];
  onAcompanhar: (item: ItemCoberturaPastaDetalhe) => void;
  onExcluirOperacional: (id: string) => void;
}> = ({
  item,
  pastaSigla,
  podeEditar,
  operacionais: operacionaisDoNo,
  metas: okrsDoIndicador,
  onAcompanhar,
  onExcluirOperacional,
}) => {
  const performance = resolverPerformanceComparativaJoinville(item, pastaSigla);
  const ipaItem = encontrarIpaItemParaIndicador(pastaSigla, item.nome);
  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span>
          {item.papelNaPasta === 'Titular'
            ? 'Esta Pasta é a responsável principal.'
            : `Responsabilidade dividida. A principal é da ${item.pastaPrincipal}.`}
          {item.escopoCompetencia === 'COMPARTILHADA' &&
            item.orgaoExterno &&
            ` Dividida também com ${item.orgaoExterno}.`}
        </span>
        {ipaItem && (
          <IpaScoreBadge
            importancia={ipaItem.importancia}
            desempenho={ipaItem.desempenho}
            quadrante={ipaItem.quadrante}
          />
        )}
      </p>
      {/* Nível 2: Joinville neste índice */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/75 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-teal-700" />
            Joinville neste índice
          </span>
          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700">
            {performance.fonteIndice}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-md border border-slate-200/90 bg-white p-2.5 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Posição
            </p>
            <p className="font-semibold text-slate-900 tabular-nums leading-snug">
              {performance.posicaoOficial ?? 'Sem dado'}
            </p>
            {performance.deltaEdicaoAnterior && (
              <p className="text-xs font-mono text-slate-600 tabular-nums">
                {performance.deltaEdicaoAnterior}
              </p>
            )}
          </div>

          <div className="rounded-md border border-slate-200/90 bg-white p-2.5 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nota
            </p>
            <p className="font-semibold text-slate-900 tabular-nums leading-snug">
              {performance.notaScoreOficial ?? 'Sem dado'}
            </p>
            <p className="text-xs text-slate-500 leading-snug">
              {performance.faixaEscopo}
            </p>
          </div>

          <div className="rounded-md border border-slate-200/90 bg-white p-2.5 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Distância e referência
            </p>
            {performance.gapReferencia ? (
              <p className="text-xs font-medium text-slate-800 tabular-nums leading-snug">
                {performance.gapReferencia}
              </p>
            ) : (
              <p className="text-xs font-mono text-slate-500 leading-snug">
                Esta fonte não traz o indicador nas outras cidades
              </p>
            )}
          </div>
        </div>

        {performance.clpVinculado && (
          <div
            className={`rounded-md border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
              performance.clpVinculado.abaixoPosicao100
                ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                : 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
            }`}
          >
            <span className="font-semibold">
              CLP 2026 · Pilar {performance.clpVinculado.nome}
            </span>
            <span className="font-mono tabular-nums">
              <strong>{performance.clpVinculado.colocacao}º</strong> · Nota{' '}
              {formatarNumeroPtBr(performance.clpVinculado.nota, 2)} · Δ{' '}
              {performance.clpVinculado.delta > 0
                ? `+${performance.clpVinculado.delta}`
                : performance.clpVinculado.delta}{' '}
              · Peso {formatarNumeroPtBr(performance.clpVinculado.pesoPct, 2)}%
            </span>
          </div>
        )}
      </div>

      {/* Nível 3: O que a equipe acompanha no dia a dia + OKRs / Congress */}
      <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-teal-700" />
            O que a equipe acompanha no dia a dia
          </span>
          <AcoesCongeladas chave={item.id} />
          {podeEditar && !dadoCongelado(item.id) && (
          <button
            type="button"
            onClick={() => onAcompanhar(item)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            Acompanhar um indicador operacional
          </button>
          )}
        </div>

        {/* Status FEPESE oficial */}
        <div
          className={`rounded-lg border p-3 text-xs space-y-1 ${
            item.status === 'PRONTO'
              ? 'border-emerald-200 bg-emerald-50/50'
              : item.status === 'BACKLOG_FEPESE'
                ? 'border-amber-200 bg-amber-50/50'
                : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
              {item.status === 'INEXISTENTE' && (
                <EyeOff className="w-3.5 h-3.5 text-slate-500" />
              )}
              Painel da FEPESE (Joinville 360)
            </span>
            <span
              title={
                item.status === 'INEXISTENTE'
                  ? 'Status técnico: INEXISTENTE (sem indicador operacional)'
                  : item.status === 'BACKLOG_FEPESE'
                    ? 'Status técnico: BACKLOG_FEPESE (painel ainda não entregue)'
                    : 'Status técnico: PRONTO'
              }
              className="font-mono text-xs font-bold px-2 py-0.5 rounded border bg-white border-slate-200 text-slate-700"
            >
              {item.status === 'PRONTO'
                ? 'Painel entregue'
                : item.status === 'BACKLOG_FEPESE'
                  ? 'Em fila FEPESE'
                  : 'Falta o indicador do dia a dia'}
            </span>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            {item.status === 'INEXISTENTE'
              ? `O que falta aqui é um número mensal da equipe, não o do índice, que está acima. ${item.notaCobertura}`
              : item.notaCobertura}
          </p>
        </div>

        {/* Indicadores Operacionais derivados pela Pasta */}
        {operacionaisDoNo.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Escolhidos pela Pasta (
              {operacionaisDoNo.length})
            </p>
            {operacionaisDoNo.map((op) => (
              <div
                key={op.id}
                className="rounded-lg border border-teal-200 bg-teal-50/35 px-3 py-2.5 flex flex-wrap items-start justify-between gap-2 text-xs"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-900">
                      {op.nome}
                    </span>
                    <span className="px-1.5 py-0.5 text-xs font-mono font-semibold rounded border border-teal-200 bg-white text-teal-800">
                      {op.periodicidade}
                    </span>
                    <span className="px-1.5 py-0.5 text-xs font-mono rounded border border-slate-200 bg-white text-slate-600">
                      Unid.: {op.unidade}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-slate-600">
                    Valor de partida: {op.baseline ?? 'não informado'} · Aonde quer chegar:{' '}
                    {op.meta ?? 'não informado'}
                  </p>
                </div>
                {podeEditar && (
                <button
                  type="button"
                  onClick={() =>
                    onExcluirOperacional(op.id)
                  }
                  aria-label={`Remover indicador operacional ${op.nome}`}
                  className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            A Pasta ainda não escolheu um número do dia a dia para este indicador.
          </p>
        )}

        {/* Cadeia OKR -> Congress para este nó */}
        {okrsDoIndicador.length > 0 ? (
          <div className="space-y-1.5 pt-1 border-t border-slate-100">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Metas e projetos ligados ({okrsDoIndicador.length})
            </p>
            {okrsDoIndicador.map((okr) => (
              <div
                key={okr.id}
                className="rounded-lg border border-indigo-200/70 bg-indigo-50/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-indigo-950">Meta: </span>
                  <span className="text-slate-800">{okr.objetivo}</span>
                  {okr.indicadorOperacionalNome && (
                    <span className="block text-xs font-mono text-teal-800 mt-0.5">
                      Operacional: {okr.indicadorOperacionalNome}
                    </span>
                  )}
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 whitespace-nowrap">
                  Congress:{' '}
                  {okr.congressLink?.congressProjetoId
                    ? `#${okr.congressLink.congressProjetoId}`
                    : 'Não vinculado'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-1 border-t border-slate-100">
            Nenhuma meta ou projeto do Congress ligado a este indicador.
          </p>
        )}
      </div>
    </div>
  );
};
