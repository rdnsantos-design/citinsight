import React from 'react';
import type { IndiceHomeCatalogoItem } from '../../data/indicesCatalogoHome';

/** Ordem de leitura do card: lugar geral, lugar entre cidades do mesmo porte e, por último, o valor. */
export const PosicaoIndiceCard: React.FC<{ indice: IndiceHomeCatalogoItem }> = ({ indice }) => {
  const { posicaoGeral, posicaoFaixa, valorTexto } = indice;

  if (!posicaoGeral) {
    return (
      <div className="space-y-1">
        <p className="pt-1 text-sm font-semibold text-slate-500">
          {valorTexto ?? indice.scoreTextoOficial}
        </p>
        {indice.destaques[0] && (
          <p className="text-[11px] text-slate-500 leading-relaxed">{indice.destaques[0]}</p>
        )}
        {valorTexto && <p className="text-[11px] text-slate-500 tabular-nums">{valorTexto}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 tabular-nums">
      <p className="leading-tight">
        <span className="text-3xl font-bold text-slate-900">{posicaoGeral.posicao}º</span>{' '}
        <span className="text-xs text-slate-600">
          entre{' '}
          {posicaoGeral.grupo ??
            `${posicaoGeral.total.toLocaleString('pt-BR')} cidades do Brasil`}
        </span>
      </p>
      <p className="text-xs text-slate-600">
        {posicaoFaixa ? (
          <>
            <span className="text-base font-semibold text-slate-800">{posicaoFaixa.posicao}º</span>{' '}
            entre{' '}
            {posicaoFaixa.grupo ??
              `${posicaoFaixa.total} cidades de 500 mil a 1 milhão de habitantes`}
          </>
        ) : (
          'Sem posição entre cidades do mesmo porte'
        )}
      </p>
      {valorTexto && <p className="text-[11px] text-slate-500">{valorTexto}</p>}
    </div>
  );
};
