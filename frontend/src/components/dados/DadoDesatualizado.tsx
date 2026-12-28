import React, { createContext, useContext } from 'react';
import { AlertTriangle, Lock } from 'lucide-react';
import {
  dadoCongelado,
  dadoDesatualizado,
  desatualizadosDoIndice,
} from '../../data/dadosDesatualizados';

/** Abre a página única dos dados desatualizados, com o item em destaque quando informado. */
export const AbrirDesatualizadosContext = createContext<(itemId?: string) => void>(() => undefined);

const FOCO = 'focus-visible:outline-2 focus-visible:outline-amber-700';

/** Marca ao lado do dado. Não aparece quando o dado não está na lista. */
export const SeloDesatualizado: React.FC<{ chave: string | null | undefined }> = ({ chave }) => {
  const abrir = useContext(AbrirDesatualizadosContext);
  const item = dadoDesatualizado(chave);
  if (!item) return null;
  return (
    <button
      type="button"
      onClick={() => abrir(item.id)}
      title="Ver por que este dado está desatualizado"
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold text-left rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 print:border-0 ${FOCO}`}
    >
      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
      Dado de {item.ano}, desatualizado
    </button>
  );
};

/** Fica no lugar dos botões de ação que partiriam de um dado desatualizado. */
export const AcoesCongeladas: React.FC<{ chave: string | null | undefined }> = ({ chave }) => {
  const abrir = useContext(AbrirDesatualizadosContext);
  const item = dadoCongelado(chave);
  if (!item) return null;
  return (
    <button
      type="button"
      onClick={() => abrir(item.id)}
      title={`Dado de ${item.ano}: metas e cobranças param até sair um número mais novo`}
      className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 whitespace-nowrap ${FOCO}`}
    >
      <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
      Ações congeladas
    </button>
  );
};

/** Símbolo de atenção de um índice que usa dados desatualizados. */
export const AtencaoIndice: React.FC<{
  indiceId: string;
  totalIndicadores: number;
  className?: string;
}> = ({ indiceId, totalIndicadores, className = '' }) => {
  const abrir = useContext(AbrirDesatualizadosContext);
  const total = desatualizadosDoIndice(indiceId).length;
  // Cidade sem os indicadores abertos mostra só a nota: não há o que marcar.
  if (total === 0 || totalIndicadores < total) return null;
  return (
    <button
      type="button"
      onClick={() => abrir()}
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-left text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 ${FOCO} ${className}`}
    >
      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
      <span>
        {total} de {totalIndicadores} dados desatualizados
        <span className="font-normal underline ml-1.5">Ver quais</span>
      </span>
    </button>
  );
};
