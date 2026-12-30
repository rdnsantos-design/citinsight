import React from 'react';
import { Database, FlaskConical } from 'lucide-react';

const ORIGEM = {
  publicos: ['dados públicos', Database],
  hipotese: ['hipótese', FlaskConical],
} as const;

/** De onde vem o que está na tela. Sempre neutra: origem não é resultado bom nem ruim. */
export const EtiquetaOrigem: React.FC<{ origem: keyof typeof ORIGEM; escuro?: boolean }> = ({
  origem,
  escuro = false,
}) => {
  const [texto, Icone] = ORIGEM[origem];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        escuro ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'
      }`}
    >
      <Icone className="h-3 w-3" aria-hidden="true" />
      {texto}
    </span>
  );
};
