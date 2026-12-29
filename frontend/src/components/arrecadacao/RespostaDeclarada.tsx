import React from 'react';
import type { PerguntaDeclarada } from '../../services/arrecadacaoApi';

const Contagem: React.FC<{
  outras: { resposta: string; cidades: string[] }[];
  propria: string | null;
  nomes: Record<string, string>;
}> = ({ outras, propria, nomes }) => (
  <ul className="mt-1.5 space-y-1">
    {outras.map((o) => (
      <li key={o.resposta}>
        <details className="text-sm text-slate-700">
          <summary className="cursor-pointer">
            <strong className="font-medium text-slate-900 tabular-nums">
              {o.cidades.length} {o.cidades.length === 1 ? 'cidade' : 'cidades'}
            </strong>
            : {o.resposta}
            {o.resposta === propria && ' (mesma resposta)'}
          </summary>
          <p className="mt-1 pl-4 text-xs text-slate-600">
            {o.cidades.map((c) => nomes[c] ?? c).join(', ')}
          </p>
        </details>
      </li>
    ))}
  </ul>
);

/** Uma pergunta do questionário, com a resposta literal da cidade e das outras. Sem nota nem cor. */
export const RespostaDeclarada: React.FC<{
  pergunta: PerguntaDeclarada;
  cidade: string;
  ano: number;
  nomes: Record<string, string>;
}> = ({ pergunta: p, cidade, ano, nomes }) => (
  <div>
    <h4 className="text-sm font-semibold text-slate-900">{p.nome}</h4>
    <p className="mt-0.5 text-xs text-slate-600">
      Pergunta sobre {ano}: "{p.pergunta}"
    </p>
    <p className="mt-2 text-sm text-slate-700">
      {cidade}:{' '}
      {p.resposta === null ? (
        <span className="text-slate-600">sem resposta publicada. Não quer dizer "Não".</span>
      ) : (
        <strong className="font-semibold text-slate-900">{p.resposta}</strong>
      )}
    </p>
    <p className="mt-2 text-xs text-slate-600">
      {p.n === 0
        ? 'Nenhuma outra cidade do grupo tem resposta a esta pergunta.'
        : `Outras cidades do grupo com resposta: ${p.n} de ${p.N}`}
    </p>
    {p.n > 0 && <Contagem outras={p.outras} propria={p.resposta} nomes={nomes} />}
    {p.parecida && p.parecida.outras.length > 0 && (
      <div className="mt-2 border-l-2 border-slate-200 pl-3">
        <p className="text-xs text-slate-600">
          Em São Paulo, a pergunta ou as opções são outras. Fica à parte e não entra na conta:
          "{p.parecida.pergunta}"
        </p>
        <Contagem outras={p.parecida.outras} propria={null} nomes={nomes} />
      </div>
    )}
    {p.estado && (
      <p className="mt-2 text-xs text-slate-600">
        Em Santa Catarina, sem {cidade}, {p.estado.n} de {p.estado.N} cidades responderam:{' '}
        {Object.entries(p.estado.contagem)
          .sort((a, b) => b[1] - a[1])
          .map(([resposta, total]) => `${total} "${resposta}"`)
          .join(', ')}
        .
      </p>
    )}
  </div>
);
