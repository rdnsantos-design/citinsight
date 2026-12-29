import React from 'react';
import type { IpaQuadrant } from '../../types/pastaConsultor';

export interface IpaScoreBadgeProps {
  importancia: number | null;
  desempenho: number | null;
  quadrante: IpaQuadrant;
  title?: string;
  className?: string;
}

export const IpaScoreBadge: React.FC<IpaScoreBadgeProps> = ({
  importancia,
  desempenho,
  quadrante,
  title,
  className = '',
}) => {
  const importanciaValida =
    typeof importancia === 'number' && Number.isFinite(importancia);
  const desempenhoValido =
    typeof desempenho === 'number' && Number.isFinite(desempenho);

  const ehCegueira = !desempenhoValido || quadrante === 'CEGUEIRA';

  const texto = ehCegueira
    ? importanciaValida
      ? `Y: ${Math.round(importancia!)} · X: n/d · Sem painel`
      : 'X: n/d · Sem painel'
    : `Y: ${importanciaValida ? Math.round(importancia!) : 'n/d'} · X: ${Math.round(
        desempenho!
      )} · ${quadrante}`;

  const estiloCor = ehCegueira
    ? 'border-amber-300 bg-amber-50 text-amber-900'
    : quadrante === 'Q1'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : quadrante === 'Q2'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-slate-200 bg-slate-50 text-slate-700';

  const tituloPadrao = ehCegueira
    ? 'Importância e desempenho: sem dado de desempenho (X: n/d · Sem painel de acompanhamento · valor null)'
    : `Importância e desempenho · Eixo Y (Importância): ${
        importanciaValida ? Math.round(importancia!) : 'n/d'
      } · Eixo X (Desempenho): ${Math.round(desempenho!)} · Quadrante ${quadrante}`;

  return (
    <span
      title={title ?? tituloPadrao}
      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border whitespace-nowrap tabular-nums shrink-0 ${estiloCor} ${className}`}
    >
      {texto}
    </span>
  );
};

export interface IpaPendenteBadgeProps {
  className?: string;
  title?: string;
}

export const IpaPendenteBadge: React.FC<IpaPendenteBadgeProps> = ({
  className = '',
  title = 'Pasta ou indicador ainda sem avaliação no Consultor',
}) => (
  <span
    title={title}
    className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium rounded border border-slate-200/90 bg-slate-50 text-slate-500 whitespace-nowrap shrink-0 ${className}`}
  >
    Ainda sem avaliação
  </span>
);
