import React, { useState } from 'react';
import { Inbox } from 'lucide-react';
import { PainelAcompanhamento } from '../components/acompanhamento/PainelAcompanhamento';
import { AcessoMetas, useEstadoMetas } from '../components/metas/AcessoMetas';
import { ACOMPANHAMENTO_SIMULADO, IMPLANTACAO_SIMULADA } from '../data/acompanhamentoSimulado';
import { useAcompanhamento } from '../data/acompanhamentoStore';
import { sincronizarImplantacao, useImplantacao } from '../data/implantacaoStore';

const ABAS = [
  { id: false, nome: 'Situação atual' },
  { id: true, nome: 'Ver exemplo simulado' },
];

/** Acompanhamento do ano: o que a prefeita precisa decidir e em que pé está cada meta. */
export const AcompanhamentoView: React.FC<{
  onAbrirImplantacao: () => void;
  onSelectPasta: (sigla: string) => void;
}> = ({ onAbrirImplantacao, onSelectPasta }) => {
  const acompanhamento = useAcompanhamento();
  const { implantacao, leitura } = useImplantacao();
  const { podeEditar } = useEstadoMetas();
  const [simulacao, setSimulacao] = useState(false);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-marinho">Acompanhamento das metas</h1>
          <p className="mt-1 text-base text-slate-600">Só chega a você o que precisa de decisão.</p>
        </div>
        <div
          role="group"
          aria-label="O que mostrar"
          className="flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 text-sm font-bold"
        >
          {ABAS.map(({ id, nome }) => (
            <button
              key={nome}
              type="button"
              aria-pressed={simulacao === id}
              onClick={() => setSimulacao(id)}
              className={`min-h-11 rounded-lg px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo ${
                simulacao === id ? 'bg-marinho text-white' : 'text-marinho hover:bg-slate-50'
              }`}
            >
              {nome}
            </button>
          ))}
        </div>
      </div>

      {simulacao ? (
        <div
          role="note"
          className="rounded-xl border-2 border-dashed border-violet-500 bg-violet-50 p-3 text-center text-violet-900"
        >
          <p className="font-extrabold">SIMULAÇÃO de março de 2027</p>
          <p className="text-sm">
            Alvos, medições e respostas inventados para mostrar o funcionamento. Só o ponto de partida é dado
            público. Os botões não gravam nada.
          </p>
        </div>
      ) : (
        !podeEditar && <AcessoMetas />
      )}

      <div className="flex gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-marinho">
        <Inbox className="h-5 w-5 shrink-0 text-petroleo" aria-hidden="true" />
        <p>
          <strong>Os pedidos de medição ficam dentro do sistema.</strong> Cada Pasta vê o pedido ao entrar no
          CitInsight. Nenhum <span className="whitespace-nowrap">e-mail</span> ou aviso externo é enviado.
        </p>
      </div>

      {simulacao ? (
        <PainelAcompanhamento
          key="simulado"
          simulacao
          acompanhamento={ACOMPANHAMENTO_SIMULADO}
          implantacao={IMPLANTACAO_SIMULADA}
          onAbrirMetas={onAbrirImplantacao}
        />
      ) : implantacao ? (
        <PainelAcompanhamento
          key="atual"
          acompanhamento={acompanhamento}
          implantacao={implantacao}
          onAbrirMetas={onAbrirImplantacao}
          onSelectPasta={onSelectPasta}
        />
      ) : (
        <p role="status" className="text-sm text-slate-700">
          {leitura === 'indisponivel' ? 'Não foi possível ler as metas. ' : 'Lendo as metas…'}
          {leitura === 'indisponivel' && (
            <button
              type="button"
              onClick={() => void sincronizarImplantacao()}
              className="font-semibold text-teal-800 hover:underline"
            >
              Tentar de novo
            </button>
          )}
        </p>
      )}
    </div>
  );
};
