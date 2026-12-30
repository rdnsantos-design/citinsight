import React from 'react';
import { useCidadeAtiva } from '../../context/CidadeContext';
import { CARTAO } from '../arrecadacao/comuns';

export const SoJoinville: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  if (ehJoinville) return <>{children}</>;
  return (
    <section className={CARTAO}>
      <h1 className="text-lg font-bold text-slate-900">Cidadão</h1>
      <p className="mt-1 text-sm text-slate-700">
        Os estudos foram escritos só para Joinville. Ainda não há estudo para {cidadeAtiva.nome}.
      </p>
    </section>
  );
};
