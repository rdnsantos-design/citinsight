import React, { useContext } from 'react';
import { DADOS_DESATUALIZADOS } from '../../data/dadosDesatualizados';
import type { IndiceHomeCatalogoItem, IndiceHomeId } from '../../data/indicesCatalogoHome';
import { getIndiceLabel } from '../../utils/indiceLabels';
import { AbrirDesatualizadosContext } from '../dados/DadoDesatualizado';
import { CARTAO, LINK, TITULO } from './estilos';

const NOME_CURTO: Partial<Record<IndiceHomeId, string>> = {
  'clp-2026': 'Competitividade',
  'idgm-2024': 'Serviços básicos',
  'csc-2026': 'Cidade inteligente',
  'ips-2026': 'Qualidade de vida',
  'iegm-2024': 'Gestão municipal',
  igma: 'Gestão pública',
};

const Cartao: React.FC<{ indice: IndiceHomeCatalogoItem }> = ({ indice }) => {
  const { posicaoGeral: geral, posicaoFaixa: faixa, valorTexto } = indice;
  const rotulo = getIndiceLabel(indice.id, indice.nome);
  return (
    <>
      <span className="block text-sm font-semibold text-slate-900 leading-snug group-hover:text-teal-800">
        {NOME_CURTO[indice.id] ?? rotulo.tituloLeigo}
      </span>
      <span className="block text-xs text-slate-600">{rotulo.siglaSubtitulo}</span>
      {geral ? (
        <span className="block mt-2 text-xs text-slate-600">
          <span className="block text-3xl font-bold text-slate-900 leading-tight">{geral.posicao}º</span>
          {geral.grupo
            ? `de ${geral.grupo}`.replace(/^de as /, 'das ')
            : `de ${geral.total.toLocaleString('pt-BR')} cidades`}
        </span>
      ) : (
        <span className="block mt-2 text-sm text-slate-600">Sem posição geral</span>
      )}
      <span className="block mt-2 text-xs text-slate-600">
        {faixa ? (
          <>
            <span className="block text-sm font-semibold text-slate-900">
              {faixa.posicao}º de {faixa.total}
            </span>
            do mesmo porte
          </>
        ) : (
          'Sem posição no mesmo porte'
        )}
      </span>
      {valorTexto && <span className="block mt-2 text-xs text-slate-600">{valorTexto}</span>}
    </>
  );
};

/** Os índices em cartões pequenos: posição geral, posição no mesmo porte e, por último, a nota. */
export const ResumoIndices: React.FC<{
  cidade: string;
  indices: IndiceHomeCatalogoItem[];
  onSelectIndice?: (id: IndiceHomeId) => void;
}> = ({ cidade, indices, onSelectIndice }) => {
  const abrirDesatualizados = useContext(AbrirDesatualizadosContext);
  const lugar = (i: IndiceHomeCatalogoItem) => i.posicaoGeral?.posicao ?? Infinity;
  const ativos = indices
    .filter((i) => i.statusIntegracao !== 'pendente' && i.statusIntegracao !== 'em_integracao')
    .sort((a, b) => (lugar(a) === lugar(b) ? 0 : lugar(a) - lugar(b)));
  return (
    <section className={`${CARTAO} space-y-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className={TITULO}>{cidade} nos índices</h2>
        <button type="button" onClick={() => abrirDesatualizados()} className={LINK}>
          {DADOS_DESATUALIZADOS.length} números desatualizados
        </button>
      </div>
      <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {ativos.map((indice) => (
          <li key={indice.id}>
            <button
              type="button"
              onClick={() => onSelectIndice?.(indice.id)}
              className="group w-full h-full flex flex-col justify-start text-left border border-slate-200 hover:border-teal-600 rounded-lg p-3.5 tabular-nums focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Cartao indice={indice} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
