import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useArrecadacao, type ArrecadacaoPrefeita } from '../../services/arrecadacaoApi';
import { CasosEmGestao, PASTA_ARRECADACAO } from './CasosEmGestao';
import {
  MESES,
  RodapeFontes,
  milhoes,
  moeda,
  percentual,
  periodoAte,
  posicaoTexto,
  variacaoTexto,
} from './comuns';

interface Props {
  codigoIbge: string;
  onAbrirArrecadacao: () => void;
  onAbrirCaso: (casoId: string) => void;
  onAbrirMetas: (pastaSigla: string) => void;
  onSelectPasta?: (sigla: string) => void;
}

const Fato: React.FC<{ rotulo: string; valor: string; children: React.ReactNode }> = ({
  rotulo,
  valor,
  children,
}) => (
  <div className="p-5">
    <p className="text-xs font-medium text-slate-500">{rotulo}</p>
    <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{valor}</p>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{children}</p>
  </div>
);

/** Arrecadação na Visão da Prefeita. Mostra os mesmos números do módulo e os casos a cobrar da SEFAZ. */
export const ArrecadacaoDaPrefeita: React.FC<Props> = ({
  codigoIbge,
  onAbrirArrecadacao,
  onAbrirCaso,
  onAbrirMetas,
  onSelectPasta,
}) => {
  const { dados } = useArrecadacao<ArrecadacaoPrefeita>('prefeita', { codigo_base: codigoIbge });
  // Cidade sem dados de receita ou servidor fora do ar: a Visão da Prefeita segue sem o bloco.
  if (!dados) return null;

  const { cidade, ultimo_mes: ultimo, acumulado, comparacao, por_habitante: habitante, divida } = dados;
  const abaixo = dados.diferencas.filter((d) => d.diferenca_total < 0);
  const acima = dados.diferencas.filter((d) => d.diferenca_total >= 0);
  const real = acumulado?.variacao_real;

  return (
    <section
      aria-label="Arrecadação"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Arrecadação de {cidade.nome}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Impostos e taxas, sem a COSIP, entre as {habitante.N} cidades do mesmo porte
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {onSelectPasta && (
            <button
              type="button"
              onClick={() => onSelectPasta(PASTA_ARRECADACAO)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg whitespace-nowrap"
            >
              Metas e cobranças da SEFAZ
            </button>
          )}
          <button
            type="button"
            onClick={onAbrirArrecadacao}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg whitespace-nowrap"
          >
            Ver detalhes
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        {ultimo && acumulado && real && (
          <Fato
            rotulo={`Arrecadado em ${ultimo.ano}, de ${periodoAte(ultimo.mes)}`}
            valor={milhoes(acumulado.acumulado)}
          >
            {real.valor === null
              ? 'Sem comparação com o ano anterior.'
              : `${variacaoTexto(real.valor)} sobre os mesmos meses de ${ultimo.ano - 1}, sem a inflação.`}
            {comparacao &&
              comparacao.variacao_real.valor !== null &&
              ` Até ${MESES[comparacao.ate - 1]}: ${variacaoTexto(comparacao.variacao_real.valor)}, contra ${variacaoTexto(comparacao.variacao_real.mediana)} na mediana, com ${comparacao.variacao_real.n} de ${comparacao.variacao_real.N} cidades.`}
          </Fato>
        )}
        <Fato rotulo={`Por habitante em ${dados.ano}`} valor={moeda(habitante.valor)}>
          {posicaoTexto(habitante)}. A cidade do meio arrecada {moeda(habitante.mediana)}. Maior
          valor não quer dizer melhor.
        </Fato>
        <Fato rotulo={`Parte que veio de dívida ativa em ${divida.ano}`} valor={percentual(divida.valor)}>
          Impostos atrasados que foram pagos. Mediana: {percentual(divida.mediana)}, com {divida.n}{' '}
          de {divida.N} cidades.
        </Fato>
      </div>

      <div className="px-5 py-4 border-t border-slate-200 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Onde {cidade.nome} arrecada menos que a cidade do meio
        </h3>
        {abaixo.length === 0 ? (
          <p className="text-sm text-slate-700">Em nenhum dos quatro tributos comparados.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {abaixo.map((d) => (
              <li key={d.tributo} className="py-2 text-sm text-slate-700">
                <strong className="text-slate-900">{d.nome}</strong>: {moeda(d.por_habitante)} por
                habitante, contra {moeda(d.mediana)} na mediana ({posicaoTexto(d)}). A diferença
                soma {milhoes(-d.diferenca_total)} no ano.
              </li>
            ))}
          </ul>
        )}
        {acima.length > 0 && (
          <p className="text-xs text-slate-600">
            Na mediana ou acima dela: {acima.map((d) => d.nome).join(', ')}.
          </p>
        )}
        <p className="text-xs text-slate-600 leading-relaxed">
          A diferença não é meta nem dinheiro a recuperar. Ela pode vir de imposto menor, de serviço
          cobrado fora da Prefeitura ou de cobrança a melhorar.
        </p>
        <div className="border-t border-slate-200 pt-4 empty:hidden">
          <CasosEmGestao
            codigoIbge={codigoIbge}
            papel="PREFEITA"
            onAbrirCaso={onAbrirCaso}
            onAbrirMeta={() => onAbrirMetas(PASTA_ARRECADACAO)}
          />
        </div>
        <RodapeFontes fontes={dados.fontes} />
      </div>
    </section>
  );
};
