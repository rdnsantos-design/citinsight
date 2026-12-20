import React, { useState } from 'react';
import {
  OBJETIVOS_ESTRATEGICOS,
  TORRE_META,
  TorreId,
  calcularProgressoKr,
} from '../data/citinsightData';

export const OkrsView: React.FC = () => {
  const [torreFilter, setTorreFilter] = useState<'todas' | TorreId>('todas');

  const objetivos =
    torreFilter === 'todas'
      ? OBJETIVOS_ESTRATEGICOS
      : OBJETIVOS_ESTRATEGICOS.filter((o) => o.torre === torreFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            OKRs Estratégicos — Prefeitura de Joinville
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Desdobramento das metas das duas torres em resultados-chave rastreados pelos coletores
            ETL
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          {(
            [
              { id: 'todas', label: 'Todas as Torres' },
              { id: 'torre1', label: 'Torre 1' },
              { id: 'torre2', label: 'Torre 2' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTorreFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                torreFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {objetivos.map((obj) => (
          <section
            key={obj.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-slate-200">
              <p className="text-xs text-slate-500">
                {TORRE_META[obj.torre].nome} · {obj.ciclo}
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">{obj.titulo}</h2>
            </div>

            <div className="divide-y divide-slate-100">
              {obj.keyResults.map((kr) => {
                const pct = calcularProgressoKr(kr);
                const statusLabel =
                  pct >= 90 ? 'No alvo' : pct >= 70 ? 'Em progresso' : 'Requer aceleração';
                const statusClass =
                  pct >= 90
                    ? 'text-emerald-700'
                    : pct >= 70
                    ? 'text-amber-700'
                    : 'text-rose-700';

                return (
                  <div key={kr.id} className="px-6 py-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-slate-500">
                          {kr.codigo} · {kr.indicador_codigo} · {kr.responsavel}
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-slate-900">{kr.descricao}</p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {kr.valor_atual.toLocaleString('pt-BR')} /{' '}
                          {kr.meta.toLocaleString('pt-BR')} {kr.unidade}
                        </p>
                        <p className={`text-xs font-medium ${statusClass}`}>
                          {statusLabel} ({pct}%)
                        </p>
                      </div>
                    </div>

                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-700 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <p className="text-xs text-slate-500">Fonte oficial: {kr.fonte}</p>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
