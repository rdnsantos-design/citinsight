import React from 'react';
import type { Implantacao, RespostaMetodo } from '../../services/metasApi';
import { IMPACTO } from '../../utils/impactoNoCidadao';
import { PRINCIPAL, SECUNDARIO } from './comum';

/** De onde vêm os três critérios e a nota, para a prefeita concordar ou pedir para discutir. */
export const ComoCalculamos: React.FC<{
  pesos: Implantacao['pesosNota'];
  resposta: RespostaMetodo | null;
  onResponder: (resposta: RespostaMetodo) => void;
}> = ({ pesos, resposta, onResponder }) => (
  <details className="open:rounded-2xl open:border open:border-slate-200 open:bg-white open:p-5">
    <summary className="w-fit cursor-pointer rounded text-sm font-semibold text-petroleo focus-visible:outline-2 focus-visible:outline-petroleo">
      De onde vêm os três critérios e a nota
    </summary>
    <div className="mt-4 space-y-4 text-sm text-slate-700 leading-relaxed">
      <div>
        <h3 className="text-base font-bold text-slate-900">Atraso</h3>
        <p className="mt-1">
          A parte das outras cidades de 500 mil a 1 milhão de habitantes que está melhor do que Joinville. Com
          mais de uma medida do mesmo assunto, vale a média, e por isso o nível pode diferir da posição mostrada.
        </p>
      </div>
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
      <div>
        <h3 className="text-base font-bold text-slate-900">Autonomia da Prefeitura</h3>
        <p className="mt-1">Quanto Joinville resolve sem depender do Estado, da União ou de empresas:</p>
        <ul className="mt-2 space-y-1">
          <li>
            <strong className="text-slate-900">Alta:</strong> a Prefeitura decide, executa e paga a maior parte.
          </li>
          <li>
            <strong className="text-slate-900">Média:</strong> ela faz uma parte e divide o resultado com outros.
          </li>
          <li>
            <strong className="text-slate-900">Baixa:</strong> o resultado depende principalmente de outros.
          </li>
        </ul>
        <p className="mt-2">
          É leitura do CitInsight, com base na Constituição e nas leis de cada área, a confirmar com as Pastas.
          A lei usada aparece em “Ver mais”, em cada assunto.
        </p>
      </div>
      {pesos && (
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Nota de prioridade, de 0 a 100</h3>
            <p className="mt-1">
              Junta os três: {pesos.distancia}% atraso, {pesos.importancia}% impacto para o cidadão e{' '}
              {pesos.autonomia}% autonomia da Prefeitura. A tela abre nessa ordem, e você pode trocar. O peso do
              assunto nos índices (CLP, IPS e Connected Smart Cities) não entra na nota: serve para ordenar e
              filtrar.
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
