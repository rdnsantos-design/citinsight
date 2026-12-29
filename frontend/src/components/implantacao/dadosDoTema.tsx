import React from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { comUnidade } from '../metas/CamposMeta';

/** Número de partida do tema: o da biblioteca da Pasta ou, sem ele, o do ranking. */
export function numeroDoTema({ indicador, nota, avisos }: CandidataPrioridade): { valor: string; ano: string } | null {
  if (indicador) return { valor: comUnidade(indicador.valor, indicador.unidade), ano: indicador.ano };
  // A queda traz a medição mais nova; a nota pode ter sido feita com a edição anterior do índice.
  const queda = avisos?.queda;
  if (queda) return { valor: comUnidade(queda.para, queda.unidade), ano: queda.ano };
  if (nota?.medido == null) return null;
  return { valor: comUnidade(nota.medido, nota.unidade), ano: nota.ano ?? 'ano não informado' };
}

export const formatarNota = (valor: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const temAviso = ({ avisos }: CandidataPrioridade) =>
  Boolean(avisos?.queda || avisos?.metaNaoCumprida);

export const DetalheAvisos: React.FC<{ tema: CandidataPrioridade }> = ({ tema: { avisos, indicador } }) => {
  const queda = avisos?.queda;
  const meta = avisos?.metaNaoCumprida;
  return (
    <>
      {queda && (
        <span className="block text-amber-900">
          <strong className="font-semibold">Piorou:</strong> de {comUnidade(queda.de, queda.unidade)} (
          {queda.anoAntes}) para {comUnidade(queda.para, queda.unidade)} ({queda.ano}), e foi do{' '}
          {queda.lugarAntes}º para o {queda.lugar}º lugar entre as {queda.totalCidades} cidades com dado nos
          dois anos.
        </span>
      )}
      {meta && indicador && (
        <span className="block text-amber-900">
          <strong className="font-semibold">Meta não cumprida:</strong> {meta.texto}:{' '}
          {comUnidade(meta.valor, indicador.unidade)}. Joinville tem{' '}
          {comUnidade(indicador.valor, indicador.unidade)}.
        </span>
      )}
    </>
  );
};
