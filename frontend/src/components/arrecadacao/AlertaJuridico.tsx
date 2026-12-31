import React from 'react';
import { Scale } from 'lucide-react';
import type { AlertaJuridico } from '../../services/arrecadacaoApi';
import { dataBr } from './comuns';

/** Decisão que pode atingir a regra da cidade. O módulo avisa e não conclui: isso é da PGM, com a SEFAZ. */
export const AlertasJuridicos: React.FC<{ alertas: AlertaJuridico[] }> = ({ alertas }) => (
  <>
    {alertas.map((a) => (
      <section
        key={a.id}
        aria-label={`Alerta jurídico: ${a.titulo}`}
        className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5 text-sm text-amber-900 leading-relaxed"
      >
        <Scale className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 space-y-2">
          <h2 className="text-base font-bold">{a.titulo}</h2>
          <p className="text-xs font-semibold">{a.situacao}</p>
          <p>
            {a.na_cidade.texto} {a.alcance}
          </p>
          <p>
            <strong className="font-semibold">O que fazer agora:</strong> {a.na_cidade.proximo_passo}
          </p>
          <details>
            <summary className="cursor-pointer font-semibold">O que este alerta não diz</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {[...a.nao_conclui, a.na_cidade.limite].map((texto) => (
                <li key={texto}>{texto}</li>
              ))}
            </ul>
            <p className="mt-2">
              {a.decisao}{' '}
              <a href={a.url} target="_blank" rel="noreferrer" className="underline">
                {a.fonte}
              </a>
            </p>
          </details>
        </div>
      </section>
    ))}
  </>
);

/** Data inteira, só o ano ou o ano e o mês, como a fonte deu. */
export const dataDoAto = (data: string) => (/^\d{4}$/.test(data) ? data : dataBr(data));
