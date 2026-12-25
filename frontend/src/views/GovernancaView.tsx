import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, ArrowUpRight, BookmarkPlus, Building2, Check, Copy, FileText, RefreshCw, Search, X } from 'lucide-react';
import { SERVIDOR_CONECTADO_EVENT } from '../hooks/useCitinsightData';
import { AvisoServidor } from '../components/AvisoServidor';
import {
  ApiBenchmarkFaixaResponse,
  ApiGovernancaPrefeitaOverview,
  ApiMatrizImpactoResponse,
  ApiSecretariaResumo,
  NivelImpactoOperacional,
  SecretariaTipo,
  StatusAlvoGap,
  StatusEsteiraOperacional,
  getBenchmarkFaixaPopulacional,
  getGovernancaMatrizImpacto,
  getGovernancaPrefeitaOverview,
  getGovernancaSecretarias,
} from '../services/api';
import { ROTULO_STATUS_ALVO, formatarEsforcoAlvo } from '../utils/benchmarkStats';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import {
  CEGUEIRA_OPERACIONAL_FEPESE,
  PANORAMA_FEPESE_REAL,
  PASTAS_DESTAQUE_CEGUEIRA,
  agruparIndicadoresPorPasta,
  calcularLacunasOperacionais,
  type IndiceLacunaId,
  type ItemLacunaOperacional,
} from '../data/lacunasOperacionaisData';
import {
  FORMULA_ALAVANCAGEM_RESUMO,
  METODOLOGIA_INDICES_V01,
  gerarRascunhoOkrIndicador,
  type FaixaSobreposicao,
} from '../data/pesosIndicesData';
import {
  CLP_2025_JOINVILLE,
  PILARES_CLP_2025_ABAIXO_100,
} from '../data/clp2025Data';
import { cicloPadrao, mensagemDeErro, salvarOkr } from '../data/okrsLocalStore';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../components/metas/AcessoMetas';
import {
  buildPrefeitaOverviewLocalFallback,
  buildSecretariasResumoLocalFallback,
} from '../data/prefeitaOverviewFallback';
import { PastaConsultorPanel } from '../components/governanca/PastaConsultorPanel';
import {
  CONSULTORES_POR_PASTA,
  PASTAS_COM_CONSULTOR,
} from '../data/consultores';
import { PASTAS_JOINVILLE_CATALOGO } from '../data/okrsLocalStore';
import { useCidadeAtiva } from '../context/CidadeContext';
import type { OkrSugerido } from '../types/pastaConsultor';
import { PastaDetailView } from './PastaDetailView';

type AbaGovernanca = 'PASTAS' | 'MATRIZ_IMPACTO' | 'CONSULTOR_PASTA';
type ModoListaLacunas = 'ALAVANCAGEM' | 'POR_PASTA';
type FiltroTipo = 'TODAS' | SecretariaTipo;
type FiltroNivelImpacto = 'TODOS' | NivelImpactoOperacional;
type FiltroStatusEsteira = 'TODOS' | StatusEsteiraOperacional;
type FiltroStatusAlvo = 'TODOS' | StatusAlvoGap;
type FiltroCoberturaLacuna = 'TODOS' | 'PRONTO' | 'BACKLOG_FEPESE' | 'INEXISTENTE';
type FiltroIndiceLacuna = 'TODOS' | IndiceLacunaId;

const ROTULO_NIVEL_IMPACTO: Record<NivelImpactoOperacional, string> = {
  ALTO: 'Alto',
  MEDIO: 'Médio',
  BAIXO: 'Baixo',
};

function formatarValorIndicador(valor: number | null, unidade: string): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  const formatado = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: unidade === 'pontos' ? 1 : 1,
    maximumFractionDigits: 2,
  });
  if (unidade === 'R$/hab') return `R$ ${formatado}/hab`;
  if (unidade === '%') return `${formatado}%`;
  if (unidade) return `${formatado} ${unidade}`;
  return formatado;
}

function classeTagSobreposicao(faixa: FaixaSobreposicao): string {
  if (faixa === 'OURO_5') {
    return 'border-amber-400 bg-amber-100/90 text-amber-950';
  }
  if (faixa === 'CRITICO_4') {
    return 'border-rose-300 bg-rose-50 text-rose-900';
  }
  if (faixa === 'ALTO_2_3') {
    return 'border-amber-200 bg-amber-50/70 text-amber-900';
  }
  return 'border-slate-200 bg-slate-50 text-slate-600';
}

interface GovernancaViewProps {
  servidorConectado: boolean;
  onNavigateOkrs?: (pastaSigla?: string) => void;
}

