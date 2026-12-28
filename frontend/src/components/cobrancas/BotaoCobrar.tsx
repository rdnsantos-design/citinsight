import React, { useState } from 'react';
import { MessageSquareWarning } from 'lucide-react';
import { descreverSituacao, useCobrancas } from '../../data/cobrancasStore';
import { FormularioCobranca, type ContextoCobranca } from './FormularioCobranca';

/** Cobra a Pasta por um item do painel. Se já há cobrança aberta para ele, mostra a situação. */
export const BotaoCobrar: React.FC<{ contexto: ContextoCobranca }> = ({ contexto }) => {
  const { cobrancas, leitura } = useCobrancas();
  const [aberto, setAberto] = useState(false);
  if (leitura !== 'atualizada') return null;
  const emAberto = cobrancas.find(
    (c) =>
      c.situacao !== 'ENCERRADA' &&
      c.pastaSigla === contexto.pastaSigla &&
      // A cobrança pode ter sido aberta antes de a meta existir: aí o que as liga é o assunto.
      ((contexto.metaId !== null && c.metaId === contexto.metaId) || c.assunto === contexto.assunto)
  );
  if (emAberto) {
    return (
      <a
        href={`#cobranca-${emAberto.id}`}
        className="mt-1 inline-block text-xs font-semibold text-teal-800 hover:underline"
      >
        Cobrança: {descreverSituacao(emAberto)}
      </a>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-800 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg"
      >
        <MessageSquareWarning className="w-3.5 h-3.5" aria-hidden="true" />
        Cobrar
      </button>
      {aberto && <FormularioCobranca contexto={contexto} onFechar={() => setAberto(false)} />}
    </>
  );
};
