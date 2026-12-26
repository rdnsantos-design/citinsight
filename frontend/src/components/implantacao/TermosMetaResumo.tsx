import React from 'react';
import type { TermosMeta } from '../../services/metasApi';
import { comUnidade, formatarPrazo } from '../metas/CamposMeta';

/** O combinado com a Pasta: de onde parte, onde quer chegar, até quando e como mede. */
export const TermosMetaResumo: React.FC<{ termos: TermosMeta; mostrarMedicao?: boolean }> = ({
  termos,
  mostrarMedicao = false,
}) => (
  <div className="space-y-2 text-sm text-slate-700">
    <p className="font-semibold text-slate-900">{termos.objetivo}</p>
    <ul className="space-y-1.5">
      {termos.alvos.map((alvo, idx) => (
        <li key={`${idx}-${alvo.descricao}`}>
          {alvo.descricao}
          <span className="block font-semibold text-slate-900 tabular-nums">
            {alvo.para === null
              ? 'Sem alvo em número'
              : `${alvo.de === null ? '' : `De ${comUnidade(alvo.de, alvo.unidade)} para `}${comUnidade(alvo.para, alvo.unidade)}`}
          </span>
        </li>
      ))}
    </ul>
    <p>
      Prazo: <strong>{termos.prazo ? formatarPrazo(termos.prazo) : 'a definir'}</strong>
    </p>
    {mostrarMedicao && (
      <p>
        Como será medido: <strong>{termos.medicao ?? 'a definir'}</strong>
      </p>
    )}
  </div>
);