export const GovernancaView: React.FC<GovernancaViewProps> = ({
  servidorConectado,
  onNavigateOkrs,
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const [abaAtiva, setAbaAtiva] = useState<AbaGovernanca>('PASTAS');
  const [pastaConsultorAtiva, setPastaConsultorAtiva] = useState<string>(
    PASTAS_COM_CONSULTOR[0] ?? 'SAMA'
  );

  const [overview, setOverview] = useState<ApiGovernancaPrefeitaOverview | null>(null);
  const [secretarias, setSecretarias] = useState<ApiSecretariaResumo[]>([]);
  const [matrizImpacto, setMatrizImpacto] = useState<ApiMatrizImpactoResponse | null>(null);
  const [benchmarkFaixa, setBenchmarkFaixa] = useState<ApiBenchmarkFaixaResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [usandoBaseApoio, setUsandoBaseApoio] = useState<boolean>(false);
  const [erroMatriz, setErroMatriz] = useState<string | null>(null);

  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>('TODAS');
  const [busca, setBusca] = useState<string>('');
  const [filtroStatusAlvo, setFiltroStatusAlvo] = useState<FiltroStatusAlvo>('TODOS');

  const [filtroPastaImpacto, setFiltroPastaImpacto] = useState<string>('TODAS');
  const [filtroNivelImpacto, setFiltroNivelImpacto] = useState<FiltroNivelImpacto>('TODOS');
  const [filtroStatusEsteira, setFiltroStatusEsteira] = useState<FiltroStatusEsteira>('TODOS');

  const [filtroCoberturaLacuna, setFiltroCoberturaLacuna] =
    useState<FiltroCoberturaLacuna>('TODOS');
  const [filtroIndiceLacuna, setFiltroIndiceLacuna] = useState<FiltroIndiceLacuna>('TODOS');
  const [filtroPastaLacuna, setFiltroPastaLacuna] = useState<string>('TODAS');
  const [modoListaLacunas, setModoListaLacunas] = useState<ModoListaLacunas>('ALAVANCAGEM');
  const [apenasPilaresClpCriticos, setApenasPilaresClpCriticos] = useState<boolean>(false);
  const [pastaDetalheSigla, setPastaDetalheSigla] = useState<string | null>(null);

  const [okrModalItem, setOkrModalItem] = useState<ItemLacunaOperacional | null>(null);
  const [okrObjetivo, setOkrObjetivo] = useState<string>('');
  const [okrKr1, setOkrKr1] = useState<string>('');
  const [okrKr2, setOkrKr2] = useState<string>('');
  const [okrCopiado, setOkrCopiado] = useState<boolean>(false);
  const [okrSalvoSucesso, setOkrSalvoSucesso] = useState<boolean>(false);
  const [okrSalvando, setOkrSalvando] = useState<boolean>(false);
  const [okrErro, setOkrErro] = useState<string | null>(null);
  const { podeEditar } = useEstadoMetas();

  const abrirModalOkr = useCallback((item: ItemLacunaOperacional) => {
    const rascunho = gerarRascunhoOkrIndicador(item);
    setOkrModalItem(item);
    setOkrObjetivo(rascunho.objetivo);
    setOkrKr1(rascunho.kr1);
    setOkrKr2(rascunho.kr2);
    setOkrCopiado(false);
    setOkrSalvoSucesso(false);
    setOkrErro(null);
  }, []);

  const restaurarSugestaoOkr = useCallback(() => {
    if (!okrModalItem) return;
    const rascunho = gerarRascunhoOkrIndicador(okrModalItem);
    setOkrObjetivo(rascunho.objetivo);
    setOkrKr1(rascunho.kr1);
    setOkrKr2(rascunho.kr2);
    setOkrCopiado(false);
    setOkrSalvoSucesso(false);
  }, [okrModalItem]);

  const salvarRascunhoNaAbaOkrs = useCallback(async () => {
    if (!okrModalItem || !okrObjetivo.trim()) return;
    setOkrSalvando(true);
    setOkrErro(null);
    setOkrSalvoSucesso(false);
    try {
      await salvarOkr({
        pastaSigla: okrModalItem.pastaPrincipal,
        objetivo: okrObjetivo,
        cicloReferencia: cicloPadrao(),
        status: 'PLANEJADO',
        origem: 'ALAVANCA_RANKING',
        indicadorOrigem: `${okrModalItem.nome} (${okrModalItem.indiceNome})`,
        scoreAlavancagem: okrModalItem.alavancagem.scoreAlavancagem,
        statusFepese: okrModalItem.status,
        indicesImpactados: okrModalItem.alavancagem.indicesImpactados,
        alertaClpPilar: okrModalItem.alavancagem.alertaClp
          ? `${okrModalItem.alavancagem.alertaClp.pilarNome} (${okrModalItem.alavancagem.alertaClp.colocacao}º)`
          : undefined,
        krs: [
          { descricao: okrKr1, progressoPct: 0 },
          { descricao: okrKr2, progressoPct: 0 },
        ],
      });
      setOkrSalvoSucesso(true);
    } catch (falha) {
      setOkrErro(mensagemDeErro(falha));
    } finally {
      setOkrSalvando(false);
    }
  }, [okrModalItem, okrObjetivo, okrKr1, okrKr2]);

  const copiarRascunhoOkr = useCallback(async () => {
    if (!okrModalItem) return;
    const texto = [
      `Indicador: ${okrModalItem.nome} (${okrModalItem.indiceNome})`,
      `Pasta responsável: ${okrModalItem.pastaPrincipal}`,
      `Alavancagem: ${okrModalItem.alavancagem.scoreAlavancagem}/100 (${okrModalItem.alavancagem.tagSobreposicao})`,
      `Status FEPESE: ${okrModalItem.status}`,
      '',
      `Objetivo: ${okrObjetivo}`,
      `KR1: ${okrKr1}`,
      `KR2: ${okrKr2}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(texto);
      setOkrCopiado(true);
      window.setTimeout(() => setOkrCopiado(false), 2000);
    } catch {
      const area = document.createElement('textarea');
      area.value = texto;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setOkrCopiado(true);
      window.setTimeout(() => setOkrCopiado(false), 2000);
    }
  }, [okrModalItem, okrObjetivo, okrKr1, okrKr2]);

  useEffect(() => {
    if (!okrModalItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOkrModalItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [okrModalItem]);

  const carregarGovernanca = useCallback(async () => {
    setLoading(true);
    setErroCarga(null);
    setErroMatriz(null);
    try {
      const [overviewRes, secretariasRes, matrizRes, benchRes] = await Promise.allSettled([
        getGovernancaPrefeitaOverview(),
        getGovernancaSecretarias(),
        getGovernancaMatrizImpacto(),
        getBenchmarkFaixaPopulacional(),
      ]);

      if (overviewRes.status === 'fulfilled' && secretariasRes.status === 'fulfilled') {
        setOverview(overviewRes.value);
        setSecretarias(secretariasRes.value);
        setUsandoBaseApoio(false);
      } else {
        setOverview(buildPrefeitaOverviewLocalFallback());
        setSecretarias(buildSecretariasResumoLocalFallback());
        setUsandoBaseApoio(true);
        setErroCarga(null);
      }

      if (matrizRes.status === 'fulfilled') {
        setMatrizImpacto(matrizRes.value);
      } else {
        setMatrizImpacto(null);
        setErroMatriz(null);
      }

      if (benchRes.status === 'fulfilled') {
        setBenchmarkFaixa(benchRes.value);
      } else {
        setBenchmarkFaixa(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregarGovernanca();
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, carregarGovernanca);
    return () => window.removeEventListener(SERVIDOR_CONECTADO_EVENT, carregarGovernanca);
  }, [carregarGovernanca]);

  const abrirPastaDetalhe = useCallback((sigla: string) => {
    setPastaDetalheSigla(sigla);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const totalTodas = overview?.totais_secretarias.total_ativas ?? secretarias.length;
  const totalDireta =
    overview?.totais_secretarias.direta ??
    secretarias.filter((s) => s.tipo === 'DIRETA').length;
  const totalIndireta =
    overview?.totais_secretarias.indireta ??
    secretarias.filter((s) => s.tipo === 'INDIRETA').length;

  const secretariasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return secretarias.filter((sec) => {
      if (filtroTipo !== 'TODAS' && sec.tipo !== filtroTipo) {
        return false;
      }
      if (!termo) return true;
      return (
        sec.sigla.toLowerCase().includes(termo) ||
        sec.nome.toLowerCase().includes(termo)
      );
    });
  }, [secretarias, filtroTipo, busca]);

  const alavancasFiltradas = useMemo(() => {
    const itens = matrizImpacto?.itens ?? [];
    return itens
      .filter((item) => {
        if (filtroPastaImpacto !== 'TODAS' && item.pasta_sigla !== filtroPastaImpacto) {
          return false;
        }
        if (filtroNivelImpacto !== 'TODOS' && item.nivel_impacto !== filtroNivelImpacto) {
          return false;
        }
        if (filtroStatusEsteira !== 'TODOS' && item.status_esteira !== filtroStatusEsteira) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.score_prioridade !== a.score_prioridade) {
          return b.score_prioridade - a.score_prioridade;
        }
        if (b.peso_impacto !== a.peso_impacto) {
          return b.peso_impacto - a.peso_impacto;
        }
        return a.indicador_operacional.localeCompare(b.indicador_operacional, 'pt-BR');
      });
  }, [matrizImpacto, filtroPastaImpacto, filtroNivelImpacto, filtroStatusEsteira]);

  const pastasImpactoDisponiveis = matrizImpacto?.filtros_disponiveis.pastas ?? [];

  const indicadoresGapFiltrados = useMemo(() => {
    const lista = benchmarkFaixa?.indicadores ?? [];
    if (filtroStatusAlvo === 'TODOS') return lista;
    return lista.filter((ind) => ind.status_alvo === filtroStatusAlvo);
  }, [benchmarkFaixa, filtroStatusAlvo]);

  const lacunasOperacionais = useMemo(
    () => calcularLacunasOperacionais(matrizImpacto?.itens),
    [matrizImpacto]
  );

  const itensLacunaFiltrados = useMemo(() => {
    return lacunasOperacionais.itens.filter((item) => {
      if (filtroCoberturaLacuna !== 'TODOS' && item.status !== filtroCoberturaLacuna) {
        return false;
      }
      if (filtroIndiceLacuna !== 'TODOS' && item.indiceId !== filtroIndiceLacuna) {
        return false;
      }
      if (filtroPastaLacuna !== 'TODAS' && item.pastaPrincipal !== filtroPastaLacuna) {
        return false;
      }
      return true;
    });
  }, [
    lacunasOperacionais.itens,
    filtroCoberturaLacuna,
    filtroIndiceLacuna,
    filtroPastaLacuna,
  ]);

  const gruposLacunasPorPasta = useMemo(
    () => agruparIndicadoresPorPasta(itensLacunaFiltrados),
    [itensLacunaFiltrados]
  );

  if (pastaDetalheSigla) {
    return (
      <PastaDetailView
        pastaSigla={pastaDetalheSigla}
        onVoltar={() => setPastaDetalheSigla(null)}
        onNavigateOkrs={onNavigateOkrs}
      />
    );
  }

  return (
    <div className="space-y-6">
      {servidorConectado && usandoBaseApoio && (
        <AvisoServidor tentando={loading} onTentar={() => void carregarGovernanca()} />
      )}

      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Todas as Pastas (25)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pastas da Prefeitura de Joinville — Administração Direta e Indireta (IBGE 4209102), com
            atribuição somente leitura de indicadores públicos e priorização de alavancas
            operacionais
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void carregarGovernanca()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Atualizando...' : 'Atualizar dados'}
        </button>
      </div>

      {/* Aviso discreto quando cidade ativa não for Joinville */}
      <AvisoModeloReferenciaBanner />

      {/* Navegação interna entre Pastas e Matriz de Impacto */}
      <div
        role="tablist"
        aria-label="Seções de Governança"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'PASTAS'}
          onClick={() => setAbaAtiva('PASTAS')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-teal-700 ${
            abaAtiva === 'PASTAS'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pastas da Prefeitura ({totalTodas || 25})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'MATRIZ_IMPACTO'}
          onClick={() => setAbaAtiva('MATRIZ_IMPACTO')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-teal-700 ${
            abaAtiva === 'MATRIZ_IMPACTO'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Alavancas Operacionais (Impacto no Ranking)
          {matrizImpacto ? ` (${matrizImpacto.totais.total_vinculos})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'CONSULTOR_PASTA'}
          onClick={() => setAbaAtiva('CONSULTOR_PASTA')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
            abaAtiva === 'CONSULTOR_PASTA'
              ? 'bg-white text-teal-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Consultor por Pasta ({PASTAS_COM_CONSULTOR.length} calibrada
          {PASTAS_COM_CONSULTOR.length === 1 ? '' : 's'})
        </button>
      </div>

      {abaAtiva === 'PASTAS' ? (
        <>
      {/* Estado de erro amigável quando a API está indisponível */}
      {!loading && erroCarga && (
        <section
          role="alert"
          className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-start gap-4"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-2 flex-1">
            <h2 className="text-sm font-semibold text-slate-900">
              API de Governança indisponível no momento
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">{erroCarga}</p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => void carregarGovernanca()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Tentar novamente
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Visão Consolidada (KPIs do prefeita-overview) */}
      {loading ? (
        <section
          aria-label="Carregando visão consolidada"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-3.5 w-32 bg-slate-200 rounded" />
              <div className="h-7 w-20 bg-slate-200 rounded" />
              <div className="h-3 w-40 bg-slate-100 rounded" />
            </div>
          ))}
        </section>
      ) : (
        overview && (
          <section
            aria-label="Visão consolidada da Prefeitura"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Pastas Ativas</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {overview.totais_secretarias.total_ativas}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview.totais_secretarias.direta} Direta · {overview.totais_secretarias.indireta}{' '}
                Indireta
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Indicadores Mapeados</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {overview.totais_indicadores.total_mapeados_governanca}
                <span className="text-base font-normal text-slate-400">
                  {' '}
                  / {overview.totais_indicadores.total_catalogo_publico}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview.cobertura.indicadores_publicos_mapeados_pct.toFixed(1)}% do catálogo
                público
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Pastas com Vínculo</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-800">
                {overview.totais_secretarias.com_indicadores_vinculados}
                <span className="text-base font-normal text-slate-400">
                  {' '}
                  / {overview.totais_secretarias.total_ativas}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview.cobertura.secretarias_com_indicadores_pct.toFixed(1)}% de cobertura entre
                as pastas
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Pastas sem Indicadores</p>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
                {overview.totais_secretarias.sem_indicadores_vinculados}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pastas ainda sem indicadores vinculados (lacunas explícitas)
              </p>
            </div>
          </section>
        )
      )}

      {/* Barra de filtros + Busca */}
      {!erroCarga && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div
            role="group"
            aria-label="Filtrar por tipo de administração"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            <button
              type="button"
              onClick={() => setFiltroTipo('TODAS')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filtroTipo === 'TODAS'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas ({totalTodas})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTipo('DIRETA')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filtroTipo === 'DIRETA'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Administração Direta ({totalDireta})
            </button>
            <button
              type="button"
              onClick={() => setFiltroTipo('INDIRETA')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filtroTipo === 'INDIRETA'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Administração Indireta ({totalIndireta})
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              aria-label="Buscar pasta por sigla ou nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar pasta por sigla ou nome..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
            />
            {busca && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setBusca('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Lista/Tabela de Pastas em largura total */}
      {!erroCarga && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pastas da Prefeitura de Joinville
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Exibindo {secretariasFiltradas.length} de {secretarias.length} pastas · Clique em
                qualquer pasta para abrir a página dedicada (Árvore Estratégica, Consultor IPA e
                OKRs / Congress)
              </p>
            </div>
            {secretarias.some((s) => s.sigla === 'SITEC') && (
              <button
                type="button"
                onClick={() => abrirPastaDetalhe('SITEC')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100/70 rounded-lg transition-colors whitespace-nowrap"
              >
                Abrir SITEC (referência TI)
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {loading ? (
            <div className="divide-y divide-slate-100">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div key={idx} className="px-5 py-3.5 flex items-center justify-between animate-pulse">
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-24 bg-slate-200 rounded" />
                    <div className="h-3 w-52 bg-slate-100 rounded" />
                  </div>
                  <div className="h-4 w-16 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : secretariasFiltradas.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                Nenhuma pasta encontrada com os filtros atuais.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFiltroTipo('TODAS');
                  setBusca('');
                }}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">Sigla e Pasta</th>
                    <th className="py-3 px-3">Tipo</th>
                    <th className="py-3 px-3 text-right">Resp.</th>
                    <th className="py-3 px-3 text-right">Corresp.</th>
                    <th className="py-3 pl-3 pr-5 text-right">Página da Pasta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {secretariasFiltradas.map((sec) => {
                    const isSitec = sec.sigla === 'SITEC';
                    const temConsultorCalibrado = Boolean(CONSULTORES_POR_PASTA[sec.sigla]);
                    return (
                      <tr
                        key={sec.id}
                        onClick={() => abrirPastaDetalhe(sec.sigla)}
                        className={`cursor-pointer transition-colors ${
                          isSitec
                            ? 'bg-teal-50/35 hover:bg-teal-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 pl-5 pr-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrirPastaDetalhe(sec.sigla);
                            }}
                            className="text-left w-full focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-mono font-bold ${
                                  isSitec ? 'text-teal-800' : 'text-slate-900'
                                }`}
                              >
                                {sec.sigla}
                              </span>
                              {isSitec && (
                                <span className="text-[11px] font-medium text-teal-700">
                                  · Unidade de referência
                                </span>
                              )}
                              {temConsultorCalibrado && (
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-800">
                                  Consultor IPA
                                </span>
                              )}
                            </div>
                            <p className="text-slate-600 mt-0.5 leading-snug">{sec.nome}</p>
                          </button>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                          {sec.tipo === 'DIRETA' ? 'Direta' : 'Indireta'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {sec.total_indicadores_responsavel}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                          {sec.total_indicadores_corresponsavel}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrirPastaDetalhe(sec.sigla);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50/70 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors"
                          >
                            Abrir Pasta
                            <ArrowRight className="w-3 h-3" />
                          </button>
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

      {/* Gap para o Alvo — Gestão de Pastas (Faixa 500k–1M) */}
      {!loading && benchmarkFaixa && benchmarkFaixa.indicadores.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Gap para o Alvo — Gestão de Pastas (Faixa 500k–1M hab.)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Distância real de Joinville até a Mediana (P50) e o Top 20% (P80), preservando o
                ano-base individual e a cobertura n / N de cada indicador
              </p>
            </div>

            <div
              role="group"
              aria-label="Filtrar indicadores por status do alvo"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto shrink-0"
            >
              {(
                [
                  ['TODOS', 'Todos'],
                  ['ABAIXO_DO_ALVO', 'Abaixo do alvo'],
                  ['PROXIMO', 'Próximo'],
                  ['ACIMA_DO_ALVO', 'Acima do alvo'],
                  ['SEM_DADOS', 'Sem dados'],
                ] as const
              ).map(([valor, rotulo]) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => setFiltroStatusAlvo(valor)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filtroStatusAlvo === valor
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {rotulo}
                </button>
              ))}
            </div>
          </div>

          {indicadoresGapFiltrados.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-xs text-slate-600">
                Nenhum indicador com o status selecionado na faixa atual.
              </p>
              <button
                type="button"
                onClick={() => setFiltroStatusAlvo('TODOS')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                Exibir todos os indicadores
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-5 pr-3">Indicador Estratégico · Ano-base</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Joinville</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Mediana · P80</th>
                    <th className="py-3 px-3 whitespace-nowrap">Gap para o Alvo</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Amostra (n / N)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {indicadoresGapFiltrados.map((ind) => {
                    const statusCor =
                      ind.status_alvo === 'ACIMA_DO_ALVO'
                        ? 'text-emerald-700 font-semibold'
                        : ind.status_alvo === 'PROXIMO'
                        ? 'text-amber-700 font-semibold'
                        : ind.status_alvo === 'ABAIXO_DO_ALVO'
                        ? 'text-rose-700 font-semibold'
                        : 'text-slate-500';

                    return (
                      <tr key={ind.indicador_codigo} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 pl-5 pr-3">
                          <p className="font-semibold text-slate-900 leading-snug">{ind.nome}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {ind.fonte} · <span className="font-mono">Ano {ind.ano_competencia}</span>
                            {ind.menor_e_melhor ? ' · menor é melhor' : ''}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-teal-800 whitespace-nowrap">
                          {formatarValorIndicador(ind.valor_base, ind.unidade)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <p className="text-slate-700">
                            {formatarValorIndicador(ind.mediana, ind.unidade)}
                          </p>
                          <p className="text-[11px] text-amber-700">
                            P80: {formatarValorIndicador(ind.p80, ind.unidade)}
                          </p>
                        </td>
                        <td className="py-3 px-3 tabular-nums">
                          <p className="font-medium text-slate-900 whitespace-nowrap">
                            {formatarEsforcoAlvo(
                              ind.gap_para_p80,
                              'P80',
                              ind.unidade,
                              ind.menor_e_melhor
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 whitespace-nowrap">
                            {ind.gap_para_mediana !== null
                              ? formatarEsforcoAlvo(
                                  ind.gap_para_mediana,
                                  'Mediana',
                                  ind.unidade,
                                  ind.menor_e_melhor
                                )
                              : 'Sem dado comparativo suficiente'}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={statusCor}>{ROTULO_STATUS_ALVO[ind.status_alvo]}</span>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-slate-900">
                            {ind.n_municipios_calculo} / {ind.total_municipios_faixa}
                          </span>
                          <span className="text-slate-400 ml-1">
                            ({ind.cobertura_pct.toFixed(0)}%)
                          </span>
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

      {/* Transparência de lacunas (Prefeita Overview) */}
      {!loading && overview && overview.secretarias_sem_indicadores.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Transparência de lacunas — pastas ainda sem indicadores vinculados (
              {overview.secretarias_sem_indicadores.length})
            </h2>
            <span className="text-xs text-slate-500">
              Fonte: GET /api/v1/governanca/prefeita-overview
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed font-mono">
            {overview.secretarias_sem_indicadores.map((s) => s.sigla).join(' · ')}
          </p>
        </section>
      )}
        </>
      ) : abaAtiva === 'CONSULTOR_PASTA' ? (
        <div className="space-y-5">
          {/* Seletor de Pasta do Consultor */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-900">
                Selecionar Pasta para análise do Consultor
              </p>
              <p className="text-[11px] text-slate-600">
                Pastas calibradas disponíveis: {PASTAS_COM_CONSULTOR.join(', ')} (novas Pastas
                entram no registro central sem alterar componentes).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {PASTAS_COM_CONSULTOR.map((sigla) => (
                <button
                  key={sigla}
                  type="button"
                  onClick={() => setPastaConsultorAtiva(sigla)}
                  className={`px-3 py-1.5 text-xs font-mono font-bold rounded-lg border transition-colors ${
                    pastaConsultorAtiva === sigla
                      ? 'border-teal-600 bg-teal-50 text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {sigla}
                </button>
              ))}

              <select
                aria-label="Escolher qualquer Pasta municipal"
                value={pastaConsultorAtiva}
                onChange={(e) => setPastaConsultorAtiva(e.target.value)}
                className="px-2.5 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
              >
                {PASTAS_JOINVILLE_CATALOGO.map((pasta) => {
                  const calibrada = Boolean(CONSULTORES_POR_PASTA[pasta.sigla]);
                  return (
                    <option key={pasta.sigla} value={pasta.sigla}>
                      {pasta.sigla} — {pasta.nome}
                      {calibrada ? ' (Calibrada)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </section>

          {CONSULTORES_POR_PASTA[pastaConsultorAtiva] ? (
            <PastaConsultorPanel
              data={CONSULTORES_POR_PASTA[pastaConsultorAtiva]}
              municipioReferencia={cidadeAtiva.nome}
              onNavigateOkrs={onNavigateOkrs}
              onSaveOkr={async (okr: OkrSugerido) => {
                await salvarOkr({
                  pastaSigla: okr.pastaSigla,
                  objetivo: okr.objetivo,
                  cicloReferencia: cicloPadrao(),
                  status: 'PLANEJADO',
                  origem: 'CONSULTOR_PASTA',
                  indicadorOrigem: `Consultor da Pasta ${okr.pastaSigla} (${okr.quadranteOrigem})`,
                  krs: okr.keyResults.map((kr) => ({
                    descricao: kr,
                    progressoPct: 0,
                  })),
                });
              }}
            />
          ) : (
            <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-sm font-semibold text-slate-900">
                  Consultor ainda não calibrado para esta Pasta ({pastaConsultorAtiva})
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Nenhum diagnóstico genérico foi inventado. Para habilitar esta Pasta, basta
                  adicionar seu arquivo de dados seguindo o contrato{' '}
                  <code className="font-mono text-slate-800">PastaConsultorData</code> e
                  registrá-lo em <code className="font-mono text-slate-800">consultores/index.ts</code>.
                </p>
              </div>
              {PASTAS_COM_CONSULTOR[0] && (
                <button
                  type="button"
                  onClick={() => setPastaConsultorAtiva(PASTAS_COM_CONSULTOR[0])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                >
                  Voltar para Pasta calibrada ({PASTAS_COM_CONSULTOR[0]})
                </button>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* ==================== PANORAMA REAL DA FEPESE (417 PERGUNTAS) ==================== */}
          <section
            aria-label="Panorama Real da FEPESE Joinville 360"
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {PANORAMA_FEPESE_REAL.titulo}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {PANORAMA_FEPESE_REAL.pastasContempladas} Pastas contempladas de{' '}
                  {PANORAMA_FEPESE_REAL.totalPastas} · {PANORAMA_FEPESE_REAL.diretorias} diretorias
                  · {PANORAMA_FEPESE_REAL.totalPerguntas} perguntas mapeadas
                </p>
              </div>
              <span className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1 self-start sm:self-auto whitespace-nowrap">
                {PANORAMA_FEPESE_REAL.pastasForaEscopo} de {PANORAMA_FEPESE_REAL.totalPastas} Pastas
                fora do escopo FEPESE
              </span>
            </div>

            {/* 4 KPIs do Escopo Real FEPESE */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Escopo FEPESE (Total)</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {PANORAMA_FEPESE_REAL.totalPerguntas}
                </p>
                <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {PANORAMA_FEPESE_REAL.pastasContempladas} de {PANORAMA_FEPESE_REAL.totalPastas}{' '}
                  Pastas · {PANORAMA_FEPESE_REAL.diretorias} diretorias
                </p>
              </div>

              <div className="bg-white border border-emerald-200 rounded-xl p-4">
                <p className="text-xs font-medium text-emerald-800">Prontas no Dashboard</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                  {PANORAMA_FEPESE_REAL.prontas}{' '}
                  <span className="text-sm font-semibold text-emerald-600">
                    ({PANORAMA_FEPESE_REAL.prontasPct.toLocaleString('pt-BR')}%)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">Publicadas no Joinville 360</p>
              </div>

              <div className="bg-white border border-amber-200 rounded-xl p-4">
                <p className="text-xs font-medium text-amber-800">Disponíveis no Banco</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700">
                  {PANORAMA_FEPESE_REAL.banco}{' '}
                  <span className="text-sm font-semibold text-amber-600">
                    ({PANORAMA_FEPESE_REAL.bancoPct.toLocaleString('pt-BR')}%)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Dados prontos aguardando painel
                </p>
              </div>

              <div className="bg-white border border-rose-200 rounded-xl p-4">
                <p className="text-xs font-medium text-rose-800">Em Backlog</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-700">
                  {PANORAMA_FEPESE_REAL.backlog}{' '}
                  <span className="text-sm font-semibold text-rose-600">
                    ({PANORAMA_FEPESE_REAL.backlogPct.toLocaleString('pt-BR')}%)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Pendentes de extração / modelagem
                </p>
              </div>
            </div>

            {/* 9 Pastas Contempladas × Card de Cegueira Operacional (16 Pastas fora do escopo) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              {/* Tabela das 9 Pastas contempladas */}
              <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    Perguntas FEPESE por Pasta Contemplada (9 de 25 Pastas)
                  </h3>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    417 perguntas
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                        <th className="py-2 pl-4 pr-2">Pasta</th>
                        <th className="py-2 px-2 text-right whitespace-nowrap">Total</th>
                        <th className="py-2 px-2 text-right whitespace-nowrap">Prontas</th>
                        <th className="py-2 px-2 text-right whitespace-nowrap">Banco</th>
                        <th className="py-2 px-2 text-right whitespace-nowrap">Backlog</th>
                        <th className="py-2 pl-2 pr-4 w-28">Avanço</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {PANORAMA_FEPESE_REAL.porPasta.map((pasta) => {
                        const prontasPct = (pasta.prontas / pasta.total) * 100;
                        const bancoPct = (pasta.banco / pasta.total) * 100;
                        return (
                          <tr key={pasta.sigla} className="hover:bg-slate-50">
                            <td className="py-2 pl-4 pr-2">
                              <span className="font-mono font-bold text-slate-900">
                                {pasta.sigla}
                              </span>{' '}
                              <span className="text-slate-600">{pasta.nome}</span>
                              {pasta.observacao && (
                                <span className="block text-[11px] text-slate-500">
                                  {pasta.observacao}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {pasta.total}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                              {pasta.prontas}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-amber-700">
                              {pasta.banco}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-700">
                              {pasta.backlog}
                            </td>
                            <td className="py-2 pl-2 pr-4">
                              <div className="h-2 w-full rounded-full bg-rose-100 overflow-hidden flex">
                                <div
                                  className="h-full bg-emerald-600"
                                  style={{ width: `${prontasPct}%` }}
                                  title={`Prontas: ${pasta.prontas}`}
                                />
                                <div
                                  className="h-full bg-amber-500"
                                  style={{ width: `${bancoPct}%` }}
                                  title={`Banco: ${pasta.banco}`}
                                />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Card de Destaque: Cegueira Operacional (16 Pastas fora do escopo FEPESE) */}
              <div className="xl:col-span-5 bg-rose-50/40 border border-rose-200 rounded-xl p-4 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-semibold text-rose-950">
                        Sem painel de acompanhamento ({PANORAMA_FEPESE_REAL.pastasForaEscopo} Pastas fora
                        do escopo FEPESE)
                      </h3>
                      <p className="text-[11px] text-rose-900/80 mt-0.5">
                        Áreas críticas nos índices oficiais (IPS, CSC, IEGM e IDGM) sem perguntas
                        operacionais ou sem indicadores de resultado no escopo atual da FEPESE.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {CEGUEIRA_OPERACIONAL_FEPESE.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-lg border p-3 ${
                          item.destaqueSitec
                            ? 'bg-teal-50/80 border-teal-300'
                            : 'bg-white border-rose-200/80'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`text-xs font-mono font-bold ${
                              item.destaqueSitec ? 'text-teal-950' : 'text-slate-900'
                            }`}
                          >
                            {item.pastas}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                              item.destaqueSitec
                                ? 'bg-white border-teal-300 text-teal-800'
                                : 'bg-rose-50 border-rose-200 text-rose-800'
                            }`}
                          >
                            {item.statusTag}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
                          {item.temasDescobertos}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ==================== METODOLOGIA & PRIORIZAÇÃO DE INVESTIMENTO ==================== */}
          <section
            aria-label="Metodologia e Priorização de Investimento"
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {FORMULA_ALAVANCAGEM_RESUMO.titulo}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Priorização transparente por retorno nos 5 índices de referência (4 ativos na
                  matriz de {lacunasOperacionais.totais.totalAnalisado} indicadores + CLP 2025 — 6ª
                  Edição).
                </p>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md border border-teal-200 bg-teal-50 text-teal-900 self-start lg:self-auto">
                {FORMULA_ALAVANCAGEM_RESUMO.formula}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {FORMULA_ALAVANCAGEM_RESUMO.fatores.map((fator) => (
                <div
                  key={fator.rotulo}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2"
                >
                  <p className="text-[11px] font-semibold text-slate-800">{fator.rotulo}</p>
                  <p className="text-[11px] text-slate-600 mt-0.5">{fator.detalhe}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 pt-0.5">
              {METODOLOGIA_INDICES_V01.map((idx) => (
                <div
                  key={idx.id}
                  className={`rounded-lg border p-2.5 space-y-1 ${
                    idx.id === 'clp-2025'
                      ? 'border-teal-300 bg-teal-50/40'
                      : 'border-slate-200/90 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-900">{idx.nome}</span>
                    <span className="text-[10px] font-mono text-slate-500">{idx.escala}</span>
                  </div>
                  <p className="text-[11px] text-slate-700 leading-snug">{idx.estrutura}</p>
                  <p className="text-[10px] text-slate-500 leading-snug">{idx.metodoCalculo}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ==================== CLP 2025 (6ª EDIÇÃO) — DADOS CONSOLIDADOS DE JOINVILLE ==================== */}
          <section
            aria-label="CLP 2025 6ª Edição Dados Consolidados Joinville"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {CLP_2025_JOINVILLE.titulo}
                  </h2>
                  <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono font-semibold rounded border border-teal-200 bg-teal-50 text-teal-900">
                    5º Índice de Referência · Modelo Joinville ({CLP_2025_JOINVILLE.ibge})
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {CLP_2025_JOINVILLE.totalIndicadores} indicadores ·{' '}
                  {CLP_2025_JOINVILLE.totalPilares} pilares · {CLP_2025_JOINVILLE.totalDimensoes}{' '}
                  dimensões · {CLP_2025_JOINVILLE.totalMunicipios} municípios ·{' '}
                  <span className="font-semibold text-slate-900">
                    Ranking Geral: {CLP_2025_JOINVILLE.geral.colocacao}º
                  </span>{' '}
                  (nota{' '}
                  {CLP_2025_JOINVILLE.geral.nota.toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  , Δ {CLP_2025_JOINVILLE.geral.delta})
                </p>
              </div>

              <div
                role="group"
                aria-label="Filtrar pilares do CLP 2025"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto"
              >
                <button
                  type="button"
                  onClick={() => setApenasPilaresClpCriticos(false)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    !apenasPilaresClpCriticos
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todos os 13 pilares
                </button>
                <button
                  type="button"
                  onClick={() => setApenasPilaresClpCriticos(true)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    apenasPilaresClpCriticos
                      ? 'bg-white text-rose-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Abaixo de 100º ({PILARES_CLP_2025_ABAIXO_100.length})
                </button>
              </div>
            </div>

            {/* 3 Dimensões + Faixa de Alerta dos 6 Pilares abaixo de 100º */}
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {CLP_2025_JOINVILLE.dimensoes.map((dim) => (
                  <div
                    key={dim.nome}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="text-[11px] text-slate-500">Dimensão</p>
                      <p className="font-semibold text-slate-900">{dim.nome}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="font-bold text-slate-900">{dim.colocacao}º</p>
                      <p className="text-[11px] text-slate-600">
                        {dim.nota.toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        <span className="text-rose-700">({dim.delta})</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2 text-[11px] text-rose-950 flex flex-wrap items-center gap-1.5">
                <span className="font-semibold">
                  Pilares abaixo da 100ª posição ({PILARES_CLP_2025_ABAIXO_100.length}):
                </span>
                {PILARES_CLP_2025_ABAIXO_100.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-rose-200 bg-white font-mono text-[10px] text-rose-900"
                  >
                    <span className="font-sans font-medium">{p.nome}</span>
                    <span className="font-bold">{p.colocacao}º</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Tabela compacta dos 13 pilares */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                    <th className="py-2 pl-4 pr-3">Pilar (CLP 2025)</th>
                    <th className="py-2 px-3 whitespace-nowrap">Dimensão</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Peso</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Ind.</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Nota</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Posição</th>
                    <th className="py-2 px-2 text-right whitespace-nowrap">Delta</th>
                    <th className="py-2 pl-3 pr-4 whitespace-nowrap">Pasta Principal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {(apenasPilaresClpCriticos
                    ? PILARES_CLP_2025_ABAIXO_100
                    : CLP_2025_JOINVILLE.pilares
                  ).map((pilar) => {
                    const ehSitec = pilar.pastaPrincipal.includes('SITEC');
                    return (
                      <tr
                        key={pilar.id}
                        className={
                          pilar.abaixoPosicao100
                            ? 'bg-rose-50/45 hover:bg-rose-50/80'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-2 pl-4 pr-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-slate-900">{pilar.nome}</span>
                            {pilar.abaixoPosicao100 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-200 bg-white text-rose-800 whitespace-nowrap">
                                &gt; 100º
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap text-slate-600">
                          {pilar.dimensao}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {pilar.pesoPct.toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          %
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                          {pilar.numIndicadores}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-900">
                          {pilar.nota.toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          <span
                            className={
                              pilar.abaixoPosicao100 ? 'text-rose-800' : 'text-slate-900'
                            }
                          >
                            {pilar.colocacao}º
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          <span
                            className={
                              pilar.delta > 0
                                ? 'text-emerald-700'
                                : pilar.delta < 0
                                  ? 'text-rose-700'
                                  : 'text-slate-500'
                            }
                          >
                            {pilar.delta > 0 ? `+${pilar.delta}` : pilar.delta}
                          </span>
                        </td>
                        <td className="py-2 pl-3 pr-4 whitespace-nowrap">
                          <span
                            className={`font-mono font-bold ${
                              ehSitec ? 'text-teal-800' : 'text-slate-900'
                            }`}
                          >
                            {pilar.pastaPrincipal}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* ==================== LACUNAS OPERACIONAIS (FEPESE × ÍNDICES — 3 ESTADOS & ALAVANCAGEM) ==================== */}
          <section
            aria-label="Lacunas Operacionais FEPESE versus Índices por Alavancagem"
            className="space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Priorização por Alavancagem &amp; Itens sem painel de acompanhamento
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {lacunasOperacionais.totais.totalAnalisado} indicadores de IPS 2026, CSC 2026,
                  IEGM e IDGM 2024 ordenados por maior retorno nos rankings ·{' '}
                  {lacunasOperacionais.fonteVinculos}
                </p>
              </div>
              {(filtroCoberturaLacuna !== 'TODOS' ||
                filtroIndiceLacuna !== 'TODOS' ||
                filtroPastaLacuna !== 'TODAS') && (
                <button
                  type="button"
                  onClick={() => {
                    setFiltroCoberturaLacuna('TODOS');
                    setFiltroIndiceLacuna('TODOS');
                    setFiltroPastaLacuna('TODAS');
                  }}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 self-start sm:self-auto"
                >
                  Limpar filtros de lacunas
                </button>
              )}
            </div>

            {/* KPIs dos 3 Estados Reais */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500">Total Analisado</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {lacunasOperacionais.totais.totalAnalisado}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  IPS 2026 + CSC 2026 + IEGM + IDGM 2024
                </p>
              </div>

              <div className="bg-white border border-emerald-200 rounded-xl p-4">
                <p className="text-xs font-medium text-emerald-800">Prontos</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700">
                  {lacunasOperacionais.totais.prontos}{' '}
                  <span className="text-sm font-semibold text-emerald-600">
                    ({lacunasOperacionais.totais.prontosPct.toLocaleString('pt-BR')}%)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Painel já entregue na FEPESE (Joinville 360)
                </p>
              </div>

              <div className="bg-white border border-amber-200 rounded-xl p-4">
                <p className="text-xs font-medium text-amber-800">
                  Mapeados em Backlog (FEPESE)
                </p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700">
                  {lacunasOperacionais.totais.backlogFepese}{' '}
                  <span className="text-sm font-semibold text-amber-600">
                    ({lacunasOperacionais.totais.backlogFepesePct.toLocaleString('pt-BR')}%)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Pergunta mapeada (banco/backlog), sem painel ainda
                </p>
              </div>

              <div className="bg-white border border-rose-200 rounded-xl p-4">
                <p className="text-xs font-medium text-rose-800">
                  Sem painel de acompanhamento
                </p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-700">
                  {lacunasOperacionais.totais.inexistentes}{' '}
                  <span className="text-sm font-semibold text-rose-600">
                    ({lacunasOperacionais.totais.inexistentesPct.toLocaleString('pt-BR')}%)
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Sem pergunta/painel na FEPESE · SITEC:{' '}
                  {lacunasOperacionais.sitecResumo?.inexistentes ?? 0}/
                  {lacunasOperacionais.sitecResumo?.total ?? 0}
                </p>
              </div>
            </div>

            {/* Resumo por Índice e por Pasta (3 Estados) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Por Índice */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    3 Estados por Índice
                  </h3>
                  <span className="text-[11px] text-slate-500">Clique para filtrar</span>
                </div>
                <div className="space-y-2.5">
                  {lacunasOperacionais.porIndice.map((grupo) => {
                    const ativo = filtroIndiceLacuna === grupo.chave;
                    return (
                      <button
                        key={grupo.chave}
                        type="button"
                        onClick={() =>
                          setFiltroIndiceLacuna(
                            ativo ? 'TODOS' : (grupo.chave as IndiceLacunaId)
                          )
                        }
                        className={`w-full text-left rounded-lg border px-3 py-2 transition-colors ${
                          ativo
                            ? 'border-teal-600 bg-teal-50/50'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">
                            {grupo.rotulo}{' '}
                            <span className="font-mono text-[11px] font-normal text-slate-400">
                              ({grupo.total})
                            </span>
                          </span>
                          <span className="font-mono tabular-nums text-[11px]">
                            <span className="font-semibold text-rose-700">
                              {grupo.inexistentes} ceg.
                            </span>
                            <span className="text-slate-300 mx-1">·</span>
                            <span className="font-semibold text-amber-700">
                              {grupo.backlogFepese} bkl.
                            </span>
                            <span className="text-slate-300 mx-1">·</span>
                            <span className="font-semibold text-emerald-700">
                              {grupo.prontos} pr.
                            </span>
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-rose-100 overflow-hidden flex">
                          <div
                            className="h-full bg-emerald-600"
                            style={{ width: `${grupo.prontosPct}%` }}
                          />
                          <div
                            className="h-full bg-amber-500"
                            style={{ width: `${grupo.backlogFepesePct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Por Pasta (destaque SITEC e Pastas em Cegueira) */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                    3 Estados por Pasta ({lacunasOperacionais.porPasta.length} Pastas)
                  </h3>
                  <span className="text-[11px] text-teal-800 font-medium">Clique para filtrar</span>
                </div>
                <div className="max-h-56 overflow-y-auto pr-1 space-y-1.5">
                  {lacunasOperacionais.porPasta.map((pasta) => {
                    const ativa = filtroPastaLacuna === pasta.chave;
                    const focoCegueira =
                      (PASTAS_DESTAQUE_CEGUEIRA as readonly string[]).includes(pasta.chave) &&
                      pasta.inexistentes > 0;
                    return (
                      <button
                        key={pasta.chave}
                        type="button"
                        onClick={() => setFiltroPastaLacuna(ativa ? 'TODAS' : pasta.chave)}
                        className={`w-full text-left flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                          ativa
                            ? 'border-teal-600 bg-teal-50/70'
                            : pasta.ehSitec
                              ? 'border-teal-300 bg-teal-50/40 hover:bg-teal-50'
                              : focoCegueira
                                ? 'border-rose-200/80 bg-rose-50/20 hover:bg-rose-50/50'
                                : 'border-slate-100 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-mono font-bold ${
                              pasta.ehSitec ? 'text-teal-900' : 'text-slate-900'
                            }`}
                          >
                            {pasta.rotulo}
                          </span>
                          {pasta.ehSitec ? (
                            <span className="rounded border border-teal-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                              Destaque
                            </span>
                          ) : (
                            focoCegueira && (
                              <span className="rounded border border-rose-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-rose-800">
                                Foco cegueira
                              </span>
                            )
                          )}
                          <span className="text-[11px] text-slate-400 font-mono">
                            ({pasta.total})
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] whitespace-nowrap shrink-0">
                          <span
                            className={
                              pasta.inexistentes > 0
                                ? 'font-semibold text-rose-700'
                                : 'text-slate-400'
                            }
                          >
                            {pasta.inexistentes} ceg.
                          </span>
                          <span className="text-slate-300 mx-1">·</span>
                          <span
                            className={
                              pasta.backlogFepese > 0
                                ? 'font-semibold text-amber-700'
                                : 'text-slate-400'
                            }
                          >
                            {pasta.backlogFepese} bkl.
                          </span>
                          <span className="text-slate-300 mx-1">·</span>
                          <span
                            className={
                              pasta.prontos > 0
                                ? 'font-semibold text-emerald-700'
                                : 'text-slate-400'
                            }
                          >
                            {pasta.prontos} pr.
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Filtros simples + Atalhos Pastas Prioritárias + Lista Agrupada por Pasta */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 space-y-2.5">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Filtrar por estado de cobertura FEPESE"
                      className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                    >
                      {(
                        [
                          ['TODOS', 'Todos'],
                          ['INEXISTENTE', 'Sem painel (Construir)'],
                          ['BACKLOG_FEPESE', 'Em Backlog (FEPESE)'],
                          ['PRONTO', 'Prontos'],
                        ] as const
                      ).map(([valor, rotulo]) => (
                        <button
                          key={valor}
                          type="button"
                          onClick={() => setFiltroCoberturaLacuna(valor)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            filtroCoberturaLacuna === valor
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {rotulo}
                        </button>
                      ))}
                    </div>

                    <select
                      aria-label="Filtrar lacunas por índice"
                      value={filtroIndiceLacuna}
                      onChange={(e) => setFiltroIndiceLacuna(e.target.value as FiltroIndiceLacuna)}
                      className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
                    >
                      <option value="TODOS">Todos os índices</option>
                      {lacunasOperacionais.porIndice.map((idx) => (
                        <option key={idx.chave} value={idx.chave}>
                          {idx.rotulo} ({idx.total})
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filtrar lacunas por pasta"
                      value={filtroPastaLacuna}
                      onChange={(e) => setFiltroPastaLacuna(e.target.value)}
                      className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
                    >
                      <option value="TODAS">Todas as Pastas</option>
                      {lacunasOperacionais.pastasDisponiveis.map((sigla) => (
                        <option key={sigla} value={sigla}>
                          {sigla}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Modo de exibição da lista de indicadores"
                      className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={() => setModoListaLacunas('ALAVANCAGEM')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                          modoListaLacunas === 'ALAVANCAGEM'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Maior Alavancagem
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoListaLacunas('POR_PASTA')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                          modoListaLacunas === 'POR_PASTA'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Agrupado por Pasta
                      </button>
                    </div>

                    <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
                      Exibindo {itensLacunaFiltrados.length} de{' '}
                      {lacunasOperacionais.totais.totalAnalisado}
                    </span>
                  </div>
                </div>

                {/* Atalhos rápidos para Pastas prioritárias em Cegueira Operacional */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-medium text-slate-500 mr-1">
                    Atalho Pastas críticas:
                  </span>
                  {PASTAS_DESTAQUE_CEGUEIRA.map((sigla) => {
                    const stats = lacunasOperacionais.porPasta.find((p) => p.chave === sigla);
                    const ativa = filtroPastaLacuna === sigla;
                    return (
                      <button
                        key={sigla}
                        type="button"
                        onClick={() => setFiltroPastaLacuna(ativa ? 'TODAS' : sigla)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono rounded-md border transition-colors ${
                          ativa
                            ? 'border-teal-600 bg-teal-700 text-white font-semibold'
                            : sigla === 'SITEC'
                              ? 'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100'
                              : 'border-rose-200 bg-rose-50/60 text-rose-900 hover:bg-rose-100/70'
                        }`}
                      >
                        <span className="font-bold">{sigla}</span>
                        {stats && (
                          <span className={ativa ? 'text-teal-100' : 'text-rose-700'}>
                            {stats.inexistentes}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {itensLacunaFiltrados.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-600">
                  Nenhum indicador encontrado para os filtros selecionados.
                </div>
              ) : modoListaLacunas === 'ALAVANCAGEM' ? (
                <div className="max-h-[560px] overflow-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-slate-50 border-b border-slate-200">
                      <tr className="text-xs font-medium text-slate-500">
                        <th className="py-2.5 pl-4 pr-2 whitespace-nowrap text-right">Score</th>
                        <th className="py-2.5 px-3">Indicador / Tema</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Pasta</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Sobreposição</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Estado FEPESE</th>
                        <th className="py-2.5 pl-3 pr-4">Contexto &amp; Retorno</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {itensLacunaFiltrados.map((item) => {
                        const ehSitec = item.pastaPrincipal === 'SITEC';
                        return (
                          <tr
                            key={item.id}
                            className={
                              ehSitec
                                ? 'bg-teal-50/30 hover:bg-teal-50/60'
                                : item.status === 'INEXISTENTE' &&
                                    item.alavancagem.scoreAlavancagem >= 75
                                  ? 'bg-rose-50/20 hover:bg-rose-50/45'
                                  : 'hover:bg-slate-50'
                            }
                          >
                            <td className="py-2.5 pl-4 pr-2 align-top text-right whitespace-nowrap">
                              <span
                                className={`inline-flex items-center justify-center min-w-[2.25rem] px-1.5 py-0.5 rounded font-mono font-bold tabular-nums text-xs border ${
                                  item.alavancagem.scoreAlavancagem >= 75
                                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                                    : item.alavancagem.scoreAlavancagem >= 50
                                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                                      : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                {item.alavancagem.scoreAlavancagem}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <p className="font-medium text-slate-900 leading-snug">{item.nome}</p>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                <span className="font-mono font-semibold text-slate-700">
                                  {item.indiceNome}
                                </span>{' '}
                                · {item.grupo}
                              </p>
                              {item.alavancagem.alertaInvestimento && (
                                <span className="mt-1 inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-200 bg-rose-50 text-rose-800">
                                  {item.alavancagem.alertaInvestimento}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                              <span
                                className={`font-mono font-bold ${
                                  ehSitec ? 'text-teal-800' : 'text-slate-900'
                                }`}
                              >
                                {item.pastaPrincipal}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                              <div className="flex flex-col items-start gap-1">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${classeTagSobreposicao(
                                    item.alavancagem.faixaSobreposicao
                                  )}`}
                                >
                                  {item.alavancagem.tagSobreposicao}
                                </span>
                                {item.alavancagem.alertaClp && (
                                  <span
                                    title={`CLP 2025: ${item.alavancagem.alertaClp.pilarNome} (${item.alavancagem.alertaClp.colocacao}º · +${item.alavancagem.alertaClp.bonusPontos} pts)`}
                                    className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-300 bg-rose-50 text-rose-900"
                                  >
                                    Alerta CLP
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 align-top whitespace-nowrap">
                              {item.status === 'PRONTO' ? (
                                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-emerald-200 bg-emerald-50 text-emerald-800">
                                  Pronto (FEPESE)
                                </span>
                              ) : item.status === 'BACKLOG_FEPESE' ? (
                                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-amber-300 bg-amber-50 text-amber-900">
                                  Mapeado · Backlog FEPESE
                                </span>
                              ) : (
                                <span
                                  title="Sem painel de acompanhamento (valor operacional null)"
                                  className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-rose-200 bg-rose-50 text-rose-800"
                                >
                                  Sem painel · Precisa construir
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pl-3 pr-4 align-top">
                              <p
                                className={`text-[11px] leading-relaxed ${
                                  item.status === 'BACKLOG_FEPESE'
                                    ? 'text-amber-900'
                                    : item.status === 'PRONTO'
                                      ? 'text-slate-700'
                                      : 'text-rose-900/80'
                                }`}
                              >
                                {item.notaCobertura}
                              </p>
                              <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                                Peso {item.alavancagem.pesoNivel} ({item.alavancagem.pesoValor}) ×{' '}
                                {item.alavancagem.qtdIndicesSobrepostos} í. ({item.alavancagem.indicesImpactados.join(', ')})
                                {item.alavancagem.alertaClp
                                  ? ` · +${item.alavancagem.bonusClp} pts CLP (${item.alavancagem.alertaClp.pilarNome} ${item.alavancagem.alertaClp.colocacao}º)`
                                  : ''}
                              </p>
                              <div className="mt-1.5">
                                <button
                                  type="button"
                                  onClick={() => abrirModalOkr(item)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-teal-800 bg-teal-50/70 hover:bg-teal-100 border border-teal-200 rounded transition-colors"
                                >
                                  <FileText className="w-3 h-3" />
                                  Gerar rascunho de OKR
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="max-h-[560px] overflow-y-auto divide-y divide-slate-200">
                  {gruposLacunasPorPasta.map((grupo) => (
                    <div key={grupo.pasta} className="bg-white">
                      {/* Cabeçalho da Pasta */}
                      <div
                        className={`sticky top-0 z-10 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                          grupo.ehSitec
                            ? 'bg-teal-50 border-teal-200'
                            : grupo.destaqueCegueira && grupo.inexistentes > 0
                              ? 'bg-rose-50/70 border-rose-200/80'
                              : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-xs font-mono font-bold ${
                              grupo.ehSitec ? 'text-teal-950' : 'text-slate-900'
                            }`}
                          >
                            Pasta {grupo.pasta}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border border-slate-200 bg-white text-slate-700">
                            Máx. alavancagem: {grupo.maiorAlavancagem}
                          </span>
                          {grupo.ehSitec ? (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-teal-300 bg-white text-teal-800">
                              Destaque · 0 perguntas FEPESE
                            </span>
                          ) : grupo.pasta === 'SES' && grupo.inexistentes > 0 ? (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-200 bg-white text-rose-800">
                              Lacunas de resultado (Mortalidade, Pré-natal, DCNT)
                            </span>
                          ) : (
                            grupo.destaqueCegueira &&
                            grupo.inexistentes > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-200 bg-white text-rose-800">
                                Prioritária sem painel
                              </span>
                            )
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                          <span
                            title="Indicadores sem painel de acompanhamento (null)"
                            className="font-semibold text-rose-700"
                          >
                            {grupo.inexistentes} sem painel
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-semibold text-amber-700">
                            {grupo.backlogFepese} backlog
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-semibold text-emerald-700">
                            {grupo.prontos} prontos
                          </span>
                          <span className="text-slate-400">({grupo.total})</span>
                        </div>
                      </div>

                      {/* Indicadores da Pasta (ordenados por maior alavancagem) */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {grupo.itens.map((item) => (
                              <tr
                                key={item.id}
                                className={
                                  item.status === 'INEXISTENTE'
                                    ? 'bg-rose-50/15 hover:bg-rose-50/40'
                                    : 'hover:bg-slate-50'
                                }
                              >
                                <td className="py-2.5 pl-4 pr-2 align-top text-right whitespace-nowrap w-14">
                                  <span className="inline-flex items-center justify-center min-w-[2.1rem] px-1.5 py-0.5 rounded font-mono font-bold tabular-nums text-[11px] border border-slate-200 bg-slate-50 text-slate-900">
                                    {item.alavancagem.scoreAlavancagem}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 align-top w-4/12">
                                  <p className="font-medium text-slate-900 leading-snug">
                                    {item.nome}
                                  </p>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    <span className="font-mono font-semibold text-slate-700">
                                      {item.indiceNome}
                                    </span>{' '}
                                    · {item.grupo}
                                  </p>
                                  {item.alavancagem.alertaInvestimento && (
                                    <span className="mt-1 inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-200 bg-rose-50 text-rose-800">
                                      {item.alavancagem.alertaInvestimento}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 align-top whitespace-nowrap w-36">
                                  <div className="flex flex-col items-start gap-1">
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${classeTagSobreposicao(
                                        item.alavancagem.faixaSobreposicao
                                      )}`}
                                    >
                                      {item.alavancagem.tagSobreposicao}
                                    </span>
                                    {item.alavancagem.alertaClp && (
                                      <span
                                        title={`CLP 2025: ${item.alavancagem.alertaClp.pilarNome} (${item.alavancagem.alertaClp.colocacao}º · +${item.alavancagem.alertaClp.bonusPontos} pts)`}
                                        className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-300 bg-rose-50 text-rose-900"
                                      >
                                        Alerta CLP
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 align-top whitespace-nowrap w-44">
                                  {item.status === 'PRONTO' ? (
                                    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-emerald-200 bg-emerald-50 text-emerald-800">
                                      Pronto (FEPESE)
                                    </span>
                                  ) : item.status === 'BACKLOG_FEPESE' ? (
                                    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-amber-300 bg-amber-50 text-amber-900">
                                      Mapeado · Backlog FEPESE
                                    </span>
                                  ) : (
                                    <span
                                      title="Sem painel de acompanhamento (valor operacional null)"
                                      className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-rose-200 bg-rose-50 text-rose-800"
                                    >
                                      Sem painel · Precisa construir
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 pl-3 pr-4 align-top">
                                  <p
                                    className={`text-[11px] leading-relaxed ${
                                      item.status === 'BACKLOG_FEPESE'
                                        ? 'text-amber-900'
                                        : item.status === 'PRONTO'
                                          ? 'text-slate-700'
                                          : 'text-rose-900/80'
                                    }`}
                                  >
                                    {item.notaCobertura}
                                  </p>
                                  {item.vinculos.length > 0 && (
                                    <ul className="mt-1 space-y-0.5">
                                      {item.vinculos.map((v) => (
                                        <li
                                          key={`${v.pasta_sigla}-${v.indicador_operacional}`}
                                          className="text-[10px] text-slate-500"
                                        >
                                          <span className="font-mono font-semibold text-slate-700">
                                            {v.pasta_sigla}
                                          </span>{' '}
                                          · {v.indicador_operacional} ({v.status_esteira})
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  <div className="mt-1.5">
                                    <button
                                      type="button"
                                      onClick={() => abrirModalOkr(item)}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-teal-800 bg-teal-50/70 hover:bg-teal-100 border border-teal-200 rounded transition-colors"
                                    >
                                      <FileText className="w-3 h-3" />
                                      Gerar rascunho de OKR
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Erro amigável da Matriz de Impacto */}
          {!loading && erroMatriz && (
            <section
              role="alert"
              className="bg-white border border-amber-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-start gap-4"
            >
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-2 flex-1">
                <h2 className="text-sm font-semibold text-slate-900">
                  Matriz de Impacto indisponível no momento
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">{erroMatriz}</p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => void carregarGovernanca()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Tentar novamente
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* KPIs da Matriz de Impacto */}
          {loading ? (
            <section
              aria-label="Carregando matriz de impacto"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
                >
                  <div className="h-3.5 w-32 bg-slate-200 rounded" />
                  <div className="h-7 w-20 bg-slate-200 rounded" />
                  <div className="h-3 w-44 bg-slate-100 rounded" />
                </div>
              ))}
            </section>
          ) : (
            matrizImpacto && (
              <section
                aria-label="Resumo de alavancas operacionais"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
              >
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Alavancas Mapeadas</p>
                  <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {matrizImpacto.totais.total_vinculos}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {matrizImpacto.totais.impacto_alto} Alto · {matrizImpacto.totais.impacto_medio}{' '}
                    Médio · {matrizImpacto.totais.impacto_baixo} Baixo
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">
                    Críticas para Destravar
                  </p>
                  <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-rose-700">
                    {matrizImpacto.totais.criticos_destravar}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Impacto Alto em Bloqueado ({matrizImpacto.totais.bloqueados}) ou Backlog (
                    {matrizImpacto.totais.backlog})
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Em QA ou Publicadas</p>
                  <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-teal-800">
                    {matrizImpacto.totais.qa + matrizImpacto.totais.publicados}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {matrizImpacto.totais.publicados} Publicadas · {matrizImpacto.totais.qa} em QA
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Maior Score de Prioridade</p>
                  <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {matrizImpacto.totais.maior_score_prioridade.toLocaleString('pt-BR', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Atraso relativo (%) × peso (escala 0–300)
                  </p>
                </div>
              </section>
            )
          )}

          {/* Filtros da Matriz de Impacto */}
          {!erroMatriz && (
            <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                {/* Filtro por Pasta */}
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="font-medium whitespace-nowrap">Pasta</span>
                  <select
                    aria-label="Filtrar alavancas por pasta"
                    value={filtroPastaImpacto}
                    onChange={(e) => setFiltroPastaImpacto(e.target.value)}
                    className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-600"
                  >
                    <option value="TODAS">Todas as pastas</option>
                    {pastasImpactoDisponiveis.map((sigla) => (
                      <option key={sigla} value={sigla}>
                        {sigla}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Filtro por Nível de Impacto */}
                <div
                  role="group"
                  aria-label="Filtrar por nível de impacto"
                  className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {(
                    [
                      ['TODOS', 'Impacto: Todos'],
                      ['ALTO', 'Alto (3)'],
                      ['MEDIO', 'Médio (2)'],
                      ['BAIXO', 'Baixo (1)'],
                    ] as const
                  ).map(([valor, rotulo]) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setFiltroNivelImpacto(valor)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        filtroNivelImpacto === valor
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filtro por Status da Esteira */}
              <div
                role="group"
                aria-label="Filtrar por status da esteira"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start xl:self-auto"
              >
                {(
                  [
                    ['TODOS', 'Esteira: Todos'],
                    ['Bloqueado', 'Bloqueado'],
                    ['Backlog', 'Backlog'],
                    ['QA', 'QA'],
                    ['Publicado', 'Publicado'],
                  ] as const
                ).map(([valor, rotulo]) => (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setFiltroStatusEsteira(valor)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filtroStatusEsteira === valor
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rotulo}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Tabela Principal: Alavancas Operacionais (Impacto no Ranking) */}
          {!erroMatriz && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Alavancas Operacionais (Impacto no Ranking)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    Ordenado do maior para o menor score de prioridade · Quais painéis operacionais
                    destravar primeiro para melhorar a posição de Joinville na faixa 500k–1M hab.
                  </p>
                </div>
                <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                  Exibindo {alavancasFiltradas.length} de{' '}
                  {matrizImpacto?.totais.total_vinculos ?? 0} alavancas
                </span>
              </div>

              {loading ? (
                <div className="divide-y divide-slate-100">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
                    >
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-64 bg-slate-200 rounded" />
                        <div className="h-3 w-44 bg-slate-100 rounded" />
                      </div>
                      <div className="h-4 w-20 bg-slate-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : alavancasFiltradas.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm font-medium text-slate-700">
                    Nenhuma alavanca operacional encontrada para os filtros selecionados.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFiltroPastaImpacto('TODAS');
                      setFiltroNivelImpacto('TODOS');
                      setFiltroStatusEsteira('TODOS');
                    }}
                    className="text-xs font-medium text-teal-700 hover:text-teal-800"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 pl-5 pr-3">Alavanca Operacional</th>
                        <th className="py-3 px-3">Pasta</th>
                        <th className="py-3 px-3">Esteira</th>
                        <th className="py-3 px-3">Indicador Estratégico · Ranking Joinville</th>
                        <th className="py-3 px-3">Impacto</th>
                        <th className="py-3 pl-3 pr-5 text-right">Score Prioridade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {alavancasFiltradas.map((item) => {
                        const statusCor =
                          item.status_esteira === 'Bloqueado'
                            ? 'text-rose-700 font-semibold'
                            : item.status_esteira === 'Backlog'
                            ? 'text-amber-700 font-semibold'
                            : item.status_esteira === 'QA'
                            ? 'text-slate-700 font-medium'
                            : 'text-teal-700 font-medium';

                        const impactoCor =
                          item.nivel_impacto === 'ALTO'
                            ? 'text-slate-900 font-semibold'
                            : item.nivel_impacto === 'MEDIO'
                            ? 'text-slate-700 font-medium'
                            : 'text-slate-500';

                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors ${
                              item.destaque_destravamento
                                ? 'bg-amber-50/50 hover:bg-amber-50/80'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3.5 pl-5 pr-3 align-top">
                              <p className="font-semibold text-slate-900 leading-snug">
                                {item.indicador_operacional}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {item.origem}
                                {item.destaque_destravamento && (
                                  <span className="text-rose-700 font-semibold">
                                    {' '}
                                    · Destravar primeiro (Alto impacto)
                                  </span>
                                )}
                              </p>
                            </td>

                            <td className="py-3.5 px-3 align-top whitespace-nowrap">
                              <p className="font-mono font-bold text-slate-900">
                                {item.pasta_sigla}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 max-w-[180px] truncate">
                                {item.pasta_nome}
                              </p>
                            </td>

                            <td className="py-3.5 px-3 align-top whitespace-nowrap">
                              <span className={statusCor}>{item.status_esteira}</span>
                            </td>

                            <td className="py-3.5 px-3 align-top">
                              <p className="font-medium text-slate-900 leading-snug">
                                {item.indicador_estrategico_nome}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                                {item.posicao_joinville !== null
                                  ? `${item.posicao_joinville}º / ${item.n_municipios_calculo}`
                                  : 'Posição pendente'}
                                {' · Joinville: '}
                                {formatarValorIndicador(
                                  item.valor_joinville,
                                  item.indicador_unidade
                                )}
                                {' · Média: '}
                                {formatarValorIndicador(item.media_faixa, item.indicador_unidade)}
                              </p>
                            </td>

                            <td className="py-3.5 px-3 align-top whitespace-nowrap tabular-nums">
                              <span className={impactoCor}>
                                {ROTULO_NIVEL_IMPACTO[item.nivel_impacto]}
                              </span>
                              <span className="text-slate-400"> · peso {item.peso_impacto}</span>
                            </td>

                            <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                              <p
                                className={`font-mono font-bold tabular-nums text-sm ${
                                  item.destaque_destravamento
                                    ? 'text-rose-700'
                                    : item.score_prioridade > 0
                                    ? 'text-slate-900'
                                    : 'text-teal-700'
                                }`}
                              >
                                {item.score_prioridade.toLocaleString('pt-BR', {
                                  minimumFractionDigits: 1,
                                  maximumFractionDigits: 1,
                                })}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                                {item.atraso_relativo_pct !== null
                                  ? `${item.atraso_relativo_pct.toLocaleString('pt-BR', {
                                      minimumFractionDigits: 1,
                                      maximumFractionDigits: 1,
                                    })}% atraso`
                                  : 'Sem amostra'}
                              </p>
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
        </div>
      )}

      {/* Modal compacto: Rascunho de OKR com Peso e Impacto no Ranking */}
      {okrModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="okr-modal-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setOkrModalItem(null)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                  Rascunho de OKR · Impacto no Ranking
                </p>
                <h2 id="okr-modal-titulo" className="text-sm font-bold text-slate-900 leading-snug">
                  {okrModalItem.nome}
                </h2>
                <p className="text-xs text-slate-600">
                  Pasta responsável:{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {okrModalItem.pastaPrincipal}
                  </span>{' '}
                  · {okrModalItem.indiceNome} ({okrModalItem.grupo})
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar modal de rascunho de OKR"
                onClick={() => setOkrModalItem(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Resumo de Score, Sobreposição e Status FEPESE */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-teal-200 bg-teal-50 font-mono font-bold text-teal-900 tabular-nums">
                  Alavancagem: {okrModalItem.alavancagem.scoreAlavancagem}/100
                </span>
                <span
                  className={`inline-flex items-center px-2 py-1 text-[11px] font-semibold rounded-md border ${classeTagSobreposicao(
                    okrModalItem.alavancagem.faixaSobreposicao
                  )}`}
                >
                  {okrModalItem.alavancagem.tagSobreposicao}
                </span>
                {okrModalItem.alavancagem.alertaClp && (
                  <span className="inline-flex items-center px-2 py-1 text-[11px] font-semibold rounded-md border border-rose-300 bg-rose-50 text-rose-900">
                    Alerta CLP · {okrModalItem.alavancagem.alertaClp.pilarNome} (
                    {okrModalItem.alavancagem.alertaClp.colocacao}º)
                  </span>
                )}
                {okrModalItem.status === 'PRONTO' ? (
                  <span className="inline-flex items-center px-2 py-1 text-[11px] font-semibold rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800">
                    PRONTO · Painel entregue FEPESE
                  </span>
                ) : okrModalItem.status === 'BACKLOG_FEPESE' ? (
                  <span className="inline-flex items-center px-2 py-1 text-[11px] font-semibold rounded-md border border-amber-300 bg-amber-50 text-amber-900">
                    BACKLOG_FEPESE · Mapeado sem painel
                  </span>
                ) : (
                  <span
                    title="Status técnico: INEXISTENTE (painel operacional = null)"
                    className="inline-flex items-center px-2 py-1 text-[11px] font-semibold rounded-md border border-rose-200 bg-rose-50 text-rose-800"
                  >
                    Sem painel de acompanhamento
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 leading-relaxed">
                <span className="font-semibold text-slate-800">Base do cálculo:</span> Peso{' '}
                {okrModalItem.alavancagem.pesoNivel} ({okrModalItem.alavancagem.pesoValor}) ×{' '}
                {okrModalItem.alavancagem.qtdIndicesSobrepostos} índice(s) (
                {okrModalItem.alavancagem.indicesImpactados.join(', ')})
                {okrModalItem.alavancagem.alertaClp
                  ? ` + Alerta CLP (+${okrModalItem.alavancagem.bonusClp} pts · ${okrModalItem.alavancagem.alertaClp.pilarNome} ${okrModalItem.alavancagem.alertaClp.colocacao}º)`
                  : ''}{' '}
                · {okrModalItem.notaCobertura}
              </p>

              {/* Campos editáveis do OKR */}
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-800">Objetivo (editável)</span>
                  <textarea
                    rows={2}
                    value={okrObjetivo}
                    onChange={(e) => setOkrObjetivo(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600 leading-relaxed"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-800">
                    KR1 — Entrega operacional / governança (editável)
                  </span>
                  <textarea
                    rows={2}
                    value={okrKr1}
                    onChange={(e) => setOkrKr1(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600 leading-relaxed"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-800">
                    KR2 — Meta / benchmark no ranking (editável)
                  </span>
                  <textarea
                    rows={2}
                    value={okrKr2}
                    onChange={(e) => setOkrKr2(e.target.value)}
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600 leading-relaxed"
                  />
                </label>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 space-y-2.5">
              {!podeEditar && <AcessoMetas />}
              <ErroAoSalvarMeta mensagem={okrErro} />
              {okrSalvoSucesso && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Check className="w-4 h-4 text-emerald-700" />
                    OKR salvo com sucesso na Pasta {okrModalItem.pastaPrincipal}!
                  </span>
                  {onNavigateOkrs && (
                    <button
                      type="button"
                      onClick={() => {
                        const sigla = okrModalItem.pastaPrincipal;
                        setOkrModalItem(null);
                        onNavigateOkrs(sigla);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-900 bg-white border border-emerald-300 hover:bg-emerald-100/60 rounded-md transition-colors"
                    >
                      Abrir aba OKRs
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={restaurarSugestaoOkr}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Restaurar sugestão padrão
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOkrModalItem(null)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={() => void copiarRascunhoOkr()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    {okrCopiado ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copiar texto
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void salvarRascunhoNaAbaOkrs()}
                    disabled={!okrObjetivo.trim() || okrSalvando}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    {okrSalvando ? 'Salvando…' : okrSalvoSucesso ? 'Salvar nova cópia' : 'Salvar na aba OKRs'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


