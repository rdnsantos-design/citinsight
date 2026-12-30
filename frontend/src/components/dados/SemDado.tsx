import React from 'react';

/** Vazio, texto "null" e número inválido são falta de dado. Zero é dado. */
export function faltaDado(valor: unknown): boolean {
  if (valor === null || valor === undefined) return true;
  if (typeof valor === 'number') return !Number.isFinite(valor);
  return typeof valor === 'string' && ['', 'null', 'undefined', 'nan'].includes(valor.trim().toLowerCase());
}

/** Lugar de um número que não existe. Sempre neutro: falta de dado não é resultado bom nem ruim. */
export const SemDado: React.FC<{
  /** Por que falta, em poucas palavras. Sem motivo conhecido, não escrever nenhum. */
  motivo?: string | null;
  className?: string;
}> = ({ motivo, className = '' }) => (
  <span className={`inline-flex flex-col items-start gap-0.5 ${className}`}>
    <span className="rounded-md border border-dashed border-slate-400 bg-slate-100 px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-slate-600">
      Sem dado
    </span>
    {!faltaDado(motivo) && <span className="text-xs font-normal text-slate-600">{motivo}</span>}
  </span>
);
