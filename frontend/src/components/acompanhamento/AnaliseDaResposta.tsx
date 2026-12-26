import React from 'react';
import type { AnaliseResposta, AutorCobranca } from '../../services/metasApi';
import { LEITURA } from './textos';

/** O que a IA apontou em uma resposta. A Pasta vê os mesmos apontamentos que a prefeita. */
export const AnaliseDaResposta: React.FC<{ analise: AnaliseResposta; papel: AutorCobranca }> = ({
  analise,
  papel,
}) => (
  <div className="rounded-lg border border-slate-200 bg-white px-3 py-3 space-y-3 text-xs text-slate-800">
    <p className="font-semibold text-slate-900">
      {analise.origem === 'IA' ? 'Conferência da IA' : 'Conferência simples, sem IA'}
    </p>
    {analise.pontos.length > 0 && (
      <ul className="divide-y divide-slate-200">
        {analise.pontos.map((p) => (
          <li
            key={`${p.leitura}-${p.disse}`}
            className="py-2.5 first:pt-0 last:pb-0 grid gap-x-4 gap-y-1.5 sm:grid-cols-[1fr_1fr_10.5rem]"
          >
            <p>
              <span className="block text-slate-500">A Pasta disse</span>“{p.disse}”
            </p>
            <p>
              <span className="block text-slate-500">O registro mostra</span>
              {p.registro}
            </p>
            <p>
              <span
                className={`inline-block px-2 py-0.5 font-semibold rounded border ${LEITURA[p.leitura].cor}`}
              >
                {LEITURA[p.leitura].rotulo}
              </span>
            </p>
          </li>
        ))}
      </ul>
    )}
    {analise.faltou.length > 0 && (
      <div>
        <p className="text-slate-500">O que faltou</p>
        <ul className="list-disc pl-4">
          {analise.faltou.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    )}
    {analise.completa && analise.pontos.length === 0 && (
      <p>A resposta traz número. Vale ler antes de aceitar.</p>
    )}
    <p className="text-slate-600">
      {papel === 'PASTA'
        ? 'A prefeita vê os mesmos apontamentos. Se algum estiver errado, responda e explique.'
        : 'A Pasta vê os mesmos apontamentos e pode contestar.'}
    </p>
  </div>
);
