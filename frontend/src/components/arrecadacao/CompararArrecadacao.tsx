import React from 'react';
import { ConfiancaBadge } from '../ConfiancaBadge';
import {
  useArrecadacao,
  type ComparacaoReceita,
  type FiltrosArrecadacao,
  type Tributo,
} from '../../services/arrecadacaoApi';
import {
  Alertas,
  CARTAO,
  EXPLICACAO_IRRF,
  RodapeFonte,
  SemResposta,
  Selecao,
  TRIBUTOS,
  milhoes,
  moeda,
  posicaoTexto,
} from './comuns';

interface Props {
  filtros: FiltrosArrecadacao;
  tributo: Tributo;
  onMudarTributo: (tributo: Tributo) => void;
  /** Escolhas de ano e de valor, iguais às do Resumo. */
  selecoes: React.ReactNode;
}

export const CompararArrecadacao: React.FC<Props> = ({
  filtros,
  tributo,
  onMudarTributo,
  selecoes,
}) => {
  const { dados, carregando } = useArrecadacao<ComparacaoReceita>('comparacao', {
    ...filtros,
    tributo,
  });
  const controles = (
    <section className={`${CARTAO} grid grid-cols-1 sm:grid-cols-3 gap-4`}>
      <Selecao rotulo="Tributo" valor={tributo} opcoes={TRIBUTOS} onMudar={onMudarTributo} />
      {selecoes}
    </section>
  );
  if (!dados) {
    return (
      <div className="space-y-6">
        {controles}
        <SemResposta carregando={carregando} />
      </div>
    );
  }

  const maior = Math.max(...dados.linhas.map((l) => l.por_habitante), 0) || 1;
  const base = dados.linhas.find((l) => l.codigo_ibge === dados.cidade.codigo_ibge);

  return (
    <div className="space-y-6">
      {controles}
      <section className={`${CARTAO} transition-opacity ${carregando ? 'opacity-50' : ''}`}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {dados.nome} por habitante em {dados.ano}
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              {dados.cidade.nome}: <strong>{moeda(base?.por_habitante ?? null)}</strong>. Cidade do meio das
              outras cidades: <strong>{moeda(dados.mediana)}</strong>.
              {dados.posicao !== null && (
                <>
                  {' '}
                  Posição: <strong>{posicaoTexto(dados)}</strong>.
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
            <ConfiancaBadge confianca={dados.confianca} compact />
            {dados.n} de {dados.N} com dado
          </div>
        </div>
        <div className="mt-2 space-y-1 text-xs text-slate-500 leading-relaxed">
          <p>
            Do maior para o menor valor, sem juízo de bom ou ruim. O traço escuro marca a cidade do meio,
            sem contar {dados.cidade.nome}.
            População de {dados.ano_populacao}.
          </p>
          {dados.n < dados.grupo.minimo_para_posicao && (
            <p>
              Com menos de {dados.grupo.minimo_para_posicao} cidades com dado, não há posição: a
              ordem diria pouco.
            </p>
          )}
          {!dados.grupo.inclui_cidade_base && (
            <p>
              {dados.cidade.nome} está fora da faixa escolhida: aparece na lista, mas não entra na
              cidade do meio nem tem posição.
            </p>
          )}
          {tributo === 'IRRF' && <p>{EXPLICACAO_IRRF}</p>}
        </div>

        <ol className="mt-4 space-y-1">
          {dados.linhas.map((l) => {
            const ehBase = l.codigo_ibge === dados.cidade.codigo_ibge;
            return (
              <li
                key={l.codigo_ibge}
                className={`grid grid-cols-[2.25rem_1fr_auto] sm:grid-cols-[2.25rem_14rem_1fr_7rem_9rem] gap-x-3 items-center rounded-md px-1.5 py-1 text-sm hover:bg-slate-50 ${
                  ehBase ? 'bg-teal-50 font-semibold text-teal-900' : 'text-slate-700'
                }`}
              >
                <span className="text-xs tabular-nums text-slate-500">
                  {l.posicao === null ? '' : `${l.posicao}º`}
                </span>
                <span className="sm:truncate">
                  {l.nome} ({l.uf})
                </span>
                <span
                  aria-hidden="true"
                  className="relative order-last col-start-2 col-span-2 sm:order-none sm:col-auto h-2.5"
                >
                  <span
                    className={`block h-full rounded-r-sm ${ehBase ? 'bg-teal-700' : 'bg-slate-400'}`}
                    style={{ width: `${Math.max(0, (l.por_habitante / maior) * 100)}%` }}
                  />
                  {dados.mediana !== null && (
                    <span
                      className="absolute -top-1 -bottom-1 w-0.5 bg-slate-900"
                      style={{ left: `${Math.min(100, (dados.mediana / maior) * 100)}%` }}
                    />
                  )}
                </span>
                <span className="text-right tabular-nums text-slate-900">
                  {moeda(l.por_habitante)}
                </span>
                <span className="hidden sm:block text-right text-xs font-normal tabular-nums text-slate-500">
                  {milhoes(l.valor)}
                </span>
                {l.alertas.length > 0 && (
                  <span className="col-start-2 col-end-4 sm:col-end-6 font-normal">
                    <Alertas alertas={l.alertas} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {dados.ausentes.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100 text-sm text-slate-700">
            <p className="font-medium text-slate-900">Sem dado neste ano</p>
            {dados.ausentes.map((a) => (
              <p key={a.codigo_ibge} className="text-xs mt-1">
                {a.nome} ({a.uf}): {a.motivo}
              </p>
            ))}
          </div>
        )}
      </section>
      <RodapeFonte fonte={dados.fonte} />
    </div>
  );
};
