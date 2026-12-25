import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { sincronizarComCodigo } from '../../data/okrsLocalStore';
import { guardarCodigoAssistente } from '../../services/api';
import { useEstadoMetas } from './AcessoMetas';

/** Pede o código de acesso quando o servidor não mostra as metas sem ele. */
export const AcessoLeitura: React.FC = () => {
  const { situacao } = useEstadoMetas();
  const [codigo, setCodigo] = useState('');
  const [tentou, setTentou] = useState(false);
  const [conferindo, setConferindo] = useState(false);

  if (situacao !== 'sem_codigo' && !conferindo) return null;

  const entrar = async () => {
    if (!codigo.trim() || conferindo) return;
    setConferindo(true);
    // Guardar o código já avisa o aplicativo, que lê as metas de novo.
    guardarCodigoAssistente(codigo.trim());
    await sincronizarComCodigo();
    setTentou(true);
    setConferindo(false);
  };

  // Sem <form>: este bloco também aparece dentro de formulários.
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 space-y-2 text-xs text-amber-950">
      <p className="flex items-start gap-2">
        <KeyRound className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
        <span>
          Para ver as metas, informe o código de acesso. É o mesmo do consultor e vale até você
          fechar esta aba.
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="password"
          autoComplete="off"
          aria-label="Código de acesso"
          placeholder="Código de acesso"
          value={codigo}
          onChange={(evento) => setCodigo(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key !== 'Enter') return;
            evento.preventDefault();
            void entrar();
          }}
          className="px-2.5 py-1.5 w-52 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
        />
        <button
          type="button"
          disabled={!codigo.trim() || conferindo}
          onClick={() => void entrar()}
          className="px-2.5 py-1.5 font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
        >
          {conferindo ? 'Conferindo…' : 'Ver metas'}
        </button>
      </div>
      {tentou && !conferindo && (
        <p role="alert" className="font-medium text-rose-700">
          Código não aceito. Confira e tente de novo.
        </p>
      )}
    </div>
  );
};
