import React from 'react';
import type { NotaPrioridade } from '../../services/metasApi';
import { IMPACTO } from '../../utils/impactoNoCidadao';

/** O impacto para o cidadão e o motivo, visíveis em cada assunto. */
export const ImpactoNoCidadao: React.FC<{
  nota: NotaPrioridade | null;
  /** Sem o nome do fator, para caber no cartão. */
  curto?: boolean;
}> = ({ nota, curto = false }) => {
  if (!nota?.classe) {
    return (
      <p className="text-sm text-slate-600">
        <strong className="font-semibold text-slate-900">Impacto para o cidadão:</strong> ainda sem
        classificação
      </p>
    );
  }
  const { rotulo, fator, explicacao, nivel } = IMPACTO[nota.classe];
  return (
    <p className="text-sm text-slate-600 leading-relaxed">
      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
        <span className="flex gap-0.5" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`w-2.5 h-2.5 rounded-full ${n <= nivel ? 'bg-indigo-700' : 'bg-slate-200'}`}
            />
          ))}
        </span>
        Impacto para o cidadão: {rotulo.toLowerCase()}
      </span>{' '}
      {!curto && `(fator ${fator}: ${explicacao}). `}
      {nota.justificativaClasse}
      {nota.confiancaClasse === 'Baixa' && ' Classificação pouco segura.'}
    </p>
  );
};
