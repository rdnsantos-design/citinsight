import React from 'react';
import type { AssuntoDoIndice, SituacaoOperacional } from '../../data/caminhoDoIndice';
import type { ComparacaoDoServico, Oferta } from '../../data/comparacaoServicos';
import { formatarValorComparativo, type LinhaComparativo } from '../../data/comparativoIndicadores';
import { NOME_PRAZO, PERGUNTAS_LIGADAS, type Ficha } from '../../data/cartaServicos';
import { SinalSituacao } from '../caminho/SinalSituacao';

export const ListaDePerguntas: React.FC<{
  perguntas: { codigo?: string; texto: string; situacao: SituacaoOperacional | null }[];
}> = ({ perguntas }) => (
  <ul className="space-y-2.5">
    {perguntas.map(({ codigo, texto, situacao }) => (
      <li key={codigo ?? texto}>
        {situacao ? (
          <SinalSituacao situacao={situacao} />
        ) : (
          <span className="block pl-8 font-semibold text-slate-600">Situação a confirmar</span>
        )}
        <p className="pl-8">
          {texto}
          {codigo && <span className="whitespace-nowrap text-xs text-slate-600"> ({codigo})</span>}
        </p>
      </li>
    ))}
  </ul>
);

export const Prazo: React.FC<{ ficha: Ficha }> = ({ ficha }) =>
  ficha.situacaoPrazo === 'NAO_INFORMA' ? (
    <span className="font-semibold text-orange-800">{NOME_PRAZO.NAO_INFORMA}</span>
  ) : (
    <>{ficha.prazo}</>
  );

export const Perguntas: React.FC<{ codigos: string[] }> = ({ codigos }) => (
  <ListaDePerguntas perguntas={codigos.map((codigo) => ({ codigo, ...PERGUNTAS_LIGADAS[codigo] }))} />
);

const quantas = ({ sim, responderam, frase }: Oferta) => `${sim} de ${responderam} cidades ${frase}`;
const resposta = ({ joinville }: Oferta) =>
  joinville === null ? 'Joinville não respondeu.' : `Joinville respondeu que ${joinville ? 'sim' : 'não'}.`;

const comUnidade = (valor: number, unidade: string) =>
  `${formatarValorComparativo(valor, unidade)}${unidade === '%' || unidade === 'razão' ? '' : ` ${unidade}`}`;

const Medida: React.FC<{ linha: LinhaComparativo }> = ({ linha }) => {
  const { indicador: i, valorFoco, posicaoFoco, mediana, comDado, ranking } = linha;
  return (
    <li className="space-y-1">
      <h3 className="text-base font-bold text-slate-900">{i.nome}</h3>
      {valorFoco === null ? (
        <p>Joinville está sem dado nesta fonte.</p>
      ) : (
        <p className="text-base text-slate-900">
          Joinville: <strong>{comUnidade(valorFoco, i.unidade)}</strong>.
          {posicaoFoco !== null && !i.semJuizo && ` ${posicaoFoco}º de ${comDado} cidades.`}
          {mediana !== null && ` A cidade do meio do grupo tem ${formatarValorComparativo(mediana, i.unidade)}.`}
        </p>
      )}
      <p>{i.descricao}</p>
      {i.aviso && <p>{i.aviso}</p>}
      <p className="text-xs text-slate-600">
        {i.fonte}, {i.ano}
      </p>
      <details>
        <summary className="min-h-11 cursor-pointer content-center text-teal-800 underline lg:min-h-8">
          Ver o valor de cada cidade
          <span className="sr-only">: {i.nome}</span>
        </summary>
        <ol className="mt-1 grid max-w-3xl gap-x-8 tabular-nums sm:grid-cols-2">
          {ranking.map(({ cidade, valor, posicao }) => (
            <li
              key={cidade.ibge}
              className={`flex justify-between gap-3 border-b border-slate-100 py-1 ${
                cidade.ibge === '4209102' ? 'font-bold text-slate-900' : ''
              }`}
            >
              <span>
                {!i.semJuizo && !i.naoComparavel && `${posicao}º `}
                {cidade.nome}, {cidade.uf}
              </span>
              <span>{formatarValorComparativo(valor, i.unidade)}</span>
            </li>
          ))}
        </ol>
      </details>
    </li>
  );
};

/** Página do serviço: valor de Joinville, posição quando há melhor e pior, fonte, ano e cuidado. */
export const OutrasCidades: React.FC<Pick<ComparacaoDoServico, 'linhas' | 'ofertas'>> = ({
  linhas,
  ofertas,
}) => (
  <ul className="max-w-3xl space-y-5">
    {linhas.map((linha) => (
      <Medida key={linha.indicador.nome} linha={linha} />
    ))}
    {ofertas.map((oferta) => (
      <li key={oferta.id} className="space-y-1">
        <h3 className="text-base font-bold text-slate-900">{quantas(oferta)}</h3>
        <p className="text-base text-slate-900">{resposta(oferta)}</p>
        <p className="text-xs text-slate-600">
          {oferta.fonte}, {oferta.ano}. {oferta.aviso}
        </p>
      </li>
    ))}
  </ul>
);

/** O mesmo, em poucas linhas, para as listas. */
export const OutrasEmResumo: React.FC<Pick<ComparacaoDoServico, 'linhas' | 'ofertas'>> = ({
  linhas,
  ofertas,
}) => (
  <ul className="space-y-2">
    {linhas.map(({ indicador: i, posicaoFoco, comDado }) => (
      <li key={i.nome}>
        <strong className="block text-slate-900">
          {posicaoFoco !== null && !i.semJuizo ? `${posicaoFoco}º de ${comDado} cidades` : 'Valores, sem posição'}
        </strong>
        {i.nome}
        <span className="block text-xs text-slate-600">
          {i.fonte}, {i.ano}
        </span>
      </li>
    ))}
    {ofertas.map((oferta) => (
      <li key={oferta.id}>
        {quantas(oferta)}. {resposta(oferta)}
        <span className="block text-xs text-slate-600">
          {oferta.fonte}, {oferta.ano}
        </span>
      </li>
    ))}
  </ul>
);

export const Comparacoes: React.FC<{ assuntos: AssuntoDoIndice[] }> = ({ assuntos }) => (
  <ul className="space-y-2">
    {assuntos.map(({ id, assunto, medida, indices }) => (
      <li key={id}>
        {medida.posicao !== null && (
          <strong className="block text-slate-900">
            {medida.posicao}º de {medida.total} cidades
          </strong>
        )}
        {assunto}
        <span className="block text-xs text-slate-600">
          {indices.join(', ')}, {medida.ano}
        </span>
      </li>
    ))}
  </ul>
);
