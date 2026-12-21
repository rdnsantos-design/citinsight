import React, { useMemo, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import { MunicipioBenchmark } from '../data/citinsightData';
import { DataSourceMode } from '../hooks/useCitinsightData';
import {
  ApiExecucaoEtl,
  ApiMedicao,
  EtlFonte,
  consultarStatusEtlApi,
  dispararEtlApi,
  getConfiguredApiBase,
} from '../services/api';

interface EtlPanelViewProps {
  mode: DataSourceMode;
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  lastSyncLabel: string;
  isRefreshing: boolean;
  onRefresh: () => Promise<boolean>;
}

const TODAS_FONTES_PUBLICAS: EtlFonte[] = [
  'ibge_siconfi',
  'snis_inep',
  'datasus_tcesc',
  'anatel_redesim',
];

export const EtlPanelView: React.FC<EtlPanelViewProps> = ({
  mode,
  municipios,
  medicoes,
  lastSyncLabel,
  isRefreshing,
  onRefresh,
}) => {
  const [jobAtual, setJobAtual] = useState<ApiExecucaoEtl | null>(null);
  const [executando, setExecutando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [filtroIbge, setFiltroIbge] = useState<string>('4209102');

  const nomePorIbge = useMemo(() => {
    const mapa: Record<string, string> = {};
    for (const m of municipios) {
      mapa[m.codigo_ibge] = `${m.nome} (${m.uf})`;
    }
    return mapa;
  }, [municipios]);

  const municipiosOrdenados = useMemo(
    () =>
      [...municipios].sort((a, b) => {
        if (a.is_principal && !b.is_principal) return -1;
        if (!a.is_principal && b.is_principal) return 1;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      }),
    [municipios]
  );

  const medicoesFiltradas = useMemo(() => {
    if (!filtroIbge) return medicoes;
    return medicoes.filter((m) => m.codigo_ibge === filtroIbge);
  }, [medicoes, filtroIbge]);

  const handleExecutarEtl = async (fontes: EtlFonte[]) => {
    setExecutando(true);
    setAviso(null);
    try {
      const job = await dispararEtlApi(fontes);
      setJobAtual(job);

      for (let tentativa = 0; tentativa < 15; tentativa += 1) {
        await new Promise((r) => window.setTimeout(r, 1500));
        const atualizado = await consultarStatusEtlApi(job.job_id);
        setJobAtual(atualizado);
        if (atualizado.status === 'concluido' || atualizado.status === 'erro') {
          break;
        }
      }
      await onRefresh();
    } catch {
      setAviso(
        `API FastAPI inacessível em ${getConfiguredApiBase()}. A interface segue operando normalmente com o cache local consolidado de dados públicos.`
      );
    } finally {
      setExecutando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Pipeline ETL e Integração FastAPI
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ingestão exclusiva de dados públicos/abertos (IBGE, Siconfi, SNIS, Inep, DataSUS,
            TCE-SC, Anatel e RedeSIM) com fallback resiliente
          </p>
        </div>

        <button
          type="button"
          disabled={isRefreshing}
          onClick={() => void onRefresh()}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          {isRefreshing ? 'Verificando API...' : 'Tentar reconectar API'}
        </button>
      </div>

      {/* API endpoint and actions */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Conexão com o Backend FastAPI
            </h2>
            <p className="text-xs font-mono text-slate-500 mt-0.5">
              Endpoint: {getConfiguredApiBase()} ·{' '}
              {mode === 'live'
                ? `Conectado à API ao vivo (${lastSyncLabel})`
                : mode === 'checking'
                ? 'Verificando disponibilidade...'
                : `Modo Offline ativo — exibindo ${medicoes.length} registros de dados públicos`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={executando || mode !== 'live'}
              title={
                mode !== 'live'
                  ? 'Inicie o backend FastAPI para disparar coletas ETL ao vivo'
                  : 'Executar os 4 coletores de dados públicos'
              }
              onClick={() => void handleExecutarEtl(TODAS_FONTES_PUBLICAS)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-600 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              {executando ? 'Executando ETL...' : 'Executar ETL Completo (4 fontes)'}
            </button>
          </div>
        </div>

        {aviso && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            {aviso}
          </div>
        )}

        {jobAtual && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
            <p className="font-mono text-slate-700">
              Job {jobAtual.job_id} · Status:{' '}
              <span className="font-semibold">{jobAtual.status}</span>
            </p>
            {jobAtual.mensagem && <p className="text-slate-600">{jobAtual.mensagem}</p>}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600">
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 1 · ibge_siconfi.py</p>
            <p>
              População oficial (IBGE Tab. 6579) e Finanças Públicas (Siconfi DCA Anexos I-C, I-D e
              I-E, incluindo Subfunção 126 TI).
            </p>
            <p className="font-mono text-slate-500">camada_silver_indicadores_onda1.csv</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 1 · snis_inep.py</p>
            <p>
              Cobertura de esgoto e água potável (SNIS/SINISA) e notas IDEB dos Anos Iniciais e
              Finais da rede municipal (Inep/MEC).
            </p>
            <p className="font-mono text-slate-500">camada_silver_torre1_snis_inep.csv</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 1 · datasus_tcesc.py</p>
            <p>
              Atenção Básica e leitos/1.000 hab. (DataSUS) e índice de transparência municipal
              (TCE-SC, registrado como nulo fora de SC).
            </p>
            <p className="font-mono text-slate-500">camada_silver_torre1_datasus_tcesc.csv</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 2 · anatel_redesim.py</p>
            <p>
              Acessos de banda larga fixa (SCM) e móvel (SMP) por 100 hab. (Anatel) e tempo médio de
              abertura de empresas (RedeSIM).
            </p>
            <p className="font-mono text-slate-500">
              camada_silver_torre2_conectividade_redesim.csv
            </p>
          </div>
        </div>
      </section>

      {/* Persisted or cached measurements table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {mode === 'live'
                ? 'Medições Persistidas (GET /api/v1/medicoes)'
                : 'Medições de Dados Públicos em Cache Local'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'live'
                ? 'Dados retornados do banco SQLAlchemy (Neon PostgreSQL / SQLite) + endpoints /api/v1/benchmark/*'
                : 'Fallback estático compatível com os endpoints /api/v1/municipios, /api/v1/medicoes e /api/v1/benchmark/faixa-populacional'}
            </p>
          </div>
          <select
            aria-label="Filtrar medições por município"
            value={filtroIbge}
            onChange={(e) => setFiltroIbge(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
          >
            <option value="">
              Todos os {municipios.length} municípios ({medicoes.length})
            </option>
            {municipiosOrdenados.map((m) => (
              <option key={m.codigo_ibge} value={m.codigo_ibge}>
                {m.nome} ({m.uf}) · {m.codigo_ibge}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-4">Município · IBGE</th>
                <th className="py-3 px-4">Indicador</th>
                <th className="py-3 px-4 text-right">Ano</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 pl-4 pr-6">Fonte Pública</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {medicoesFiltradas.map((m) => (
                <tr
                  key={`${m.codigo_ibge}-${m.indicador_codigo}-${m.ano_referencia}-${m.id}`}
                  className="hover:bg-slate-50"
                >
                  <td className="py-3 pl-6 pr-4 whitespace-nowrap">
                    <span className="font-medium text-slate-800">
                      {nomePorIbge[m.codigo_ibge] ?? m.codigo_ibge}
                    </span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-300">
                      ·
                    </span>
                    <span className="font-mono text-slate-500">{m.codigo_ibge}</span>
                  </td>
                  <td className="py-3 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {m.indicador_codigo}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                    {m.ano_referencia}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium tabular-nums text-slate-900">
                    {m.valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 pl-4 pr-6 text-slate-600">{m.fonte}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
