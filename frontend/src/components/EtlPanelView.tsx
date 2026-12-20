import React, { useMemo, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import { DataSourceMode } from '../hooks/useCitinsightData';
import {
  ApiExecucaoEtl,
  ApiMedicao,
  consultarStatusEtlApi,
  dispararEtlApi,
  getConfiguredApiBase,
} from '../services/api';

interface EtlPanelViewProps {
  mode: DataSourceMode;
  medicoes: ApiMedicao[];
  lastSyncLabel: string;
  isRefreshing: boolean;
  onRefresh: () => Promise<boolean>;
}

const NOME_MUNICIPIO_POR_IBGE: Record<string, string> = {
  '4209102': 'Joinville (SC)',
  '4205407': 'Florianópolis (SC)',
  '4202404': 'Blumenau (SC)',
  '4113700': 'Londrina (PR)',
  '4305108': 'Caxias do Sul (RS)',
};

export const EtlPanelView: React.FC<EtlPanelViewProps> = ({
  mode,
  medicoes,
  lastSyncLabel,
  isRefreshing,
  onRefresh,
}) => {
  const [jobAtual, setJobAtual] = useState<ApiExecucaoEtl | null>(null);
  const [executando, setExecutando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [filtroIbge, setFiltroIbge] = useState<string>('4209102');

  const medicoesFiltradas = useMemo(() => {
    if (!filtroIbge) return medicoes;
    return medicoes.filter((m) => m.codigo_ibge === filtroIbge);
  }, [medicoes, filtroIbge]);

  const handleExecutarEtl = async (fontes: Array<'ibge_siconfi' | 'anatel_redesim'>) => {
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
        `API FastAPI inacessível em ${getConfiguredApiBase()}. A interface segue operando normalmente com o cache local consolidado.`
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
            Coleta automatizada das camadas Bronze/Silver com resiliência automática entre API ao
            vivo e cache local consolidado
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
                : `Modo Offline ativo — exibindo ${medicoes.length} registros do cache local`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={executando || mode !== 'live'}
              title={
                mode !== 'live'
                  ? 'Inicie o backend FastAPI para disparar coletas ETL ao vivo'
                  : 'Executar coletores IBGE/Siconfi e Anatel/RedeSIM'
              }
              onClick={() => void handleExecutarEtl(['ibge_siconfi', 'anatel_redesim'])}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-600 rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              {executando ? 'Executando ETL...' : 'Executar ETL Completo'}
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
            <p className="font-semibold text-slate-900">Coletor Onda 1 · ibge_siconfi.py</p>
            <p>
              Coleta população estimada (IBGE Tab. 6579) e DCA Siconfi (Anexos I-C, I-D e I-E),
              calculando receita/despesa per capita e % da Subfunção 126 (TI).
            </p>
            <p className="font-mono text-slate-500">
              Saídas: camada_bronze_ibge_siconfi.json · camada_silver_indicadores_onda1.csv
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Coletor Torre 2 · anatel_redesim.py</p>
            <p>
              Coletor híbrido de banda larga fixa (SCM), móvel (SMP) e tempo de abertura de
              empresas (RedeSIM), cruzado com população por codigo_ibge.
            </p>
            <p className="font-mono text-slate-500">
              Saída: camada_silver_torre2_conectividade_redesim.csv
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
                : 'Medições Consolidadas em Cache Local'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'live'
                ? 'Dados retornados diretamente do banco SQLAlchemy configurado em DATABASE_URL'
                : 'Fallback automático para apresentações estáticas (Netlify) · compatível com o schema de /api/v1/medicoes'}
            </p>
          </div>
          <select
            aria-label="Filtrar medições por município"
            value={filtroIbge}
            onChange={(e) => setFiltroIbge(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
          >
            <option value="">Todos os 5 municípios ({medicoes.length})</option>
            <option value="4209102">Joinville (4209102)</option>
            <option value="4205407">Florianópolis (4205407)</option>
            <option value="4202404">Blumenau (4202404)</option>
            <option value="4113700">Londrina (4113700)</option>
            <option value="4305108">Caxias do Sul (4305108)</option>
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
                <th className="py-3 pl-4 pr-6">Fonte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {medicoesFiltradas.map((m) => (
                <tr key={`${m.codigo_ibge}-${m.indicador_codigo}-${m.ano_referencia}-${m.id}`} className="hover:bg-slate-50">
                  <td className="py-3 pl-6 pr-4 whitespace-nowrap">
                    <span className="font-medium text-slate-800">
                      {NOME_MUNICIPIO_POR_IBGE[m.codigo_ibge] ?? m.codigo_ibge}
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
