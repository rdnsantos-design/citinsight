import React, { useState } from 'react';
import { NOME_ORIGEM, type PropostaDeIndicador } from '../../data/propostasDeIndicadores';
import { BOTAO } from '../prefeita/estilos';

/** Contorno tracejado: é proposta, ainda não vale como indicador. */
const SeloProposta: React.FC = () => (
  <span className="inline-block px-2 py-0.5 text-xs font-bold text-teal-800 bg-teal-50 border border-dashed border-teal-700 rounded">
    Proposta nossa
  </span>
);

const Campo: React.FC<{ nome: string; children: React.ReactNode }> = ({ nome, children }) => (
  <div>
    <dt className="font-semibold text-slate-900">{nome}</dt>
    <dd>{children}</dd>
  </div>
);

/** O indicador que propomos, o número público que já existe e, ao abrir, como medir. */
export const PropostaNossa: React.FC<{ proposta: PropostaDeIndicador }> = ({ proposta: p }) => {
  const [aberta, setAberta] = useState(false);
  return (
    <div className="space-y-1.5 text-sm text-slate-800">
      <p>
        <SeloProposta />{' '}
        <strong className="font-semibold text-slate-900">{p.indicador}</strong>
      </p>
      <p>
        {p.numero ? (
          <>
            Número público mais próximo: <strong className="text-slate-900">{p.numero.texto}</strong>.{' '}
            <span className="text-slate-600">Fonte: {p.numero.fonte}.</span>
          </>
        ) : (
          <span className="text-slate-600">Proposto, sem dado.</span>
        )}
      </p>
      <button
        type="button"
        onClick={() => setAberta(!aberta)}
        aria-expanded={aberta}
        aria-label={`${aberta ? 'Fechar a proposta' : 'Ver a proposta'}: ${p.indicador}`}
        className={`${BOTAO} print:hidden`}
      >
        {aberta ? 'Fechar' : 'Ver a proposta'}
      </button>
      {aberta && (
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 p-4 bg-slate-100 rounded-lg">
          <Campo nome="Como calcular">{p.calculo}</Campo>
          <Campo nome="Unidade e direção">
            {p.unidade}. Direção: {p.direcao.toLowerCase()}
          </Campo>
          <Campo nome="De onde viria o dado">
            {NOME_ORIGEM[p.origem]}: {p.fonte}
          </Campo>
          <Campo nome="Frequência">{p.frequencia}</Campo>
          <Campo nome="Quem informaria, a confirmar">{p.quemInforma}</Campo>
          <Campo nome="Dono do indicador">A definir com a Pasta</Campo>
          {p.porque && <Campo nome="Relação com o índice">{p.porque}</Campo>}
          {p.cuidado && <Campo nome="Cuidado">{p.cuidado}</Campo>}
        </dl>
      )}
    </div>
  );
};
