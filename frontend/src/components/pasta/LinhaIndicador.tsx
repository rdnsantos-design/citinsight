import React from 'react';
import { numeroAnterior, valorComUnidade, valorCurto, type IndicadorDaTela } from '../../utils/resumoPasta';

const PILULA = 'inline-block rounded px-2.5 py-1 text-sm font-semibold whitespace-nowrap';

const SITUACAO: Record<string, { nome: string; cor: string }> = {
  ABAIXO_DO_ALVO: { nome: 'Abaixo do alvo', cor: 'bg-rose-50 text-rose-800' },
  PROXIMO: { nome: 'Perto do alvo', cor: 'bg-amber-50 text-amber-800' },
  ACIMA_DO_ALVO: { nome: 'No alvo', cor: 'bg-emerald-50 text-emerald-800' },
};

/** Nome, valor, cidade do meio, situação e posição de um indicador. */
export const LinhaIndicador: React.FC<{ indicador: IndicadorDaTela }> = ({ indicador }) => {
  const { comparado, congelado, unidade } = indicador;
  const situacao = congelado
    ? { nome: 'Número antigo', cor: 'bg-slate-100 text-slate-700' }
    : comparado && SITUACAO[comparado.status_alvo];
  const n = comparado?.n_municipios_calculo ?? 0;
  const total = comparado?.total_municipios_faixa ?? 0;
  const posicao = congelado ? null : comparado?.posicao;
  return (
    <span className="w-full grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_9rem_5.5rem] gap-x-4 gap-y-2 items-center">
      <span className="col-span-2 sm:col-span-1 min-w-0">
        <span className="block text-base font-semibold text-slate-900 leading-snug">
          {indicador.nome}
        </span>
        <span className="block mt-0.5 text-sm text-slate-600 leading-relaxed tabular-nums">
          {valorComUnidade(indicador.valor, unidade)}, em {indicador.ano}.
          {indicador.medido?.anterior && ` ${numeroAnterior(indicador.medido.anterior, unidade)}`}
          {typeof comparado?.mediana === 'number' &&
            !congelado &&
            ` Na cidade do meio, ${valorCurto(comparado.mediana, unidade)}.`}
          {comparado &&
            (n < total
              ? ` Só ${n} das ${total} cidades têm o dado.`
              : congelado && ` ${n} cidades com o dado.`)}
          {/a confirmar com a Pasta/.test(indicador.medido?.observacao ?? '') &&
            ' Número da imprensa, a confirmar com a Pasta.'}
          {indicador.naoCumpriu && (
            <strong className="font-semibold text-amber-800"> {indicador.naoCumpriu}</strong>
          )}
        </span>
      </span>
      {situacao && (
        <span>
          <span className={`${PILULA} ${situacao.cor}`}>{situacao.nome}</span>
        </span>
      )}
      {typeof posicao === 'number' && (
        <span className="justify-self-end sm:justify-self-start text-sm text-slate-600 whitespace-nowrap tabular-nums">
          <strong className="text-lg font-bold text-slate-900">{posicao}º</strong> de {n}
        </span>
      )}
    </span>
  );
};
