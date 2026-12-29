import React from 'react';
import type { CondicoesIguais } from '../../services/arrecadacaoApi';
import { moeda, posicaoTexto } from './comuns';

type Leitura = NonNullable<CondicoesIguais['leituras']>[number];

const SITUACAO: Record<Leitura['situacao'], string> = {
  pronto: 'Dado oficial',
  aproximado: 'Aproximação',
  falta: 'Falta dado',
};

/** As leituras do ISS lado a lado. A que não tem dado mostra o motivo, e nunca um valor. */
export const LeiturasDoIss: React.FC<{ dados: CondicoesIguais }> = ({ dados }) => {
  if (!dados.leituras) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-900">O ISS visto de sete maneiras</h3>
      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
        Cada linha responde a uma pergunta diferente e não substitui a outra. Para
        comparar a cobrança entre cidades, seria preciso ter as duas últimas, e elas dependem de dados
        que nenhuma cidade publica.
      </p>
      <ul className="mt-2 divide-y divide-slate-100 text-sm text-slate-700">
        {dados.leituras.map((l) => (
          <li key={l.id} className="py-2.5 sm:grid sm:grid-cols-[1fr_16rem] sm:gap-4">
            <div>
              <span className="font-medium text-slate-900">
                {l.nome}
                {l.ano !== null && <span className="font-normal text-slate-500"> ({l.ano})</span>}
              </span>
              <span className="block text-xs text-slate-600 leading-relaxed">{l.nota}</span>
            </div>
            <div className="mt-1 sm:mt-0 sm:text-right tabular-nums">
              <span className={l.valor === null ? 'text-slate-600' : 'font-semibold text-slate-900'}>
                {l.valor === null ? SITUACAO[l.situacao] : moeda(l.valor)}
              </span>
              {l.valor !== null && (
                <span className="block text-xs text-slate-600">
                  {SITUACAO[l.situacao]}. Cidade do meio entre as outras: {moeda(l.mediana)}.{' '}
                  {posicaoTexto({ posicao: l.posicao, n: l.n, ordem: l.ordem ?? undefined })}, com dado em{' '}
                  {l.n} de {l.N}.
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {dados.piloto && (
        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
          O teste com {dados.piloto.servicos} serviços em {dados.piloto.cidades} cidades tem{' '}
          {dados.piloto.prontas} de {dados.piloto.combinacoes} combinações com todos os dados.
        </p>
      )}
    </div>
  );
};
