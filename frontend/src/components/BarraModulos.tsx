import React from 'react';
import { Building2 } from 'lucide-react';
import { useCidadeAtiva } from '../context/CidadeContext';
import { LinkInterno } from '../navegacao/LinkInterno';
import { IDS_MODULOS, MODULOS, type ModuloId } from '../navegacao/modulos';
import { SeletorCidade } from './SeletorCidade';
import { BotaoApresentacao } from './apresentacao/ModoApresentacao';

/** Troca entre os três módulos, sempre à vista no alto. No celular, a cidade fica em "Mais". */
export const BarraModulos: React.FC<{ modulo: ModuloId }> = ({ modulo }) => {
  const { cidadeAtiva } = useCidadeAtiva();
  return (
    <header className="print:hidden sticky top-0 z-40 flex h-14 items-center border-b border-slate-200 bg-white px-2 lg:h-18 lg:pl-0 lg:pr-8">
      <div className="hidden w-64 shrink-0 items-center gap-2 px-6 lg:flex">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-marinho text-white">
          <Building2 className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="font-sans text-lg font-extrabold text-marinho">CitInsight</p>
        <p className="truncate text-sm font-medium text-slate-600">{cidadeAtiva.nome}</p>
      </div>
      <nav aria-label="Módulos" className="flex min-w-0 flex-1 gap-1 lg:gap-2">
        {IDS_MODULOS.map((id) => {
          const { nome, frase, icone: Icone, inicio } = MODULOS[id];
          const aberto = id === modulo;
          return (
            <LinkInterno
              key={id}
              para={inicio}
              aria-current={aberto ? 'true' : undefined}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-lg px-2.5 max-lg:flex-auto lg:h-14 lg:gap-3 lg:px-4 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-petroleo ${
                aberto
                  ? 'bg-marinho text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-marinho'
              }`}
            >
              <Icone className="h-4.5 w-4.5 shrink-0 lg:h-6 lg:w-6" aria-hidden="true" />
              <span className="flex flex-col">
                <span
                  className={`font-sans text-sm lg:text-lg lg:leading-snug ${aberto ? 'font-bold' : 'font-semibold'}`}
                >
                  {nome}
                </span>
                <span
                  className={`hidden text-xs xl:block ${aberto ? 'text-slate-200' : 'text-slate-600'}`}
                >
                  {frase}
                </span>
              </span>
            </LinkInterno>
          );
        })}
      </nav>
      <div className="hidden shrink-0 items-center gap-4 lg:flex">
        <BotaoApresentacao variant="barra" />
        <SeletorCidade variant="barra" />
      </div>
    </header>
  );
};
