import React from 'react';
import { useCidadeAtiva } from '../../context/CidadeContext';
import { LinkInterno } from '../../navegacao/LinkInterno';
import type { AbaCidadao } from '../../navegacao/rotas';
import { CARTAO } from '../arrecadacao/comuns';

const ABAS: { aba?: AbaCidadao; nome: string }[] = [
  { nome: 'Estudos' },
  { aba: 'indicadores', nome: 'O que tem indicador' },
  { aba: 'catalogo', nome: 'Catálogo de serviços' },
];

export const TituloCidadao: React.FC<{ aba?: AbaCidadao; children: React.ReactNode }> = ({
  aba: atual,
  children,
}) => (
  <header className="space-y-4">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Cidadão</h1>
      <p className="mt-1 max-w-3xl text-base text-slate-700">{children}</p>
    </div>
    <nav aria-label="Partes do módulo Cidadão" className="flex flex-wrap gap-2">
      {ABAS.map(({ aba, nome }) => (
        <LinkInterno
          key={nome}
          para={{ secao: 'cidadao', ...(aba && { aba }) }}
          aria-current={aba === atual ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center rounded-lg border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
            aba === atual
              ? 'border-teal-700 bg-teal-700 text-white'
              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
          }`}
        >
          {nome}
        </LinkInterno>
      ))}
    </nav>
  </header>
);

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
