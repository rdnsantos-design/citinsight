import React, { useState } from 'react';
import { WandSparkles } from 'lucide-react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { SeloRascunho } from '../dados/SeloRascunho';
import { CARTAO, PEDIR_A_IA } from './comum';

/** Os assuntos que a IA escolheria, só quando a prefeita pede. Nada é marcado sozinho. */
export const SegundaOpiniao: React.FC<{ candidatas: CandidataPrioridade[] }> = ({ candidatas }) => {
  const [aberta, setAberta] = useState(false);
  const sugeridas = candidatas.filter((c) => c.sugerida);
  if (sugeridas.length === 0) return null;
  return (
    <section aria-label="Segunda opinião" className={`${CARTAO} p-5`}>
      <h2 className="flex items-center gap-2 text-base font-bold text-marinho">
        <WandSparkles className="h-4 w-4 shrink-0 text-petroleo" aria-hidden="true" />
        Quer uma segunda opinião?
      </h2>
      {aberta ? (
        <div className="mt-3 space-y-3 text-sm">
          <p className="flex flex-wrap items-center gap-1.5">
            <SeloRascunho />
            <EtiquetaOrigem origem="hipotese" />
          </p>
          <ol className="space-y-2">
            {sugeridas.map((c) => (
              <li key={c.id}>
                <strong className="font-bold">{c.nome}</strong> · {c.pastaSigla}
                {c.motivoSugestao && <span className="block text-xs text-slate-600">{c.motivoSugestao}</span>}
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => setAberta(false)}
            className="rounded font-bold text-petroleo hover:underline focus-visible:outline-2 focus-visible:outline-petroleo"
          >
            Fechar sugestão
          </button>
        </div>
      ) : (
        <>
          <p className="my-3 text-sm text-slate-600">
            A IA sugere {sugeridas.length} assuntos e explica por quê. Nada é marcado sozinho.
          </p>
          <button type="button" onClick={() => setAberta(true)} className={PEDIR_A_IA}>
            Ver a sugestão da IA
          </button>
        </>
      )}
    </section>
  );
};
