import React, { useMemo, useState } from 'react';
import { KeyRound, Lock, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import { MunicipioBenchmark } from '../data/citinsightData';
import { DataSourceMode } from '../hooks/useCitinsightData';
import {
  ApiExecucaoEtl,
  ApiMedicao,
  EtlEscopoIbge,
  EtlFonte,
  consultarStatusEtlApi,
  dispararEtlApi,
  getConfiguredApiBase,
} from '../services/api';

interface EtlPanelViewProps {
  mode: DataSourceMode;
  etlTokenRequerido: boolean;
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

const ETL_TOKEN_SESSION_KEY = 'citinsight_etl_token_session';

export const EtlPanelView: React.FC<EtlPanelViewProps> = ({
  mode,
  etlTokenRequerido,
  municipios,
  medicoes,
  lastSyncLabel,
  isRefreshing,
  onRefresh,
}) => {
  const [jobAtual, setJobAtual] = useState<ApiExecucaoEtl | null>(null);
  const [executando, setExecutando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'auth' | 'offline'; mensagem: string } | null>(null);
  const [filtroIbge, setFiltroIbge] = useState<string>('4209102');
  const [escopoIbge, setEscopoIbge] = useState<EtlEscopoIbge>('faixa_500k_1m');
  const [etlToken, setEtlToken] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(ETL_TOKEN_SESSION_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const handleTokenChange = (valor: string) => {
    setEtlToken(valor);
    try {
      if (valor.trim()) {
        window.sessionStorage.setItem(ETL_TOKEN_SESSION_KEY, valor);
      } else {
        window.sessionStorage.removeItem(ETL_TOKEN_SESSION_KEY);
      }
    } catch {
      // Ignora bloqueio de sessionStorage em iframes restritos
    }
  };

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
    const lista = filtroIbge
      ? medicoes.filter((m) => m.codigo_ibge === filtroIbge)
      : medicoes;
    return [...lista].sort((a, b) => {
      if (b.ano_referencia !== a.ano_referencia) return b.ano_referencia - a.ano_referencia;
      return a.indicador_codigo.localeCompare(b.indicador_codigo);
    });
  }, [medicoes, filtroIbge]);

  const handleExecutarEtl = async (fontes: EtlFonte[]) => {
    if (etlTokenRequerido && !etlToken.trim()) {
      setAviso({
        tipo: 'auth',
        mensagem:
          'Este servidor exige o token administrativo (X-ETL-Token) configurado em ETL_ADMIN_TOKEN para disparar coletas ETL.',
      });
      return;
    }

    setExecutando(true);
    setAviso(null);
    try {
      const job = await dispararEtlApi(fontes, {
        token: etlToken,
        escopoIbgeSiconfi: escopoIbge,
      });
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
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('HTTP 503')) {
        setAviso({
          tipo: 'auth',
          mensagem:
            'Carga de dados desativada neste servidor: defina ETL_ADMIN_TOKEN nas variáveis de ambiente do Render para liberá-la.',
        });
      } else if (msg.includes('HTTP 401') || msg.includes('HTTP 403')) {
        setAviso({
          tipo: 'auth',
          mensagem:
            'Token ETL inválido ou não autorizado (HTTP 401). Verifique o valor de ETL_ADMIN_TOKEN configurado no servidor e tente novamente.',
        });
      } else {
        setAviso({
          tipo: 'offline',
          mensagem: `API FastAPI inacessível em ${getConfiguredApiBase()}. A interface segue operando normalmente com o cache local consolidado de dados públicos.`,
        });
      }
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
            Leitura aberta no painel e ingestão exclusiva de dados públicos/abertos com proteção por
            token simples no disparo de escrita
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

      {/* API endpoint, token protection, and actions */}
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

        {/* Controle de acesso simples (token ETL) + Escopo de coleta IBGE/Siconfi */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200/80 rounded-lg">
          <div className="space-y-1.5">
            <label
              htmlFor="etl-admin-token"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
            >
              {etlTokenRequerido ? (
                <Lock className="w-3.5 h-3.5 text-teal-700" />
              ) : (
                <KeyRound className="w-3.5 h-3.5 text-slate-500" />
              )}
              Token de Disparo ETL (cabeçalho X-ETL-Token)
            </label>
            <input
              id="etl-admin-token"
              type="password"
              autoComplete="off"
              value={etlToken}
              onChange={(e) => handleTokenChange(e.target.value)}
              placeholder={
                etlTokenRequerido
                  ? 'Obrigatório neste servidor'
                  : 'Opcional localmente (obrigatório quando ETL_ADMIN_TOKEN estiver definido)'
              }
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
            />
            <p className="text-[11px] text-slate-500">
              {etlTokenRequerido
                ? 'Proteção ativa no servidor: consultas GET seguem abertas, mas POST /api/v1/etl/executar valida X-ETL-Token.'
                : 'Uso local: o token é opcional. No servidor publicado, a carga só funciona com ETL_ADMIN_TOKEN definido.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="etl-escopo-ibge"
              className="block text-xs font-semibold text-slate-800"
            >
              Escopo do Coletor IBGE + Siconfi
            </label>
            <select
              id="etl-escopo-ibge"
              value={escopoIbge}
              onChange={(e) => setEscopoIbge(e.target.value as EtlEscopoIbge)}
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
            >
              <option value="faixa_500k_1m">
                Todas as 33 cidades brasileiras 500 mil – 1 milhão hab. (IBGE + Siconfi)
              </option>
              <option value="benchmark_5">
                Benchmark Sul rápido (5 cidades: Joinville, Florianópolis, Blumenau, Londrina,
                Caxias do Sul)
              </option>
            </select>
            <p className="text-[11px] text-slate-500">
              A coleta completa consulta APIs oficiais do IBGE (Tab. 6579) e STN Siconfi (DCA) para
              toda a faixa nacional 500k–1M.
            </p>
          </div>
        </div>

        {aviso && (
          <div
            className={`p-4 border rounded-lg text-xs flex items-start gap-2.5 ${
              aviso.tipo === 'auth'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {aviso.tipo === 'auth' && (
              <ShieldAlert className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            )}
            <span>{aviso.mensagem}</span>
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
            <p className="font-mono text-slate-500 break-all">camada_silver_indicadores_onda1.csv</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 1 · snis_inep.py</p>
            <p>
              Cobertura de esgoto e água potável (SNIS/SINISA) e notas IDEB dos Anos Iniciais e
              Finais da rede municipal (Inep/MEC).
            </p>
            <p className="font-mono text-slate-500 break-all">camada_silver_torre1_snis_inep.csv</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 1 · datasus_tcesc.py</p>
            <p>
              Atenção Básica e leitos/1.000 hab. (DataSUS) e índice de transparência municipal
              (TCE-SC, registrado como nulo fora de SC).
            </p>
            <p className="font-mono text-slate-500 break-all">camada_silver_torre1_datasus_tcesc.csv</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200/80 space-y-1.5">
            <p className="font-semibold text-slate-900">Torre 2 · anatel_redesim.py</p>
            <p>
              Acessos de banda larga fixa (SCM) e móvel (SMP) por 100 hab. (Anatel) e tempo médio de
              abertura de empresas (RedeSIM).
            </p>
            <p className="font-mono text-slate-500 break-all">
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
