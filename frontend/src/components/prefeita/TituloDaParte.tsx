import React from 'react';

/** Título de uma parte da página, fora do cartão, com a ação à direita. */
export const TituloDaParte: React.FC<{
  titulo: string;
  subtitulo?: string;
  children?: React.ReactNode;
}> = ({ titulo, subtitulo, children }) => (
  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
    <div className="min-w-0">
      <h2 className="text-xl font-bold text-marinho">{titulo}</h2>
      {subtitulo && <p className="mt-0.5 text-sm sm:text-base text-slate-600">{subtitulo}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-x-5 gap-y-1">{children}</div>}
  </div>
);
