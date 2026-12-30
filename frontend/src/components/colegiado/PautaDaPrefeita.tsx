import React from 'react';
import type { Implantacao } from '../../services/metasApi';
import type { AssuntoDoColegiado } from '../../utils/assuntosDoColegiado';
import { fatosDoTema } from '../../utils/prioridadesDaPrefeita';
import { SimboloDoTema } from '../prefeita/SimboloDoTema';
import { BOTAO, CARTAO, LINK, SIGLA, TITULO } from '../prefeita/estilos';

/** O que a prefeita separou para a reunião. Some da lista quando ela muda a resposta. */
export const PautaDaPrefeita: React.FC<{
  assuntos: AssuntoDoColegiado[];
  implantacao: Implantacao | null;
  bloqueado: boolean;
  onPerguntar: (pergunta: string) => void;
  onAbrirImplantacao: () => void;
}> = ({ assuntos, implantacao, bloqueado, onPerguntar, onAbrirImplantacao }) => {
  const discutirCriterio = implantacao?.metodo === 'DISCUTIR';
  const pesos = implantacao?.pesosNota;
  if (assuntos.length === 0 && !discutirCriterio) return null;
  return (
    <section className={CARTAO}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className={TITULO}>A prefeita quer discutir</h2>
        <button type="button" onClick={onAbrirImplantacao} className={LINK}>
          Rever as escolhas
        </button>
      </div>
      <ul className="mt-3">
        {assuntos.map((a) => (
          <li
            key={a.chave}
            className="border-t border-slate-200 py-4 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <div className="flex-1 min-w-0 flex items-start gap-3">
              <span className="shrink-0 grid place-items-center w-11 h-11 rounded-xl bg-teal-50 text-teal-800">
                <SimboloDoTema nome={a.nome} pastaSigla={a.pastaSigla} />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 leading-snug">
                  {a.nome} <span className={SIGLA}>{a.pastaSigla}</span>
                </p>
                <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">
                  {a.tema ? fatosDoTema(a.tema) : `Cobrança: ${a.assunto}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={bloqueado}
              aria-label={`Preparar a discussão sobre ${a.nome}`}
              onClick={() =>
                onPerguntar(
                  `O que a reunião precisa saber para decidir sobre "${a.nome}" (Pasta ${a.pastaSigla})?`
                )
              }
              className={`${BOTAO} shrink-0`}
            >
              Preparar a discussão
            </button>
          </li>
        ))}
        {discutirCriterio && (
          <li className="border-t border-slate-200 py-4">
            <p className="font-semibold text-slate-900">O critério que ordena os assuntos</p>
            {pesos && (
              <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">
                Hoje a nota soma {pesos.distancia}% de distância das outras cidades, {pesos.importancia}% de
                impacto para o cidadão e {pesos.autonomia}% de autonomia da Prefeitura.
              </p>
            )}
          </li>
        )}
      </ul>
    </section>
  );
};
