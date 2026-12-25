import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';

/** Pede o código do consultor e reenvia a pergunta que ficou sem resposta. */
export const CodigoConsultor: React.FC<{
  recusado: boolean;
  enviando: boolean;
  onInformar: (codigo: string) => void;
}> = ({ recusado, enviando, onInformar }) => {
  const [codigo, setCodigo] = useState('');

  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        if (codigo.trim() && !enviando) onInformar(codigo.trim());
      }}
      className="border-t border-slate-200 bg-amber-50/60 px-4 sm:px-5 py-3 space-y-2 text-xs text-slate-800"
    >
      <p className="flex items-start gap-2">
        <KeyRound className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          Para conversar com o consultor, informe o código de acesso. Ele vale até você fechar esta
          aba, e a sua pergunta será enviada em seguida.
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="password"
          autoComplete="off"
          autoFocus
          aria-label="Código do consultor"
          placeholder="Código do consultor"
          value={codigo}
          onChange={(evento) => setCodigo(evento.target.value)}
          className="px-2.5 py-1.5 w-52 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
        />
        <button
          type="submit"
          disabled={!codigo.trim() || enviando}
          className="px-2.5 py-1.5 font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
        >
          {enviando ? 'Conferindo…' : 'Entrar e enviar'}
        </button>
      </div>
      {recusado && !enviando && (
        <p role="alert" className="font-medium text-rose-700">
          Código não aceito. Confira e tente de novo.
        </p>
      )}
    </form>
  );
};
