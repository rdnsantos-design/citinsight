import React, { useState } from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { fraseDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { ReguaCidades } from '../prefeita/ReguaCidades';
import { SimboloDoTema } from '../prefeita/SimboloDoTema';
import { SIGLA } from '../prefeita/estilos';
import { Botoes, Detalhes, Marca, type Resposta } from './Assunto';
import { ImpactoNoCidadao } from './ImpactoNoCidadao';
import { CARTAO } from './comum';

/** Os assuntos em que Joinville está mais atrás, lado a lado. */
export const CincoPiores: React.FC<{
  temas: CandidataPrioridade[];
  ciclo: string;
  respostas: Record<string, Resposta>;
  cheio: boolean;
  onResponder: (id: string, resposta: Resposta | null) => void;
}> = ({ temas, ciclo, respostas, cheio, onResponder }) => {
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const aberto = temas.find((c) => c.id === abertoId);
  if (temas.length === 0) return null;
  return (
    <section aria-label="Onde Joinville está pior" className={`${CARTAO} p-5 space-y-4`}>
      <div>
        <h2 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900">
          {temas.length === 5 ? 'Os cinco piores' : 'Onde Joinville está pior'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 leading-relaxed">
          Onde Joinville está mais atrás das cidades do mesmo porte, no que a Prefeitura controla, o cidadão
          percebe e tem número atual. Os demais estão na lista abaixo.
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {temas.map((tema) => {
          const { posicao, total } = posicaoDoTema(tema);
          const escolhido = respostas[tema.id] === 'SIM';
          return (
            <li
              key={tema.id}
              className={`flex flex-col gap-2 rounded-xl border p-4 ${
                escolhido ? 'border-teal-700 bg-teal-50/60' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-teal-800">
                <SimboloDoTema nome={tema.nome} pastaSigla={tema.pastaSigla} />
                <span className={SIGLA}>{tema.pastaSigla}</span>
              </div>
              <h3 className="text-base font-semibold leading-snug text-slate-900 xl:min-h-16">{tema.nome}</h3>
              {posicao !== null && total !== null && (
                <>
                  <p className="text-sm text-slate-700">
                    <strong className="text-3xl font-bold text-orange-700 tabular-nums">{posicao}ª</strong> de{' '}
                    {total}
                  </p>
                  <ReguaCidades posicao={posicao} total={total} />
                </>
              )}
              <p className="text-sm text-slate-700 leading-relaxed">{fraseDoTema(tema)}</p>
              <ImpactoNoCidadao nota={tema.nota} curto />
              <Marca resposta={respostas[tema.id]} />
              <div className="mt-auto pt-2 flex flex-col gap-1">
                <Botoes
                  tema={tema}
                  escolhido={escolhido}
                  cheio={cheio}
                  aberto={abertoId === tema.id}
                  onResponder={(r) => onResponder(tema.id, r)}
                  onAbrir={() => setAbertoId((id) => (id === tema.id ? null : tema.id))}
                />
              </div>
            </li>
          );
        })}
      </ol>
      {aberto && (
        <div className="space-y-3">
          <p className="text-base font-semibold text-slate-900">{aberto.nome}</p>
          <Detalhes
            key={aberto.id}
            tema={aberto}
            ciclo={ciclo}
            resposta={respostas[aberto.id]}
            onResponder={(r) => onResponder(aberto.id, r)}
          />
        </div>
      )}
    </section>
  );
};
