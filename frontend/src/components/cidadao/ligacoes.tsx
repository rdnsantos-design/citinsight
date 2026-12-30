import React from 'react';
import type { AssuntoDoIndice, SituacaoOperacional } from '../../data/caminhoDoIndice';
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
