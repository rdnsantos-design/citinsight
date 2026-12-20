import React, { useEffect, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import {
  ApiExecucaoEtl,
  ApiMedicao,
  consultarStatusEtlApi,
  dispararEtlApi,
  getConfiguredApiBase,
  listarMedicoesApi,
  verificarSaudeApi,
} from '../services/api';

export const EtlPanelView: React.FC = () => {
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [medicoes, setMedicoes] = useState<ApiMedicao[]>([]);
  const [jobAtual, setJobAtual] = useState<ApiExecucaoEtl | null>(null);
  const [executando, setExecutando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [filtroIbge, setFiltroIbge] = useState<string>('4209102');

  const carregarEstado = async (ibge?: string) => {
    setErro(null);
    const ok = await verificarSaudeApi();
    setApiOnline(ok);
    if (!ok) return;
    try {
      const dados = await listarMedicoesApi(ibge || undefined);
      setMedicoes(dados);
    } catch {
      setErro('Não foi possível consultar as medições na API.');
    }
  };

  useEffect(() => {
    void carregarEstado(filtroIbge);
  }, [filtroIbge]);

  const handleExecutarEtl = async (fontes: Array<'ibge_siconfi' | 'anatel_redesim'>) => {
    setExecutando(true);
    setErro(null);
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
      await carregarEstado(filtroIbge);
    } catch {
      setErro(
        `Backend FastAPI indisponível em ${getConfiguredApiBase()}. Execute uvicorn backend.main:app --reload na raiz do repositório.`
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
            Acione os coletores IBGE/Siconfi e Anatel/RedeSIM e consulte as medições persistidas no
            banco SQLAlchemy
          </p>
        </div>

        <button
          type="button"
          onClick={() => void carregarEstado(filtroIbge)}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar conexão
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
              Base URL: {getConfiguredApiBase()} ·{' '}
              {apiOnline === null
                ? 'Verificando...'
                : apiOnline
                ? 'API respondendo normalmente'
                : 'Backend local não iniciado (exibindo instruções)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={executando}
              onClick={() => void handleExecutarEtl(['ibge_siconfi', 'anatel_redesim'])}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              {executando ? 'Executando ETL...' : 'Executar ETL Completo'}
            </button>
          </div>
        </div>

        {erro && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
            {erro}
          </div>
        )}

        {jobAtual && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
            <p className="font-mono text-slate-700">
              Job {jobAtual.job_id} · Status: <span className="font-semibold">{jobAtual.status}</span>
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

      {/* Persisted database table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Medições Persistidas (GET /api/v1/medicoes)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Registros gravados no banco configurado via DATABASE_URL
            </p>
          </div>
          <select
            aria-label="Filtrar medições por município"
            value={filtroIbge}
            onChange={(e) => setFiltroIbge(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
          >
            <option value="">Todos os 5 municípios</option>
            <option value="4209102">Joinville (4209102)</option>
            <option value="4205407">Florianópolis (4205407)</option>
            <option value="4202404">Blumenau (4202404)</option>
            <option value="4113700">Londrina (4113700)</option>
            <option value="4305108">Caxias do Sul (4305108)</option>
          </select>
        </div>

        {medicoes.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900">
              {apiOnline
                ? 'Nenhuma medição gravada no banco para este filtro'
                : 'Conecte o backend FastAPI para consultar e executar o ETL ao vivo'}
            </p>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">
              {apiOnline
                ? 'Clique em "Executar ETL Completo" acima para coletar os dados abertos e popular a tabela medicoes_indicadores.'
                : 'No ambiente local, instale backend/requirements.txt, inicie `uvicorn backend.main:app --reload` e clique em "Atualizar conexão".'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 pl-6 pr-4">IBGE</th>
                  <th className="py-3 px-4">Indicador</th>
                  <th className="py-3 px-4 text-right">Ano</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 pl-4 pr-6">Fonte</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {medicoes.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-3 pl-6 pr-4 font-mono text-slate-600">{m.codigo_ibge}</td>
                    <td className="py-3 px-4 font-mono font-medium text-slate-900">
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
        )}
      </section>
    </div>
  );
};
