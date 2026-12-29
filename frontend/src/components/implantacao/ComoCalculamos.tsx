import React from 'react';
import type { Implantacao, RespostaMetodo } from '../../services/metasApi';
import { IMPACTO } from '../../utils/impactoNoCidadao';
import { CARTAO, PRINCIPAL, SECUNDARIO } from './comum';

/** De onde vêm o impacto e a nota, para a prefeita concordar ou pedir para discutir. */
export const ComoCalculamos: React.FC<{
  pesos: Implantacao['pesosNota'];
  resposta: RespostaMetodo | null;
  onResponder: (resposta: RespostaMetodo) => void;
}> = ({ pesos, resposta, onResponder }) => (
  <details className={CARTAO}>
    <summary className="px-5 py-4 text-sm font-semibold text-teal-800 cursor-pointer">
      De onde vêm o impacto para o cidadão e a nota
    </summary>
    <div className="px-5 pb-5 space-y-4 text-sm text-slate-700 leading-relaxed">
      <div>
        <h3 className="text-base font-bold text-slate-900">Impacto para o cidadão</h3>
        <p className="mt-1">
          Usamos a teoria dos três fatores, que vem do modelo de Kano e é usada em pesquisas de satisfação.
          Ela separa o que faz falta do que só agrada:
        </p>
        <ul className="mt-2 space-y-1">
          {Object.values(IMPACTO).map(({ rotulo, fator, explicacao }) => (
            <li key={fator}>
              <strong className="text-slate-900">
                {rotulo}, fator {fator}:
              </strong>{' '}
              {explicacao}.
            </li>
          ))}
        </ul>
        <p className="mt-2">
          O fator “interno” é um acréscimo do CitInsight. A classe de cada assunto é uma hipótese técnica,
          ainda sem pesquisa com os moradores de Joinville. A análise de importância e desempenho (IPA) entra
          quando houver essa pesquisa.
        </p>
      </div>
      {pesos && (
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Nota de prioridade, de 0 a 100</h3>
            <p className="mt-1">
              Junta três partes: {pesos.distancia}% distância das outras cidades, {pesos.importancia}% impacto
              para o cidadão e {pesos.peso}% peso do assunto nos índices (CLP, IPS e Connected Smart Cities). A
              nota não decide a ordem desta tela: ela é uma das formas de ordenar a lista.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              aria-pressed={resposta === 'CONCORDA'}
              onClick={() => onResponder('CONCORDA')}
              className={resposta === 'CONCORDA' ? PRINCIPAL : SECUNDARIO}
            >
              Concordo com o critério
            </button>
            <button
              type="button"
              aria-pressed={resposta === 'DISCUTIR'}
              onClick={() => onResponder('DISCUTIR')}
              className={resposta === 'DISCUTIR' ? PRINCIPAL : SECUNDARIO}
            >
              Quero discutir o critério
            </button>
          </div>
        </div>
      )}
    </div>
  </details>
);
