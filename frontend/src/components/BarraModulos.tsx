import React from 'react';
import { useCidadeAtiva } from '../context/CidadeContext';
import { LinkInterno } from '../navegacao/LinkInterno';
import { IDS_MODULOS, MODULOS, type ModuloId } from '../navegacao/modulos';
import { SeletorCidade } from './SeletorCidade';
import { BotaoApresentacao } from './apresentacao/ModoApresentacao';

/** Troca entre os três módulos, sempre à vista no alto. No celular, a cidade fica em "Mais". */
export const BarraModulos: React.FC<{ modulo: ModuloId }> = ({ modulo }) => {
  const { cidadeAtiva } = useCidadeAtiva();
  return (
    <header className="print:hidden sticky top-0 z-40 flex h-14 items-end bg-[#0b4f4a] px-2 lg:h-18 lg:pl-0 lg:pr-8">
      <div className="hidden w-64 shrink-0 self-center px-6 text-white lg:block">
        <p className="font-display text-xl font-bold leading-tight">CitInsight</p>
        <p className="truncate text-sm text-teal-100">Prefeitura de {cidadeAtiva.nome}</p>
      </div>
      <nav aria-label="Módulos" className="flex min-w-0 flex-1 lg:gap-1.5">
        {IDS_MODULOS.map((id) => {
          const { nome, frase, icone: Icone, inicio } = MODULOS[id];
          const aberto = id === modulo;
          return (
            <LinkInterno
              key={id}
              para={inicio}
              aria-current={aberto ? 'true' : undefined}
              className={`flex h-12 items-center justify-center gap-1.5 rounded-t-xl px-2.5 max-lg:flex-auto lg:h-15.5 lg:gap-3 lg:px-5.5 focus-visible:outline-2 focus-visible:-outline-offset-4 ${
                aberto
                  ? 'bg-[#F8FAFC] text-slate-900 focus-visible:outline-teal-700'
                  : 'text-white hover:bg-white/10 focus-visible:outline-white'
              }`}
            >
              <Icone className="h-4.5 w-4.5 shrink-0 lg:h-6 lg:w-6" aria-hidden="true" />
              <span className="flex flex-col">
                <span
                  className={`font-display text-sm lg:text-lg lg:leading-snug ${aberto ? 'font-bold' : 'font-semibold'}`}
                >
                  {nome}
                </span>
                <span
                  className={`hidden text-xs xl:block ${aberto ? 'text-slate-600' : 'text-teal-100'}`}
                >
                  {frase}
                </span>
              </span>
            </LinkInterno>
          );
        })}
      </nav>
      <div className="hidden shrink-0 items-center gap-4 self-center lg:flex">
        <BotaoApresentacao variant="barra" />
        <SeletorCidade variant="barra" />
      </div>
    </header>
  );
};
