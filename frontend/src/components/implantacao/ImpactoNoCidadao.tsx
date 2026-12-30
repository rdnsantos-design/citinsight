import React from 'react';
import type { NotaPrioridade } from '../../services/metasApi';
import { IMPACTO } from '../../utils/impactoNoCidadao';

/** O impacto para o cidadão e o motivo, visíveis em cada assunto. O tamanho da letra vem de fora. */
export const ImpactoNoCidadao: React.FC<{
  nota: NotaPrioridade | null;
  /** Texto que abre a linha, como a sigla da Pasta. */
  antes?: string;
}> = ({ nota, antes }) => {
  if (!nota?.classe) {
    return (
      <p>
        {antes}
        <strong className="font-semibold text-marinho">Impacto para o cidadão:</strong> ainda sem classificação
      </p>
    );
  }
  const { rotulo, nivel } = IMPACTO[nota.classe];
  return (
    <p>
      {antes}
      <span className="font-semibold text-marinho">
        <span className="mr-1 inline-flex gap-0.5" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`h-2 w-2 rounded-full ${n <= nivel ? 'bg-petroleo' : 'bg-slate-300'}`}
            />
          ))}
        </span>
        <span>Impacto para o cidadão: {rotulo.toLowerCase()}</span>
      </span>
      {nota.justificativaClasse ? `. ${nota.justificativaClasse}` : '.'}
      {nota.confiancaClasse === 'Baixa' && ' Classificação pouco segura.'}
    </p>
  );
};
