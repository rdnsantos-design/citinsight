import React from 'react';
import { Check, CircleHelp, Ellipsis, TriangleAlert } from 'lucide-react';
import { NOME_SITUACAO, type SituacaoAssunto } from '../../data/caminhoDoIndice';

const ESTILO: Record<
  SituacaoAssunto,
  { fundo: string; texto: string; Icone: React.ComponentType<{ className?: string }> }
> = {
  PRONTO: { fundo: 'bg-teal-700', texto: 'text-teal-700', Icone: Check },
  DEFINIDO: { fundo: 'bg-blue-800', texto: 'text-blue-800', Icone: Ellipsis },
  MAPEADO: { fundo: 'bg-slate-600', texto: 'text-slate-600', Icone: CircleHelp },
  SEM_OPERACIONAL: { fundo: 'bg-orange-800', texto: 'text-orange-800', Icone: TriangleAlert },
};

export const BolaSituacao: React.FC<{ situacao: SituacaoAssunto }> = ({ situacao }) => {
  const { fundo, Icone } = ESTILO[situacao];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-white shrink-0 print:border print:border-slate-500 ${fundo}`}
    >
      <Icone className="w-3.5 h-3.5" />
    </span>
  );
};

/** Símbolo e nome juntos: a cor nunca é a única pista. */
export const SinalSituacao: React.FC<{ situacao: SituacaoAssunto }> = ({ situacao }) => (
  <span className={`flex items-start gap-2 text-sm font-semibold ${ESTILO[situacao].texto}`}>
    <BolaSituacao situacao={situacao} />
    <span className="pt-0.5">{NOME_SITUACAO[situacao]}</span>
  </span>
);
