import React, { useState } from 'react';
import { PROPOSTAS_DAS_PERGUNTAS } from '../../data/propostasDeIndicadores';
import { BOTAO, SIGLA, TITULO } from '../prefeita/estilos';
import { PropostaNossa } from './PropostaNossa';

const POR_VEZ = 6;
const PASTAS = [...new Set(PROPOSTAS_DAS_PERGUNTAS.map((p) => p.pasta))].sort();

/** As perguntas sem indicador definido pela FEPESE, cada uma com o que propomos medir. */
export const PerguntasMapeadas: React.FC = () => {
  const [pasta, setPasta] = useState('');
  const [mostrarTodas, setMostrarTodas] = useState(false);
  const lista = PROPOSTAS_DAS_PERGUNTAS.filter((p) => !pasta || p.pasta === pasta);
  return (
    <section
      aria-labelledby="perguntas-so-mapeadas"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="p-5 space-y-3.5">
        <div>
          <h2 id="perguntas-so-mapeadas" className={TITULO}>
            Perguntas que a FEPESE só mapeou
          </h2>
          <p className="mt-0.5 text-sm text-slate-700">
            Ainda não têm indicador definido. Para cada uma, o que propomos medir.
          </p>
        </div>
        <div role="group" aria-label="Filtrar as perguntas pela Pasta" className="flex flex-wrap gap-2">
          {['', ...PASTAS].map((sigla) => (
            <button
              key={sigla}
              type="button"
              aria-pressed={pasta === sigla}
              onClick={() => {
                setPasta(sigla);
                setMostrarTodas(false);
              }}
              className={`${BOTAO} ${pasta === sigla ? 'border-teal-700 bg-teal-50' : ''}`}
            >
              {sigla || 'Todas'}{' '}
              <span className="tabular-nums">
                {PROPOSTAS_DAS_PERGUNTAS.filter((p) => !sigla || p.pasta === sigla).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <ul>
        {lista.slice(0, mostrarTodas ? undefined : POR_VEZ).map((p) => (
          <li
            key={p.codigo}
            className="grid gap-2.5 lg:gap-6 items-start lg:grid-cols-2 px-5 py-4 border-t border-slate-200"
          >
            <div>
              <h3 className="text-sm font-normal text-slate-900">{p.pergunta}</h3>
              <span className={SIGLA}>{p.codigo}</span>
            </div>
            <PropostaNossa proposta={p} />
          </li>
        ))}
      </ul>
      {!mostrarTodas && lista.length > POR_VEZ && (
        <div className="px-5 py-4 border-t border-slate-200">
          <button type="button" onClick={() => setMostrarTodas(true)} className={BOTAO}>
            Mostrar as {lista.length} perguntas
          </button>
        </div>
      )}
    </section>
  );
};
