import React from 'react';
import { comUnidade } from '../metas/CamposMeta';
import { SemDado } from './SemDado';

/** Um número com o rótulo em cima. Unidade longa vai embaixo, para o número caber na coluna. */
export const NumeroRotulado: React.FC<{
  rotulo: string;
  valor: number | null;
  unidade: string | null;
  motivo?: string;
  /** Letra menor no rótulo, para a lista das prioridades. */
  pequeno?: boolean;
  className: string;
}> = ({ rotulo, valor, unidade, motivo, pequeno = false, className }) => {
  const letra = pequeno ? 'text-[11px]' : 'text-xs';
  return (
    <div className="min-w-0">
      <p className={`${letra} text-slate-600`}>{rotulo}</p>
      {valor === null ? (
        <SemDado motivo={motivo} className="mt-0.5" />
      ) : (
        <>
          <p className={`tabular-nums ${className}`}>{comUnidade(valor, unidade === '%' ? '%' : null)}</p>
          {unidade && unidade !== '%' && (
            <p className={`${letra} leading-snug text-slate-600`}>{unidade}</p>
          )}
        </>
      )}
    </div>
  );
};
