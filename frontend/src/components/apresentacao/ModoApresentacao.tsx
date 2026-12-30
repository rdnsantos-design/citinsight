import React from 'react';
import { Lock } from 'lucide-react';
import { mudarModoApresentacao, useModoApresentacao } from '../../utils/modoApresentacao';
import { useBloqueioDeGravacao } from './useBloqueioDeGravacao';

/** Liga e desliga o modo apresentação. `barra` fica no alto; `folha`, em "Mais", no celular. */
export const BotaoApresentacao: React.FC<{ variant: 'barra' | 'folha' }> = ({ variant }) => {
  const ativo = useModoApresentacao();
  const naBarra = variant === 'barra';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ativo}
      aria-label="Modo apresentação"
      title="Mostra o sistema sem deixar salvar, aprovar nem enviar"
      onClick={() => mudarModoApresentacao(!ativo)}
      className={`flex min-h-11 items-center gap-3 text-sm font-semibold focus-visible:outline-2 ${
        naBarra
          ? 'rounded-full border border-white/30 pl-4 pr-2 text-white hover:bg-white/10 focus-visible:outline-white'
          : 'w-full justify-between rounded text-slate-900 focus-visible:outline-teal-700'
      }`}
    >
      <span className={naBarra ? 'max-xl:sr-only' : undefined}>Modo apresentação</span>
      {naBarra && <Lock className="h-4 w-4 xl:hidden" aria-hidden="true" />}
      <span
        aria-hidden="true"
        className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          ativo ? 'bg-amber-400' : naBarra ? 'bg-white/30' : 'bg-slate-300'
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${ativo ? 'translate-x-4' : ''}`}
        />
      </span>
    </button>
  );
};

/** Faixa do alto e bloqueio das ações. Entra uma vez só, no layout. */
export const FaixaApresentacao: React.FC = () => {
  const ativo = useModoApresentacao();
  useBloqueioDeGravacao(ativo);
  if (!ativo) return null;
  return (
    <section
      aria-label="Modo apresentação"
      className="print:hidden flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950"
    >
      <p role="status" className="flex items-center gap-2">
        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          <strong>Modo apresentação ligado.</strong> Salvar, aprovar e enviar estão bloqueados.
        </span>
      </p>
      <button
        type="button"
        onClick={() => mudarModoApresentacao(false)}
        className="min-h-9 font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-amber-700 rounded"
      >
        Sair do modo apresentação
      </button>
    </section>
  );
};
