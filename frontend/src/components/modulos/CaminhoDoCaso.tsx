import React from 'react';
import { MODULOS, type ModuloId } from '../../navegacao/modulos';

/** Módulos que estudam casos. A meta e o acompanhamento ficam sempre em Gestão. */
export type ModuloDeCasos = Exclude<ModuloId, 'gestao'>;

/** Onde o caso está no caminho: do estudo à meta e ao acompanhamento. */
export const CaminhoDoCaso: React.FC<{ modulo: ModuloDeCasos; etapa: 1 | 2 | 3 }> = ({
  modulo,
  etapa,
}) => {
  const etapas = [
    { nome: 'Caso', onde: MODULOS[modulo].nome },
    { nome: 'Meta', onde: MODULOS.gestao.nome },
    { nome: 'Acompanhamento', onde: MODULOS.gestao.nome },
  ];
  return (
    <ol
      aria-label="Caminho deste caso"
      className="flex justify-between gap-2 rounded-xl novo:rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:justify-start sm:gap-8 sm:px-6"
    >
      {etapas.map(({ nome, onde }, i) => {
        const atual = i + 1 === etapa;
        return (
          <li
            key={nome}
            aria-current={atual ? 'step' : undefined}
            className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2.5"
          >
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] text-sm font-bold ${
                atual
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-slate-400 bg-white text-slate-600'
              }`}
            >
              {i + 1}
            </span>
            <span className="flex flex-col leading-tight">
              <span className={`text-sm text-slate-900 ${atual ? 'font-bold' : 'font-medium'}`}>
                {nome}
              </span>
              <span className="text-xs text-slate-600">em {onde}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
};
