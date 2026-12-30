import React from 'react';
import { Clock, Database, FlaskConical } from 'lucide-react';

const ORIGEM = {
  publicos: ['dados públicos', Database],
  confirmar: ['a confirmar pela Pasta', Clock],
  hipotese: ['hipótese', FlaskConical],
} as const;

/** De onde vem o que está na tela. Sempre neutra: origem não é resultado bom nem ruim. */
export const EtiquetaOrigem: React.FC<{ origem: keyof typeof ORIGEM; escuro?: boolean; borda?: boolean }> = ({
  origem,
  escuro = false,
  borda = false,
}) => {
  const [texto, Icone] = ORIGEM[origem];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold whitespace-nowrap ${
        escuro
          ? 'bg-white/10 text-xs text-white'
          : `text-[11px] text-slate-600 ${borda ? 'border border-slate-200 bg-slate-50' : 'bg-slate-100'}`
      }`}
    >
      <Icone className="h-3 w-3" aria-hidden="true" />
      {texto}
    </span>
  );
};
