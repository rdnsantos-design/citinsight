import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface AvisoServidorProps {
  /** true enquanto o sistema tenta se conectar sozinho. */
  tentando: boolean;
  onTentar: () => void;
}

/** Avisa que os números na tela não vieram do servidor. */
export const AvisoServidor: React.FC<AvisoServidorProps> = ({ tentando, onTentar }) => (
  <div
    role="status"
    className="print:hidden mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
  >
    <div className="flex items-start gap-2.5">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold">
          Estes números são de uma base de apoio e podem não ser os atuais
        </p>
        <p className="mt-0.5 text-xs leading-relaxed">
          {tentando
            ? 'O servidor está iniciando, o que pode levar cerca de um minuto. A tela se atualiza sozinha.'
            : 'O servidor não respondeu. Não use estes números em decisões ou despachos.'}
        </p>
      </div>
    </div>
    {!tentando && (
      <button
        type="button"
        onClick={onTentar}
        className="inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 px-3 py-1.5 text-xs font-semibold bg-white border border-amber-300 hover:bg-amber-100 rounded-lg"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        Tentar de novo
      </button>
    )}
  </div>
);
