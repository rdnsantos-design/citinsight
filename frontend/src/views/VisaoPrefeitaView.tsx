import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  FileText,
  Layers,
  Printer,
  RefreshCw,
  Upload,
} from 'lucide-react';
import {
  ApiGovernancaPrefeitaOverview,
  ApiPrefeitaSemaforoPasta,
  SecretariaTipo,
  SemaforoPastaStatus,
} from '../services/api';
import { ROTULO_STATUS_ALVO, formatarEsforcoAlvo } from '../utils/benchmarkStats';
import type { AbaIndices } from './IndicesView';
import {
  getIndicesCatalogoParaCidade,
  type IndiceHomeCatalogoItem,
  type IndiceHomeId,
  type IndiceStatusIntegracao,
} from '../data/indicesCatalogoHome';
import { MATRIZ_UNIFICADA_RESUMO } from '../data/matrizUnificadaData';
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner, SeletorCidade } from '../components/SeletorCidade';
import { buildPrefeitaOverviewLocalFallback } from '../data/prefeitaOverviewFallback';
import { SERVIDOR_CONECTADO_EVENT } from '../hooks/useCitinsightData';
import { AvisoServidor } from '../components/AvisoServidor';
import { Protecao } from '../components/Protecao';
import { OKRS_UPDATED_EVENT, lerEstadoMetas } from '../data/okrsLocalStore';
import { AtencaoIndice } from '../components/dados/DadoDesatualizado';
import { BotaoCobrar } from '../components/cobrancas/BotaoCobrar';
import { ResumoSemana } from '../components/acompanhamento/ResumoSemana';
import { CartaoImplantacao } from '../components/implantacao/CartaoImplantacao';
import { PainelCobrancas } from '../components/cobrancas/PainelCobrancas';
import { ArrecadacaoDaPrefeita } from '../components/arrecadacao/ArrecadacaoDaPrefeita';
import { MetasVencidas } from '../components/metas/CicloMeta';
import { LowPolyAssistant } from '../components/assistant/LowPolyAssistant';
import {
  ROTULO_FAIXA_PRIORIDADE,
  TOP_5_PRIORIDADES_CIDADE,
  formatarScorePrioridade,
  formatarSeloPesos,
  type FaixaPrioridade,
} from '../utils/prioridadeScore';
import {
  COR_TEXTO_SEMAFORO,
  REGRA_SEMAFORO,
  ROTULO_SEMAFORO_CURTO,
  SUPERFICIE_SEMAFORO,
  carregarLeituraPastas,
} from '../utils/leituraPasta';
import { PosicaoIndiceCard } from '../components/indices/PosicaoIndiceCard';
import { getIndiceLabel } from '../utils/indiceLabels';

interface VisaoPrefeitaViewProps {
  servidorConectado: boolean;
  onAbrirImplantacao: () => void;
  onSelectIndice?: (indiceId: IndiceHomeId) => void;
  onSelectPasta?: (pastaSigla: string) => void;
  onNavigateIndicesTab?: (tab: AbaIndices) => void;
  onExportBenchmarkCsv?: () => void;
  onNavigateRelatorioFepese?: () => void;
  onNavigateOuvidoria?: () => void;
  onAbrirArrecadacao: () => void;
  onAbrirCaso: (casoId: string) => void;
  onAbrirMetas: (pastaSigla: string) => void;
}

const COR_STATUS_INDICE: Record<IndiceStatusIntegracao, string> = {
  integrado_simulavel: 'text-teal-800 bg-teal-50 border-teal-200',
  integrado_sem_nota_municipal: 'text-slate-700 bg-slate-50 border-slate-200',
  snapshot_oficial: 'text-slate-700 bg-slate-50 border-slate-200',
  sem_dado_cidade: 'text-slate-600 bg-slate-100 border-slate-200',
  em_integracao: 'text-slate-600 bg-white border-slate-300',
  pendente: 'text-slate-600 bg-white border-slate-300',
};

function getBadgeCurtoIndice(indice: IndiceHomeCatalogoItem): string {
  if (indice.statusIntegracao === 'sem_dado_cidade') return 'Sem dado oficial';
  if (indice.statusIntegracao === 'pendente' || indice.statusIntegracao === 'em_integracao') {
    return 'Pendente';
  }
  switch (indice.id) {
    case 'ips-2026':
      return indice.suportaWhatIf ? 'Oficial · Simular metas' : 'Oficial IPS';
    case 'csc-2026':
      return 'Oficial CSC';
    case 'iegm-2024':
      return 'Oficial TCE';
    case 'idgm-2024':
      return 'Resumo oficial';
    case 'clp-2026':
      return '7ª Ed. 2026';
    case 'igma':
      return 'IGMA 2026';
    default:
      return indice.statusLabel;
  }
}

type FiltroTipo = 'TODAS' | SecretariaTipo;
type FiltroSemaforo = 'TODOS' | SemaforoPastaStatus;

