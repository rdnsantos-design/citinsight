import React from 'react';
import {
  useArrecadacao,
  type ArrecadacaoPrefeita,
  type Investigacoes,
} from '../../services/arrecadacaoApi';
import { CARTAO, LINK, TITULO } from '../prefeita/estilos';
import { CasosEmGestao, PASTA_ARRECADACAO, casosDaGestao, useMetaDoCaso } from './CasosEmGestao';
import { MESES, milhoes, moeda, periodoAte } from './comuns';

interface Props {
  codigoIbge: string;
  onAbrirArrecadacao: () => void;
  onAbrirCaso: (casoId: string) => void;
  onAbrirMetas: (pastaSigla: string) => void;
}

const Fato: React.FC<{ destaque: string; children: React.ReactNode }> = ({ destaque, children }) => (
  <div>
    <p className="text-xl font-bold text-slate-900 tabular-nums">{destaque}</p>
    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{children}</p>
  </div>
);

const pct = (valor: number) =>
  `${Math.abs(valor).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/** Arrecadação na Visão da Prefeita: três fatos e, ao abrir, os casos a cobrar da SEFAZ. */
export const ArrecadacaoDaPrefeita: React.FC<Props> = ({
  codigoIbge,
  onAbrirArrecadacao,
  onAbrirCaso,
  onAbrirMetas,
}) => {
  const filtros = { codigo_base: codigoIbge };
  const { dados } = useArrecadacao<ArrecadacaoPrefeita>('prefeita', filtros);
  const { dados: investigacoes } = useArrecadacao<Investigacoes>('investigacoes', filtros);
  const metaDoCaso = useMetaDoCaso();
  // Cidade sem dados de receita ou servidor fora do ar: a Visão da Prefeita segue sem o bloco.
  if (!dados) return null;

  const { ultimo_mes: ultimo, acumulado, comparacao } = dados;
  // O tributo em que a cidade fica mais longe da cidade do meio, em proporção.
  const [menor] = dados.diferencas
    .filter((d) => d.diferenca_total < 0 && d.mediana > 0)
    .sort((a, b) => a.por_habitante / a.mediana - b.por_habitante / b.mediana);
  const casos = casosDaGestao(investigacoes, metaDoCaso);
  const variacao = comparacao?.variacao_real;

  return (
    <section aria-label="Arrecadação" className={`${CARTAO} space-y-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className={TITULO}>Arrecadação</h2>
        <button type="button" onClick={onAbrirArrecadacao} className={LINK}>
          Abrir Arrecadação
        </button>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {ultimo && acumulado && (
          <Fato destaque={milhoes(acumulado.acumulado)}>
            em impostos e taxas, de {periodoAte(ultimo.mes)} de {ultimo.ano}.
            {comparacao &&
              variacao &&
              variacao.valor !== null &&
              variacao.mediana !== null &&
              ` Até ${MESES[comparacao.ate - 1]}, ${
                variacao.valor >= 0
                  ? `cresceu ${pct(variacao.valor)} acima da inflação`
                  : `ficou ${pct(variacao.valor)} abaixo da inflação`
              }. Na cidade do meio, ${variacao.mediana >= 0 ? '' : 'queda de '}${pct(variacao.mediana)} (${variacao.n} de ${variacao.N} cidades com dado).`}
          </Fato>
        )}
        {menor ? (
          <Fato destaque={`${moeda(menor.por_habitante)} em ${menor.nome === 'Taxas' ? 'taxas' : menor.nome}`}>
            por habitante em {dados.ano}. Na cidade do meio, {moeda(menor.mediana)} ({menor.n} de{' '}
            {menor.N} cidades com dado). A diferença não é dinheiro a recuperar.
          </Fato>
        ) : (
          <Fato destaque={moeda(dados.por_habitante.valor)}>
            por habitante em {dados.ano}. Na cidade do meio, {moeda(dados.por_habitante.mediana)} (
            {dados.por_habitante.n} de {dados.por_habitante.N} cidades com dado).
          </Fato>
        )}
        {casos.length > 0 && (
          <Fato destaque={casos.length === 1 ? '1 caso em estudo' : `${casos.length} casos em estudo`}>
            São perguntas a responder, e não falhas provadas, até a equipe confirmar a causa.
          </Fato>
        )}
      </div>
      {casos.length > 0 && (
        <details className="border-t border-slate-200 pt-4">
          <summary className="text-sm font-semibold text-teal-700 cursor-pointer">
            Ver os casos e cobrar a SEFAZ
          </summary>
          <div className="pt-3">
            <CasosEmGestao
              codigoIbge={codigoIbge}
              papel="PREFEITA"
              onAbrirCaso={onAbrirCaso}
              onAbrirMeta={() => onAbrirMetas(PASTA_ARRECADACAO)}
            />
          </div>
        </details>
      )}
    </section>
  );
};
