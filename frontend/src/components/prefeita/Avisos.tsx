import React, { useState } from 'react';
import { useImplantacao } from '../../data/implantacaoStore';
import type { CandidataPrioridade } from '../../services/metasApi';
import { comUnidade } from '../metas/CamposMeta';
import { CARTAO, LINK, SIGLA, TITULO } from './estilos';

const Aviso: React.FC<{ tema: CandidataPrioridade }> = ({ tema: { nome, pastaSigla, indicador, avisos } }) => {
  const queda = avisos?.queda;
  const meta = indicador && avisos?.metaNaoCumprida;
  return (
    <li className="py-3.5">
      <p className="text-base font-semibold text-slate-900 leading-snug">
        {nome} <span className={SIGLA}>{pastaSigla}</span>
      </p>
      <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">
        <strong className="font-semibold text-amber-800">
          {queda && meta ? 'Piorou e não cumpriu a meta.' : queda ? 'Piorou.' : 'Não cumpriu a meta.'}
        </strong>{' '}
        {queda
          ? `De ${comUnidade(queda.de, queda.unidade)} (${queda.anoAntes}) para ${comUnidade(queda.para, queda.unidade)} (${queda.ano}).`
          : indicador && `${comUnidade(indicador.valor, indicador.unidade)} em ${indicador.ano}.`}
        {meta && ` A meta era ${comUnidade(meta.valor, indicador.unidade)}.`}
      </p>
    </li>
  );
};

/** O que piorou ou ficou abaixo da meta pública. Não muda a nota nem a escolha das prioridades. */
export const Avisos: React.FC = () => {
  const { implantacao } = useImplantacao();
  const [explicar, setExplicar] = useState(false);
  const temas = (implantacao?.candidatas ?? []).filter(
    ({ avisos, indicador }) => avisos?.queda || (indicador && avisos?.metaNaoCumprida)
  );
  if (temas.length === 0) return null;
  // Os dois avisos juntos vêm antes.
  const peso = ({ avisos }: CandidataPrioridade) =>
    Number(Boolean(avisos?.queda)) + 2 * Number(Boolean(avisos?.metaNaoCumprida));
  return (
    <section className={`${CARTAO} space-y-3`}>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className={TITULO}>Avisos</h2>
          <button
            type="button"
            aria-expanded={explicar}
            onClick={() => setExplicar((v) => !v)}
            className={LINK}
          >
            Por que aparecem
          </button>
        </div>
        <p className="mt-0.5 text-sm text-slate-600">O que piorou ou ficou abaixo da meta</p>
      </div>
      {explicar && (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700 leading-relaxed">
          “Piorou” aparece quando o número piorou e a cidade perdeu 3 ou mais lugares. “Não cumpriu a
          meta” compara com a meta pública do assunto. Os avisos não mudam a ordem das prioridades.
        </p>
      )}
      <ul className="divide-y divide-slate-200 border-t border-slate-200">
        {[...temas]
          .sort((a, b) => peso(b) - peso(a))
          .map((tema) => (
            <Aviso key={tema.id} tema={tema} />
          ))}
      </ul>
    </section>
  );
};