const ROTULO_SEMAFORO: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'Vermelho · Atenção imediata',
  AMARELO: 'Amarelo · Acompanhamento',
  VERDE: 'Verde · No alvo',
  SEM_DADOS: 'Sem dados',
};

const ESTILO_FAIXA_PRIORIDADE: Record<FaixaPrioridade, string> = {
  CRITICA: 'border-rose-200 bg-rose-50 text-rose-800',
  ALTA: 'border-amber-200 bg-amber-50 text-amber-900',
  MEDIA: 'border-teal-200 bg-teal-50 text-teal-900',
  MONITORAR: 'border-slate-200 bg-slate-50 text-slate-700',
  SEM_DADOS: 'border-slate-200 bg-slate-100 text-slate-500',
};

function formatarValor(valor: number | null, unidade: string): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  const formatado = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  if (unidade === 'R$/hab') return `R$ ${formatado}/hab`;
  if (unidade === '%') return `${formatado}%`;
  if (unidade) return `${formatado} ${unidade}`;
  return formatado;
}

export const VisaoPrefeitaView: React.FC<VisaoPrefeitaViewProps> = ({
  servidorConectado,
  onAbrirImplantacao,
  onSelectIndice,
  onSelectPasta,
  onNavigateIndicesTab,
  onExportBenchmarkCsv,
  onNavigateRelatorioFepese,
  onNavigateOuvidoria,
  onAbrirArrecadacao,
  onAbrirCaso,
  onAbrirMetas,
}) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const indicesCatalogo = useMemo(
    () => getIndicesCatalogoParaCidade(cidadeAtiva),
    [cidadeAtiva]
  );

  const [dados, setDados] = useState<ApiGovernancaPrefeitaOverview | null>(() =>
    buildPrefeitaOverviewLocalFallback()
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [usandoFallbackLocal, setUsandoFallbackLocal] = useState<boolean>(true);
  const [menuAcoesAberto, setMenuAcoesAberto] = useState<boolean>(false);
  const menuAcoesRef = useRef<HTMLDivElement | null>(null);

  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [filtroStatus, setFiltroStatus] = useState<FiltroSemaforo>('TODOS');

  useEffect(() => {
    if (!menuAcoesAberto) return;
    const handleClickFora = (e: MouseEvent) => {
      if (menuAcoesRef.current && !menuAcoesRef.current.contains(e.target as Node)) {
        setMenuAcoesAberto(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAcoesAberto(false);
    };
    document.addEventListener('mousedown', handleClickFora);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickFora);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuAcoesAberto]);

  const carregarVisao = useCallback(async () => {
    setLoading(true);
    setErroCarga(null);
    try {
      const res = await carregarLeituraPastas();
      setDados(res);
      setUsandoFallbackLocal(false);
    } catch {
      setDados(buildPrefeitaOverviewLocalFallback());
      setUsandoFallbackLocal(true);
      setErroCarga(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregarVisao();
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, carregarVisao);
    return () => window.removeEventListener(SERVIDOR_CONECTADO_EVENT, carregarVisao);
  }, [carregarVisao]);

  useEffect(() => {
    if (!usandoFallbackLocal) return;
    const syncLocal = () => setDados(buildPrefeitaOverviewLocalFallback());
    window.addEventListener(OKRS_UPDATED_EVENT, syncLocal);
    window.addEventListener('storage', syncLocal);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, syncLocal);
      window.removeEventListener('storage', syncLocal);
    };
  }, [usandoFallbackLocal]);

  // Depois que um código é aceito, busca de novo a visão, agora com o texto das metas.
  useEffect(() => {
    if (!dados?.metas_ocultas) return;
    const aoLerMetas = () => {
      if (lerEstadoMetas().situacao === 'atualizada') void carregarVisao();
    };
    window.addEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
  }, [dados?.metas_ocultas, carregarVisao]);

  const dataEmissao = useMemo(
    () =>
      new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
    []
  );

  const resumo = dados?.resumo_executivo;
  const top5 = dados?.top_5_cobrancas ?? [];
  const semaforoPastas = dados?.semaforo_pastas ?? [];

  const pastasFiltradas = useMemo(() => {
    return semaforoPastas.filter((pasta) => {
      if (filtroTipo !== 'TODAS' && pasta.tipo !== filtroTipo) return false;
      if (filtroStatus !== 'TODOS' && pasta.semaforo_status !== filtroStatus) return false;
      return true;
    });
  }, [semaforoPastas, filtroTipo, filtroStatus]);

  const contagemPorTipo = useMemo(
    () => ({
      todas: semaforoPastas.length || dados?.totais_secretarias.total_ativas || 25,
      direta:
        semaforoPastas.filter((p) => p.tipo === 'DIRETA').length ||
        dados?.totais_secretarias.direta ||
        21,
      indireta:
        semaforoPastas.filter((p) => p.tipo === 'INDIRETA').length ||
        dados?.totais_secretarias.indireta ||
        4,
    }),
    [semaforoPastas, dados]
  );

  const handleImprimirDespacho = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* ==================== VISUALIZAÇÃO EM TELA (OCULTA NA IMPRESSÃO) ==================== */}
      <div className="space-y-6 pt-2 sm:pt-3 print:hidden">
        {/* Sem conexão geral, o aviso já aparece no topo da página. */}
        {servidorConectado && usandoFallbackLocal && (
          <AvisoServidor tentando={loading} onTentar={() => void carregarVisao()} />
        )}
        {/* Cabeçalho */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="pt-0.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight">
              Visão da Prefeita
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {ehJoinville
                ? 'Painel executivo das 25 Pastas da Prefeitura de Joinville (Direta e Indireta · IBGE 4209102), consolidando índices oficiais, semáforo de desempenho, Gap para o Alvo e OKRs'
                : `Painel executivo com índices oficiais de ${cidadeAtiva.nome}/${cidadeAtiva.uf}${
                    cidadeAtiva.codigoIbge ? ` (IBGE ${cidadeAtiva.codigoIbge})` : ''
                  } e camada de governança em modelo-referência`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
            <SeletorCidade />

            <button
              type="button"
              disabled={loading || pastasFiltradas.length === 0}
              onClick={handleImprimirDespacho}
              title="Gera despacho executivo limpo para impressão/PDF com 1 página por Pasta exibida"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5" />
              Preparar Despacho (PDF)
            </button>

            <div ref={menuAcoesRef} className="relative">
              <button
                type="button"
                aria-expanded={menuAcoesAberto}
                aria-haspopup="menu"
                onClick={() => setMenuAcoesAberto((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <span>Mais ações</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                    menuAcoesAberto ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {menuAcoesAberto && (
                <div
                  role="menu"
                  aria-label="Ações secundárias da Visão da Prefeita"
                  className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
                >
                  {onNavigateIndicesTab && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuAcoesAberto(false);
                          onNavigateIndicesTab('matriz');
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800 flex items-center gap-2.5"
                      >
                        <Layers className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        Matriz Unificada
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuAcoesAberto(false);
                          onNavigateIndicesTab('importar');
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800 flex items-center gap-2.5"
                      >
                        <Upload className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        Importar CSV
                      </button>
                    </>
                  )}
                  {onNavigateRelatorioFepese && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuAcoesAberto(false);
                        onNavigateRelatorioFepese();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800 flex items-center gap-2.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      Relatório FEPESE
                    </button>
                  )}
                  {onExportBenchmarkCsv && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuAcoesAberto(false);
                        onExportBenchmarkCsv();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800 flex items-center gap-2.5"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      Exportar CSV
                    </button>
                  )}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={loading}
                    onClick={() => {
                      setMenuAcoesAberto(false);
                      void carregarVisao();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-800 disabled:opacity-60 flex items-center gap-2.5"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-slate-400 ${loading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    {loading ? 'Atualizando...' : 'Atualizar dados'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <Protecao parte="o resumo da semana">
          <ResumoSemana onSelectPasta={onSelectPasta} onRever={onAbrirImplantacao} />
        </Protecao>
        <Protecao parte="a implantação do ano">
          <CartaoImplantacao onAbrir={onAbrirImplantacao} />
        </Protecao>

        {/* Assistente Executivo Low Poly (Fase 1 Determinística) */}
        <Protecao parte="o assistente">
          <LowPolyAssistant
            semaforo={usandoFallbackLocal ? undefined : semaforoPastas}
            onSelectIndice={onSelectIndice}
            onSelectPasta={onSelectPasta}
            onNavigateOuvidoria={onNavigateOuvidoria}
          />
        </Protecao>

        {/* Nível 1 — Home "Índices-First": Todos os Índices Acompanhados */}
        <section
          aria-label={`Todos os índices acompanhados para ${cidadeAtiva.nome}`}
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Todos os Índices Acompanhados — {cidadeAtiva.nome}/{cidadeAtiva.uf}
                {cidadeAtiva.codigoIbge ? ` (IBGE ${cidadeAtiva.codigoIbge})` : ''}
              </h2>
              <p className="text-xs text-slate-600">
                Clique em qualquer ranking para abrir a página dedicada com indicadores agrupados por
                Pasta, comparativo Porte × Brasil e simulação de metas. Base consolidada com{' '}
                {MATRIZ_UNIFICADA_RESUMO.totalTemasUnicos} temas únicos ({MATRIZ_UNIFICADA_RESUMO.temasEm2OuMais}{' '}
                em comum em 2+ rankings).
              </p>
            </div>
            <span className="text-[11px] font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {(() => {
                const comDado = indicesCatalogo.filter(
                  (i) =>
                    i.statusIntegracao !== 'pendente' &&
                    i.statusIntegracao !== 'em_integracao' &&
                    i.statusIntegracao !== 'sem_dado_cidade'
                ).length;
                const semDadoCidade = indicesCatalogo.filter(
                  (i) => i.statusIntegracao === 'sem_dado_cidade'
                ).length;
                const pendentes = indicesCatalogo.filter(
                  (i) =>
                    i.statusIntegracao === 'pendente' ||
                    i.statusIntegracao === 'em_integracao'
                ).length;
                const partes = [`${comDado} com dado oficial`];
                if (semDadoCidade > 0) partes.push(`${semDadoCidade} sem dado municipal`);
                if (pendentes > 0) partes.push(`${pendentes} aguardando base`);
                return partes.join(' · ');
              })()}
            </span>
          </div>

          {(() => {
            const indicesAtivos = indicesCatalogo.filter(
              (i) => i.statusIntegracao !== 'pendente' && i.statusIntegracao !== 'em_integracao'
            );
            const indicesPendentes = indicesCatalogo.filter(
              (i) => i.statusIntegracao === 'pendente' || i.statusIntegracao === 'em_integracao'
            );

            return (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {indicesAtivos.map((indice) => {
                    const semDadoCidade = indice.statusIntegracao === 'sem_dado_cidade';
                    const badgeCurto = getBadgeCurtoIndice(indice);
                    const labelIndice = getIndiceLabel(indice.id, indice.nome);

                    return (
                      <div key={indice.id} className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectIndice?.(indice.id)}
                        className={`group flex-1 text-left border rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                          semDadoCidade
                            ? 'bg-slate-50/70 border-slate-200 hover:border-slate-400'
                            : 'bg-white border-slate-200 hover:border-teal-600 shadow-2xs'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="block text-sm font-semibold text-slate-900 group-hover:text-teal-800 transition-colors leading-snug">
                                {labelIndice.tituloLeigo}
                              </span>
                              <span className="block text-[11px] text-slate-500 mt-0.5">
                                <span className="font-mono font-medium text-slate-600">
                                  {labelIndice.siglaSubtitulo}
                                </span>
                                {' · '}
                                {indice.escopo}
                              </span>
                            </div>
                            <ArrowUpRight
                              className="w-4 h-4 shrink-0 mt-0.5 text-slate-400 group-hover:text-teal-700 transition-colors"
                              aria-hidden="true"
                            />
                          </div>

                          <PosicaoIndiceCard indice={indice} />
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
                              COR_STATUS_INDICE[indice.statusIntegracao]
                            }`}
                          >
                            {badgeCurto}
                          </span>
                          <span className="text-[11px] font-semibold text-teal-800 whitespace-nowrap shrink-0">
                            {indice.suportaWhatIf ? 'Simular metas' : 'Abrir painel'}
                          </span>
                        </div>
                      </button>
                      <AtencaoIndice
                        indiceId={indice.id}
                        totalIndicadores={indice.totalIndicadoresMapeados}
                        className="px-4 py-2 rounded-xl"
                      />
                      </div>
                    );
                  })}
                </div>

                {/* Linha discreta para rankings ainda aguardando carga oficial (REM-F) */}
                {indicesPendentes.length > 0 && (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-500">
                      Aguardando base oficial:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {indicesPendentes.map((indice) => {
                        const labelPendente = getIndiceLabel(indice.id, indice.nome);
                        return (
                          <button
                            key={indice.id}
                            type="button"
                            onClick={() => onSelectIndice?.(indice.id)}
                            title="Sem dados oficiais carregados ainda (valor = null). Clique para ver detalhes ou importar base."
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 hover:border-slate-400 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
                          >
                            <span>{labelPendente.tituloLeigo}</span>
                            <span className="font-mono text-[10px] text-slate-500">
                              ({labelPendente.siglaSubtitulo})
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500">Importar base</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </section>

        {/* Aviso discreto quando cidade ativa não for Joinville (camada de 25 Pastas / FEPESE) */}
        <AvisoModeloReferenciaBanner />

        {/* Estado de erro amigável */}
        {!loading && erroCarga && (
          <section
            role="alert"
            className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-start gap-4"
          >
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <h2 className="text-sm font-semibold text-slate-900">
                Painel executivo indisponível no momento
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">{erroCarga}</p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => void carregarVisao()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tentar novamente
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Cards Executivos */}
        {loading ? (
          <section
            aria-label="Carregando indicadores executivos"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
              >
                <div className="h-3.5 w-28 bg-slate-200 rounded" />
                <div className="h-7 w-20 bg-slate-200 rounded" />
                <div className="h-3 w-40 bg-slate-100 rounded" />
              </div>
            ))}
          </section>
        ) : (
          dados && (
            <section
              aria-label="Resumo executivo das 25 Pastas"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Pastas Monitoradas</p>
                <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {resumo?.total_pastas ?? dados.totais_secretarias.total_ativas}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {dados.totais_secretarias.direta} Direta · {dados.totais_secretarias.indireta}{' '}
                  Indireta
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Pastas com Dados</p>
                <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-800">
                  {resumo?.pastas_com_dados ?? 0}
                  <span className="text-base font-normal text-slate-400">
                    {' '}
                    / {resumo?.total_pastas ?? dados.totais_secretarias.total_ativas}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {resumo?.pastas_sem_dados ?? dados.totais_secretarias.total_ativas} Pastas sem
                  vínculo (Sem dados)
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Pastas com OKRs</p>
                <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {resumo?.pastas_com_okr ?? 0}
                  <span className="text-base font-normal text-slate-400">
                    {' '}
                    / {resumo?.total_pastas ?? dados.totais_secretarias.total_ativas}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {resumo?.total_okrs ?? 0} objetivos estratégicos cadastrados
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Alertas de Cobrança</p>
                <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-700">
                  {usandoFallbackLocal ? '—' : (resumo?.total_alertas_cobranca ?? top5.length)}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {usandoFallbackLocal
                    ? 'Aguardando os dados do servidor'
                    : `${resumo?.metas_vencidas ?? 0} com prazo de meta vencido`}
                </p>
              </div>
            </section>
          )
        )}

        <Protecao parte="as cobranças">
          <PainelCobrancas papel="PREFEITA" onSelectPasta={onSelectPasta} />
        </Protecao>

        <Protecao parte="as metas vencidas">
          <MetasVencidas onSelectPasta={onSelectPasta} />
        </Protecao>

        {/* Card compacto Top 5 Prioridades da Cidade (Score IPA 45/30/25 ou 60/40) */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Top 5 Prioridades da Cidade
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranking pré-calculado pelo Score de Prioridade IPA (0–100): 45% Gap + 30%
                Importância IPA + 25% Ouvidoria 2025 (redistribuição automática 60/40 quando
                Ouvidoria for null)
              </p>
            </div>
            <span
              title="Base auditada Joinville (IBGE 4209102). Ouvidoria 2025 não possui recorte por bairro (recortePorBairro: null)."
              className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0 cursor-help"
            >
              Score IPA · 0–100
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-5 pr-2 w-12">#</th>
                  <th className="py-2.5 px-3">Pasta titular</th>
                  <th className="py-2.5 px-3">Indicador · Posição oficial</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Pesos</th>
                  <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                    Score (0–100)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {TOP_5_PRIORIDADES_CIDADE.map((item, idx) => {
                  const corPasta = usandoFallbackLocal
                    ? undefined
                    : semaforoPastas.find((p) => p.sigla === item.pastaSigla)?.semaforo_status;
                  const seloPesos = formatarSeloPesos(item.pesosAplicados, item.ouvidoriaNull);
                  const tooltip = item.ouvidoriaNull
                    ? `Pesos 60/40 (Ouvidoria null — sem vínculo direto) · Gap: ${item.gapPerformance} · Importância IPA: ${item.importanciaIpa}`
                    : `Pesos 45/30/25 · Gap: ${item.gapPerformance} · Importância IPA: ${item.importanciaIpa} · Ouvidoria (log): ${item.pressaoOuvidoria} (${item.volumeOuvidoria?.toLocaleString('pt-BR')} demandas)`;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-2 align-top font-mono font-bold text-slate-400 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        {onSelectPasta ? (
                          <button
                            type="button"
                            onClick={() => onSelectPasta(item.pastaSigla)}
                            className="group text-left focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                          >
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-900 group-hover:text-teal-800 transition-colors">
                              {item.pastaTitularRaw}
                              <ArrowRight
                                className="w-3 h-3 text-slate-400 group-hover:text-teal-700 transition-colors"
                                aria-hidden="true"
                              />
                            </span>
                            <p className="text-[11px] text-slate-500 max-w-[175px] truncate">
                              {item.pastaNome}
                            </p>
                          </button>
                        ) : (
                          <>
                            <p className="font-mono font-bold text-slate-900">
                              {item.pastaTitularRaw}
                            </p>
                            <p className="text-[11px] text-slate-500 max-w-[175px] truncate">
                              {item.pastaNome}
                            </p>
                          </>
                        )}
                        {corPasta && (
                          <p className={`text-[11px] ${COR_TEXTO_SEMAFORO[corPasta]}`}>
                            {ROTULO_SEMAFORO_CURTO[corPasta]}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top">
                        <p className="font-semibold text-slate-900 leading-snug">
                          {item.indicador}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          <span>{item.posicaoOficial}</span>
                          {item.volumeOuvidoria !== null && (
                            <span>
                              {' '}
                              · Ouvidoria 2025:{' '}
                              <span className="font-mono font-medium text-slate-700 tabular-nums">
                                {item.volumeOuvidoria.toLocaleString('pt-BR')}
                              </span>
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span
                          title={tooltip}
                          className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-medium rounded border cursor-help ${
                            item.ouvidoriaNull
                              ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                              : 'border-teal-200 bg-teal-50/70 text-teal-900'
                          }`}
                        >
                          {seloPesos}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-5 align-top text-right whitespace-nowrap">
                        <div
                          title={tooltip}
                          className="inline-flex items-center justify-end gap-1.5 cursor-help"
                        >
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                            {formatarScorePrioridade(item.scoreFinal)}
                          </span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border ${ESTILO_FAIXA_PRIORIDADE[item.faixaPrioridade]}`}
                          >
                            {ROTULO_FAIXA_PRIORIDADE[item.faixaPrioridade]}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Bloco Top 5 Cobranças da Semana */}
        {!loading && dados && (
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Top 5 Cobranças da Semana
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Priorização automática dos itens mais críticos: maiores gaps abaixo do alvo
                  (P50/P80) e alavancas operacionais bloqueadas ou em backlog de alto impacto
                </p>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                Faixa 500k–1M hab.
              </span>
            </div>

            {top5.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {usandoFallbackLocal
                    ? 'Aguardando os dados do servidor.'
                    : 'Nenhuma cobrança crítica identificada nos dados atuais.'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Itens aparecem automaticamente quando há indicadores abaixo do alvo ou alavancas
                  de alto impacto bloqueadas/em backlog.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 pl-5 pr-2 w-12">#</th>
                      <th className="py-3 px-3">Pasta</th>
                      <th className="py-3 px-3">Motivo da Cobrança · Alavanca / Indicador</th>
                      <th className="py-3 px-3">Gap para o Alvo (P80)</th>
                      <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Prioridade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {top5.map((item) => {
                      const corMotivo =
                        item.tipo_motivo === 'ALAVANCA_BLOQUEADA'
                          ? 'text-rose-700 font-semibold'
                          : item.tipo_motivo === 'GAP_ABAIXO_DO_ALVO'
                          ? 'text-rose-700 font-semibold'
                          : 'text-amber-700 font-semibold';

                      return (
                        <tr
                          key={`${item.rank}-${item.pasta_sigla}-${item.titulo}`}
                          className="hover:bg-slate-50 transition-colors"
                        >
                          <td className="py-3.5 pl-5 pr-2 align-top font-mono font-bold text-slate-400 tabular-nums">
                            {String(item.rank).padStart(2, '0')}
                          </td>
                          <td className="py-3.5 px-3 align-top whitespace-nowrap">
                            {onSelectPasta ? (
                              <button
                                type="button"
                                onClick={() => onSelectPasta(item.pasta_sigla)}
                                className="group text-left focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                              >
                                <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-900 group-hover:text-teal-800 transition-colors">
                                  {item.pasta_sigla}
                                  <ArrowRight
                                    className="w-3 h-3 text-slate-400 group-hover:text-teal-700 transition-colors"
                                    aria-hidden="true"
                                  />
                                </span>
                                <p className="text-[11px] text-slate-500 max-w-[170px] truncate">
                                  {item.pasta_nome}
                                </p>
                              </button>
                            ) : (
                              <>
                                <p className="font-mono font-bold text-slate-900">
                                  {item.pasta_sigla}
                                </p>
                                <p className="text-[11px] text-slate-500 max-w-[170px] truncate">
                                  {item.pasta_nome}
                                </p>
                              </>
                            )}
                          </td>
                          <td className="py-3.5 px-3 align-top">
                            <p className="font-semibold text-slate-900 leading-snug">
                              {item.titulo}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              <span className={corMotivo}>{item.motivo_label}</span>
                              {' · '}
                              <span>{item.indicador_estrategico_nome}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-3 align-top tabular-nums">
                            <p className="font-medium text-slate-900 whitespace-nowrap">
                              {formatarEsforcoAlvo(
                                item.gap_para_p80,
                                'P80',
                                item.unidade,
                                item.menor_e_melhor
                              )}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500 font-mono whitespace-nowrap">
                              {item.posicao_joinville !== null
                                ? `${item.posicao_joinville}º/${item.n_municipios_calculo}`
                                : 'Sem posição'}
                              {item.ano_competencia ? ` · Ano ${item.ano_competencia}` : ''}
                            </p>
                          </td>
                          <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                            <p className="font-mono font-bold text-sm text-rose-700 tabular-nums">
                              {item.prioridade_score.toLocaleString('pt-BR', {
                                minimumFractionDigits: 1,
                                maximumFractionDigits: 1,
                              })}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {item.status_esteira ?? ROTULO_STATUS_ALVO[item.status_alvo]}
                            </p>
                            <BotaoCobrar
                              contexto={{
                                pastaSigla: item.pasta_sigla,
                                assunto: item.titulo,
                                metaId: null,
                              }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {cidadeAtiva.codigoIbge && (
          <Protecao parte="o bloco de Arrecadação">
            <ArrecadacaoDaPrefeita
              codigoIbge={cidadeAtiva.codigoIbge}
              onAbrirArrecadacao={onAbrirArrecadacao}
              onAbrirCaso={onAbrirCaso}
              onAbrirMetas={onAbrirMetas}
              onSelectPasta={onSelectPasta}
            />
          </Protecao>
        )}

        {/* Bloco Semáforo das 25 Pastas */}
        {!loading && dados && (
          <section className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Semáforo das 25 Pastas</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Exibindo {pastasFiltradas.length} de {semaforoPastas.length} Pastas
                </p>
                <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">{REGRA_SEMAFORO}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Filtro Direta / Indireta */}
                <div
                  role="group"
                  aria-label="Filtrar Pastas por tipo de administração"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {(
                    [
                      ['TODAS', `Todas (${contagemPorTipo.todas})`],
                      ['DIRETA', `Direta (${contagemPorTipo.direta})`],
                      ['INDIRETA', `Indireta (${contagemPorTipo.indireta})`],
                    ] as const
                  ).map(([valor, rotulo]) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setFiltroTipo(valor)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        filtroTipo === valor
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>

                {/* Filtro Status do Semáforo */}
                <div
                  role="group"
                  aria-label="Filtrar Pastas por status do semáforo"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {(
                    [
                      ['TODOS', 'Status: Todos'],
                      [
                        'VERMELHO',
                        `Vermelho (${resumo?.semaforo_contagem.VERMELHO ?? 0})`,
                      ],
                      [
                        'AMARELO',
                        `Amarelo (${resumo?.semaforo_contagem.AMARELO ?? 0})`,
                      ],
                      [
                        'VERDE',
                        `Verde (${resumo?.semaforo_contagem.VERDE ?? 0})`,
                      ],
                      [
                        'SEM_DADOS',
                        `Sem dados (${resumo?.semaforo_contagem.SEM_DADOS ?? 0})`,
                      ],
                    ] as const
                  ).map(([valor, rotulo]) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setFiltroStatus(valor)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        filtroStatus === valor
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {pastasFiltradas.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                <p className="text-sm font-medium text-slate-700">
                  Nenhuma Pasta encontrada para os filtros selecionados.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFiltroTipo('TODAS');
                    setFiltroStatus('TODOS');
                  }}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800"
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {pastasFiltradas.map((pasta) => (
                  <button
                    key={pasta.id}
                    type="button"
                    onClick={() => onSelectPasta?.(pasta.sigla)}
                    className={`group text-left border rounded-xl p-4 flex flex-col justify-between gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      SUPERFICIE_SEMAFORO[pasta.semaforo_status]
                    } ${onSelectPasta ? 'hover:border-teal-600 cursor-pointer' : ''}`}
                  >
                    <div className="space-y-2.5 w-full">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-mono text-sm font-bold text-slate-900 group-hover:text-teal-800 transition-colors">
                          {pasta.sigla}
                        </h3>
                        <span className="text-[11px] text-slate-500">
                          {pasta.tipo === 'DIRETA' ? 'Direta' : 'Indireta'}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-slate-700 leading-snug line-clamp-2 min-h-[2rem]">
                        {pasta.nome}
                      </p>

                      <div className="pt-2 border-t border-slate-200/70 space-y-1">
                        <p className={`text-xs ${COR_TEXTO_SEMAFORO[pasta.semaforo_status]}`}>
                          {ROTULO_SEMAFORO[pasta.semaforo_status]}
                        </p>
                        <ul className="text-[11px] text-slate-600 leading-snug space-y-0.5">
                          {pasta.semaforo_motivos.map((motivo) => (
                            <li key={motivo}>{motivo}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-slate-200/60 w-full flex items-center justify-between gap-2">
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {pasta.total_indicadores_monitorados} ind. · {pasta.total_alavancas} alav. ·{' '}
                        {pasta.total_okrs} OKRs
                      </p>
                      {onSelectPasta && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-800 whitespace-nowrap shrink-0">
                          Abrir
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* ==================== LAYOUT DE IMPRESSÃO (1 PÁGINA POR PASTA) ==================== */}
      {!loading && dados && pastasFiltradas.length > 0 && (
        <div className="hidden print:block text-slate-900">
          {pastasFiltradas.map((pasta: ApiPrefeitaSemaforoPasta, idx: number) => {
            const isLast = idx === pastasFiltradas.length - 1;
            return (
              <section
                key={`print-${pasta.id}`}
                className={`bg-white p-6 space-y-5 ${isLast ? '' : 'break-after-page'}`}
              >
                {/* Cabeçalho institucional do despacho */}
                <header className="pb-4 border-b border-slate-300 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-medium text-slate-500">
                      Prefeitura de Joinville (IBGE 4209102) · Despacho Executivo — Visão da
                      Prefeita
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      <span className="font-mono">{pasta.sigla}</span> — {pasta.nome}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Administração {pasta.tipo === 'DIRETA' ? 'Direta' : 'Indireta'} · Emitido em{' '}
                      <span className="font-mono">{dataEmissao}</span>
                    </p>
                    {usandoFallbackLocal && (
                      <p className="mt-1 text-xs font-semibold text-rose-700">
                        Emitido sem conexão com o servidor: números de uma base de apoio, não
                        confirmados.
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-slate-500">Semáforo Executivo</p>
                    <p className={`text-sm ${COR_TEXTO_SEMAFORO[pasta.semaforo_status]}`}>
                      {ROTULO_SEMAFORO_CURTO[pasta.semaforo_status]}
                    </p>
                    <p className="text-[11px] text-slate-600 max-w-[200px]">
                      {pasta.semaforo_motivos.join(' · ')}
                    </p>
                  </div>
                </header>

                {/* Resumo numérico da Pasta */}
                <div className="grid grid-cols-4 gap-3 text-xs">
                  <div className="border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">Indicadores monitorados</p>
                    <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                      {pasta.total_indicadores_monitorados}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">Abaixo do alvo</p>
                    <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                      {pasta.total_indicadores_abaixo_alvo}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">
                      {usandoFallbackLocal ? 'Sem painel (Alto)' : 'Alavancas bloqueadas (Alto)'}
                    </p>
                    <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                      {pasta.alavancas_bloqueadas_alto_impacto}
                    </p>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <p className="text-slate-500">OKRs cadastrados</p>
                    <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                      {pasta.total_okrs}
                    </p>
                  </div>
                </div>

                {/* Indicadores Estratégicos e Gap para o Alvo */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Indicadores Estratégicos e Gap para o Alvo (Faixa 500k–1M hab.)
                  </h3>
                  {pasta.indicadores.length === 0 ? (
                    <p className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
                      Nenhum indicador público vinculado a esta Pasta até o momento (Sem dados —
                      lacuna registrada sem estimativa).
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs border border-slate-200">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2 px-3">Indicador · Ano</th>
                          <th className="py-2 px-3 text-right">Joinville</th>
                          <th className="py-2 px-3 text-right">Mediana / P80</th>
                          <th className="py-2 px-3">Esforço para o P80</th>
                          <th className="py-2 px-3 text-right">Amostra</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {pasta.indicadores.map((ind) => (
                          <tr key={ind.indicador_codigo}>
                            <td className="py-2 px-3">
                              <span className="font-medium">{ind.nome}</span>
                              {ind.ano_competencia ? ` (Ano ${ind.ano_competencia})` : ''}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {formatarValor(ind.valor_base, ind.unidade)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {formatarValor(ind.mediana, ind.unidade)} /{' '}
                              {formatarValor(ind.p80, ind.unidade)}
                            </td>
                            <td className="py-2 px-3 tabular-nums">
                              {formatarEsforcoAlvo(
                                ind.gap_para_p80,
                                'P80',
                                ind.unidade,
                                ind.menor_e_melhor
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {ind.n_municipios_calculo}/{ind.total_municipios_faixa}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Alavancas Operacionais (Joinville 360 / FEPESE) */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Alavancas Operacionais (Matriz de Impacto)
                  </h3>
                  {pasta.alavancas.length === 0 ? (
                    <p className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
                      Nenhuma alavanca operacional vinculada a esta Pasta.
                    </p>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs border border-slate-200">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2 px-3">Alavanca Operacional</th>
                          <th className="py-2 px-3">Esteira</th>
                          <th className="py-2 px-3">Impacto</th>
                          <th className="py-2 px-3 text-right">Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {pasta.alavancas.map((alav, aIdx) => (
                          <tr key={`${alav.id ?? aIdx}`}>
                            <td className="py-2 px-3 font-medium">
                              {alav.indicador_operacional}
                            </td>
                            <td className="py-2 px-3">{alav.status_esteira}</td>
                            <td className="py-2 px-3">
                              {alav.nivel_impacto} (peso {alav.peso_impacto})
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums">
                              {alav.score_prioridade.toLocaleString('pt-BR', {
                                minimumFractionDigits: 1,
                                maximumFractionDigits: 1,
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* OKRs da Pasta */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900">OKRs da Pasta</h3>
                  {pasta.okrs.length === 0 ? (
                    <p className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
                      {dados?.metas_ocultas && pasta.total_okrs > 0
                        ? `Esta Pasta tem ${pasta.total_okrs} OKR${pasta.total_okrs === 1 ? '' : 's'}. Informe o código de acesso em Metas e Projetos para ver o texto.`
                        : 'Nenhum OKR cadastrado para esta Pasta.'}
                    </p>
                  ) : (
                    <ul className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                      {pasta.okrs.map((okr) => (
                        <li key={okr.id} className="py-2 px-3 flex justify-between gap-3">
                          <span className="font-medium">{okr.titulo}</span>
                          <span className="font-mono text-slate-600 whitespace-nowrap">
                            {okr.ciclo_referencia} · {okr.status} · {okr.total_key_results} KRs
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Espaço limpo para anotações do despacho */}
                <div className="pt-2 space-y-3">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Encaminhamentos e Decisões do Despacho
                  </h3>
                  <div className="space-y-5 pt-2">
                    <div className="border-b border-slate-300 h-4" />
                    <div className="border-b border-slate-300 h-4" />
                    <div className="border-b border-slate-300 h-4" />
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
