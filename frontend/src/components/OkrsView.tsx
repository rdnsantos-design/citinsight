import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  KeyResult,
  MunicipioBenchmark,
  OBJETIVOS_ESTRATEGICOS,
  OKR_STATUS_META,
  OkrStatus,
  TORRE_META,
  TorreId,
  calcularProgressoKr,
  classificarStatusKr,
} from '../data/citinsightData';

interface OkrsViewProps {
  municipios: MunicipioBenchmark[];
}

export const OkrsView: React.FC<OkrsViewProps> = ({ municipios }) => {
  const [torreFilter, setTorreFilter] = useState<'todas' | TorreId>('todas');
  const [statusFilter, setStatusFilter] = useState<'todos' | OkrStatus>('todos');

  const joinville = municipios.find((m) => m.is_principal) ?? municipios[0];

  // Hidrata os valores atuais dos KRs com os dados mais recentes de Joinville (online ou cache)
  const objetivosHidratados = useMemo(() => {
    const mapaValores: Record<string, number | null> = {
      INVESTIMENTO_PER_CAPITA: joinville.investimento_per_capita,
      COLETA_ESGOTO_PCT: joinville.coleta_esgoto_pct,
      IDEB_ANOS_INICIAIS: joinville.ideb_anos_iniciais,
      PCT_DESPESA_TI_SUBFUNCAO_126: joinville.pct_despesa_ti_126,
      ANATEL_SCM_POR_100_HAB: joinville.banda_larga_fixa_scm_100hab,
      REDESIM_TEMPO_ABERTURA_HORAS: joinville.tempo_abertura_empresas_horas,
    };

    return OBJETIVOS_ESTRATEGICOS.map((obj) => ({
      ...obj,
      keyResults: obj.keyResults.map((kr): KeyResult => ({
        ...kr,
        valor_atual: mapaValores[kr.indicador_codigo] ?? kr.valor_atual,
      })),
    }));
  }, [joinville]);

  const resumoStatus = useMemo(() => {
    const base = objetivosHidratados
      .filter((o) => torreFilter === 'todas' || o.torre === torreFilter)
      .flatMap((o) => o.keyResults);

    return base.reduce(
      (acc, kr) => {
        const st = classificarStatusKr(kr);
        acc[st] += 1;
        acc.total += 1;
        return acc;
      },
      { no_prazo: 0, atencao: 0, critico: 0, total: 0 }
    );
  }, [objetivosHidratados, torreFilter]);

  const objetivosFiltrados = useMemo(() => {
    return objetivosHidratados
      .filter((obj) => torreFilter === 'todas' || obj.torre === torreFilter)
      .map((obj) => ({
        ...obj,
        keyResults: obj.keyResults.filter(
          (kr) => statusFilter === 'todos' || classificarStatusKr(kr) === statusFilter
        ),
      }))
      .filter((obj) => obj.keyResults.length > 0);
  }, [objetivosHidratados, torreFilter, statusFilter]);

  const resetFilters = () => {
    setTorreFilter('todas');
    setStatusFilter('todos');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            OKRs Estratégicos — Prefeitura de Joinville
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Desdobramento das metas das Duas Torres em resultados-chave auditáveis pelas fontes
            oficiais
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          <span className="text-emerald-700 font-medium">{resumoStatus.no_prazo} no prazo</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-amber-700 font-medium">{resumoStatus.atencao} atenção</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="text-rose-700 font-medium">{resumoStatus.critico} crítico</span>
        </div>
      </div>

      {/* Filters bar: Tower + Status */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filtrar OKRs por torre"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          {(
            [
              { id: 'todas', label: 'Todas' },
              { id: 'torre1', label: 'Torre 1: Serviços Urbanos' },
              { id: 'torre2', label: 'Torre 2: Tecnologia e Conectividade' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={torreFilter === tab.id}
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

        <div
          role="tablist"
          aria-label="Filtrar OKRs por status"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto shrink-0"
        >
          {(
            [
              { id: 'todos', label: 'Todos os status' },
              { id: 'no_prazo', label: 'No prazo' },
              { id: 'atencao', label: 'Atenção' },
              { id: 'critico', label: 'Crítico' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filtered OKR sections */}
      {objetivosFiltrados.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">
            Nenhum resultado-chave encontrado para os filtros selecionados
          </p>
          <p className="text-sm text-slate-500">
            Altere a torre ou o filtro de status para visualizar todos os OKRs monitorados.
          </p>
          <div className="pt-3">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar filtros
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {objetivosFiltrados.map((obj) => (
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
                  const status = classificarStatusKr(kr);
                  const metaStyle = OKR_STATUS_META[status];

                  return (
                    <div key={kr.id} className="px-6 py-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div className="space-y-0.5">
                          <p className="text-xs font-mono text-slate-500">
                            {kr.codigo} · {kr.indicador_codigo} · {kr.responsavel}
                          </p>
                          <p className="text-sm font-medium text-slate-900">{kr.descricao}</p>
                        </div>

                        <div className="text-left sm:text-right shrink-0">
                          <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            Atual:{' '}
                            {kr.valor_atual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}{' '}
                            <span className="text-slate-400">/</span> Meta:{' '}
                            {kr.meta.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}{' '}
                            <span className="text-xs font-normal text-slate-500">{kr.unidade}</span>
                          </p>
                          <p className={`text-xs font-semibold tabular-nums ${metaStyle.textClass}`}>
                            {metaStyle.label} · {pct}% de alcance
                          </p>
                        </div>
                      </div>

                      <div
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Progresso de ${kr.codigo}`}
                        className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden"
                      >
                        <div
                          className={`h-full rounded-full transition-all ${metaStyle.barClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>Fonte oficial: {kr.fonte}</span>
                        {kr.menor_e_melhor && <span>Critério: menor valor é melhor</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
