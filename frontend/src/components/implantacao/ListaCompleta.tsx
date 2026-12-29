import React, { useState } from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { Tema, temAviso } from './TemaDaLista';
import { CARTAO } from './comum';

/** Os assuntos que não passam um por vez. A prefeita pode escolher qualquer um deles. */
export const ListaCompleta: React.FC<{
  temas: CandidataPrioridade[];
  marcadas: string[];
  cheio: boolean;
  onMudar: (id: string) => void;
}> = ({ temas, marcadas, cheio, onMudar }) => {
  const [pasta, setPasta] = useState('');
  const [soAvisos, setSoAvisos] = useState(false);
  if (temas.length === 0) return null;
  const pastas = [...new Set(temas.map((c) => c.pastaSigla))].sort();
  const visiveis = temas.filter((c) => (!pasta || c.pastaSigla === pasta) && (!soAvisos || temAviso(c)));
  const comAviso = temas.filter(temAviso).length;
  return (
    <details className={`${CARTAO} overflow-hidden`}>
      <summary className="px-5 py-4 text-sm font-semibold text-teal-800 cursor-pointer">
        Ver os outros {temas.length} assuntos, da maior nota para a menor
      </summary>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 border-t border-slate-200 text-sm font-semibold text-slate-900">
        <label className="flex flex-wrap items-center gap-3">
          Mostrar
          <select
            value={pasta}
            onChange={(e) => setPasta(e.target.value)}
            className="min-h-11 px-3 font-normal bg-white border border-slate-300 rounded-lg"
          >
            <option value="">Todas as Pastas</option>
            {pastas.map((sigla) => (
              <option key={sigla}>{sigla}</option>
            ))}
          </select>
        </label>
        {comAviso > 0 && (
          <label className="flex items-center gap-2 min-h-11">
            <input
              type="checkbox"
              checked={soAvisos}
              onChange={(e) => setSoAvisos(e.target.checked)}
              className="w-5 h-5 accent-teal-700"
            />
            Só os que têm aviso
          </label>
        )}
        <p className="basis-full font-normal text-slate-600">
          Ficaram fora da conversa acima: nota menor, número antigo, quase tudo atendido ou resultado
          que a Prefeitura não controla.
          {cheio && ' As cinco vagas estão ocupadas: tire uma para marcar outro assunto.'}
        </p>
      </div>
      {visiveis.length === 0 && (
        <p className="px-5 py-4 border-t border-slate-200 text-sm text-slate-600">
          Nenhum assunto com esses filtros.
        </p>
      )}
      {visiveis.map((c) => (
        <Tema
          key={c.id}
          tema={c}
          marcada={marcadas.includes(c.id)}
          cheio={cheio}
          onMudar={() => onMudar(c.id)}
        />
      ))}
    </details>
  );
};
