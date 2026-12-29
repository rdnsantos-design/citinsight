import React from 'react';

export interface Parte {
  nome: string;
  total: number;
  cor: string;
}

/** Barra dividida com a legenda embaixo; os números ficam na legenda. */
export const BarraDePartes: React.FC<{ titulo: string; partes: Parte[] }> = ({ titulo, partes }) => (
  <div>
    <h3 className="text-sm font-semibold text-slate-900">{titulo}</h3>
    <div aria-hidden="true" className="mt-2 flex gap-0.5 h-3.5 rounded-full overflow-hidden">
      {partes.map(({ nome, total, cor }) => (
        <span key={nome} className={cor} style={{ flexGrow: total }} />
      ))}
    </div>
    <ul className="mt-2.5 space-y-1 text-sm text-slate-800">
      {partes.map(({ nome, total, cor }) => (
        <li key={nome} className="flex items-baseline gap-2">
          <span aria-hidden="true" className={`w-2.5 h-2.5 shrink-0 rounded-sm ${cor}`} />
          <strong className="tabular-nums">{total}</strong>
          <span>{nome}</span>
        </li>
      ))}
    </ul>
  </div>
);
