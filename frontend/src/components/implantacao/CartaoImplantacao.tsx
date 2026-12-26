import React from 'react';
import { ArrowRight, Flag } from 'lucide-react';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  anoImplantacao,
  useImplantacao,
} from '../../data/implantacaoStore';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';

/** Na Visão da Prefeita: convida a começar o ano ou mostra as prioridades já escolhidas. */
export const CartaoImplantacao: React.FC<{ onAbrir: () => void }> = ({ onAbrir }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  if (leitura !== 'atualizada' || !implantacao) return null;
  const { prioridades, ativadaEm, candidatas } = implantacao;
  const ano = anoImplantacao();
  const acompanhada = acompanhamento?.ciclo === ano;
  // Com o primeiro resumo entregue, ele ocupa este lugar.
  if (acompanhada && acompanhamento.resumo) return null;
  return (
    <section
      aria-label={`Prioridades de ${ano}`}
      className="bg-white border border-teal-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Flag className="w-4 h-4 text-teal-700" aria-hidden="true" />
            {prioridades.length > 0 ? `Prioridades de ${ano}` : `Escolher as prioridades de ${ano}`}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {ativadaEm
              ? acompanhada
                ? `A IA já acompanha as metas confirmadas. O primeiro resumo chega em ${formatarDia(acompanhamento.proximoResumo)}, às 8h.`
                : 'Prioridades e regras valendo.'
              : prioridades.length > 0
                ? 'Falta terminar a implantação para começar o acompanhamento.'
                : 'Três passos, uma vez por ano: o que importa, as metas e as regras de cobrança.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onAbrir}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          {ativadaEm ? 'Rever' : prioridades.length > 0 ? 'Continuar' : 'Começar'}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      {prioridades.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {prioridades.map((p) => {
            const tema = candidatas.find((c) => c.id === p.id);
            return (
              <li key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-slate-900">
                  <span className="mr-2 font-mono text-xs font-bold text-teal-800">
                    {tema?.pastaSigla}
                  </span>
                  {tema?.nome}
                </span>
                <span
                  className={`px-2 py-0.5 text-xs font-semibold rounded border ${COR_SITUACAO[p.situacao]}`}
                >
                  {ROTULO_SITUACAO[p.situacao]}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
