import React from 'react';
import { useCidadeAtiva } from '../../context/CidadeContext';
import { CARTAO } from '../arrecadacao/comuns';

export const SoJoinville: React.FC<{
  titulo?: string;
  texto?: string;
  children: React.ReactNode;
}> = ({ titulo = 'Cidadão', texto, children }) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  if (ehJoinville) return <>{children}</>;
  return (
    <section className={CARTAO}>
      <h1 className="text-lg font-bold text-slate-900">{titulo}</h1>
      <p className="mt-1 text-sm text-slate-700">
        {texto ??
          `Os estudos foram escritos só para Joinville. Ainda não há estudo para ${cidadeAtiva.nome}.`}
      </p>
    </section>
  );
};
