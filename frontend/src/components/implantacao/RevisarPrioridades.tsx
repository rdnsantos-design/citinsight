import React, { useEffect, useRef } from 'react';
import { Lock } from 'lucide-react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { useModoApresentacao } from '../../utils/modoApresentacao';
import { SALVAR } from './comum';

export const LinhaEscolhida: React.FC<{ tema: CandidataPrioridade; ordem: number; children?: React.ReactNode }> = ({
  tema,
  ordem,
  children,
}) => (
  <li className="flex items-start gap-3 rounded-lg bg-amber-50 p-2">
    <b className="text-amber-700">{ordem}</b>
    <span className="min-w-0 flex-1">
      {tema.nome} <span className="text-slate-600">· {tema.pastaSigla}</span>
    </span>
    {children}
  </li>
);

/** A última conferência: só aqui as prioridades são gravadas. */
export const RevisarPrioridades: React.FC<{
  temas: CandidataPrioridade[];
  ocupado: boolean;
  /** O que muda para a Pasta com o que foi tirado. */
  aviso: React.ReactNode;
  onVoltar: () => void;
  onConfirmar: () => void;
}> = ({ temas, ocupado, aviso, onVoltar, onConfirmar }) => {
  const caixa = useRef<HTMLDivElement>(null);
  const voltar = useRef<HTMLButtonElement>(null);
  const apresentando = useModoApresentacao();

  useEffect(() => {
    const antes = document.activeElement;
    voltar.current?.focus();
    return () => {
      if (antes instanceof HTMLElement) antes.focus();
    };
  }, []);

  const aoTeclar = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !ocupado) onVoltar();
    if (e.key !== 'Tab') return;
    const botoes = [...(caixa.current?.querySelectorAll('button') ?? [])].filter((b) => !b.disabled);
    const saida = e.shiftKey ? botoes[0] : botoes.at(-1);
    if (document.activeElement !== saida) return;
    e.preventDefault();
    (e.shiftKey ? botoes.at(-1) : botoes[0])?.focus();
  };

  return (
    <div
      ref={caixa}
      role="dialog"
      aria-modal="true"
      aria-labelledby="revisar-prioridades"
      onKeyDown={aoTeclar}
      className="fixed inset-0 z-50 grid place-items-center bg-marinho/60 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6">
        <h2 id="revisar-prioridades" className="text-xl font-extrabold text-marinho">
          Revise antes de salvar
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Depois de salvar, o próximo passo é definir as metas. Você pode mudar as prioridades depois.
        </p>
        <ol className="my-4 space-y-2 text-sm">
          {temas.map((tema, i) => (
            <LinhaEscolhida key={tema.id} tema={tema} ordem={i + 1} />
          ))}
        </ol>
        {aviso}
        {apresentando && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            Modo apresentação ligado: nada será salvo.
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={voltar}
            type="button"
            disabled={ocupado}
            onClick={onVoltar}
            className="rounded-xl border border-slate-300 px-4 py-3 font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo"
          >
            Voltar e editar
          </button>
          <button type="button" data-grava="" disabled={ocupado} onClick={onConfirmar} className={SALVAR}>
            {ocupado ? 'Salvando…' : 'Confirmar e continuar'}
          </button>
        </div>
      </div>
    </div>
  );
};
