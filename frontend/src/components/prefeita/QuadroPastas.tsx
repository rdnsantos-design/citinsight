import React, { useState } from 'react';
import type { ApiPrefeitaSemaforoPasta } from '../../services/api';
import {
  COR_SITUACAO_PASTA,
  REGRA_SEMAFORO,
  SITUACAO_NAO_CARREGADA,
  SITUACOES_PASTA,
  explicarSemNumero,
  motivoCurto,
  rotuloSituacao,
} from '../../utils/leituraPasta';
import { CARTAO, LINK, TITULO } from './estilos';

/** As 24 Pastas em quatro grupos, com o motivo de cada uma. */
export const QuadroPastas: React.FC<{
  pastas: ApiPrefeitaSemaforoPasta[];
  /** false enquanto a situação não veio do servidor. */
  carregada: boolean;
  onSelectPasta?: (sigla: string) => void;
  onAbrirPastas: () => void;
}> = ({ pastas, carregada, onSelectPasta, onAbrirPastas }) => {
  const [explicar, setExplicar] = useState(false);
  return (
    <section className={`${CARTAO} space-y-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className={TITULO}>Como estão as {pastas.length} Pastas</h2>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <button
            type="button"
            aria-expanded={explicar}
            onClick={() => setExplicar((v) => !v)}
            className={LINK}
          >
            O que é o alvo
          </button>
          <button type="button" onClick={onAbrirPastas} className={LINK}>
            Abrir Pastas e metas
          </button>
        </div>
      </div>
      {explicar && (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 leading-relaxed">
          {REGRA_SEMAFORO}
        </p>
      )}
      {!carregada && (
        <p className="text-sm text-slate-700">
          {SITUACAO_NAO_CARREGADA}. Ela aparece aqui quando o servidor responder.
        </p>
      )}
      {carregada && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {SITUACOES_PASTA.map((situacao) => {
            const grupo = pastas.filter((p) => p.semaforo_status === situacao);
            const { fundo, texto } = COR_SITUACAO_PASTA[situacao];
            return (
              <div key={situacao} className={`rounded-lg p-4 ${fundo}`}>
                <h3 className={`text-sm font-semibold ${texto}`}>
                  <span className="mr-1.5 text-2xl font-bold tabular-nums">{grupo.length}</span>
                  {rotuloSituacao(situacao, grupo.length)}
                </h3>
                {situacao === 'SEM_DADOS' ? (
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">{explicarSemNumero(grupo)}</p>
                ) : (
                  <ul className="mt-1 text-sm text-slate-700 leading-snug">
                    {grupo.map((pasta) => (
                      <li key={pasta.sigla}>
                        <button
                          type="button"
                          onClick={() => onSelectPasta?.(pasta.sigla)}
                          className="w-full py-1.5 text-left rounded hover:underline focus-visible:outline-2 focus-visible:outline-teal-700"
                        >
                          <strong className="font-semibold text-slate-900">{pasta.sigla}:</strong>{' '}
                          {motivoCurto(pasta)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
