import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Edit3,
  ExternalLink,
  EyeOff,
  GitBranch,
  Landmark,
  Link2,
  MessageSquareText,
  Plus,
  Search,
  Share2,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { dadoCongelado } from '../data/dadosDesatualizados';
import { AcoesCongeladas, SeloDesatualizado } from '../components/dados/DadoDesatualizado';
import type { AbaPasta } from '../navegacao/rotas';
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import { LowPolyAssistant } from '../components/assistant/LowPolyAssistant';
import { Protecao } from '../components/Protecao';
import { PastaConsultorPanel } from '../components/governanca/PastaConsultorPanel';
import {
  IpaPendenteBadge,
  IpaScoreBadge,
} from '../components/governanca/IpaScoreBadge';
import {
  CONSULTORES_POR_PASTA,
  encontrarIpaItemParaIndicador,
} from '../data/consultores';
import {
  calcularLacunasOperacionais,
  getIndicadoresCoberturaPorPasta,
  type ItemCoberturaPastaDetalhe,
} from '../data/lacunasOperacionaisData';
import { COMPARATIVO_CLP_2026, COMPARATIVO_CSC_2026 } from '../data/comparativoIndicadores';
import { listarIndicadoresPropostaApi, type IndicadorParaProposta } from '../services/metasApi';
import { ComparativoIndicadoresPanel } from '../components/indices/ComparativoIndicadoresPanel';
import { DADOS_OFICIAIS_RECENTES } from '../data/dadosOficiaisRecentes';
import { contextoDaSugestao, contextoDoIndicador, medidoDaArvore } from '../components/metas/contextoMeta';
import { CasosEmGestao, PASTA_ARRECADACAO } from '../components/arrecadacao/CasosEmGestao';
import { ConfirmarMetas } from '../components/implantacao/ConfirmarMetas';
import { PainelCobrancas } from '../components/cobrancas/PainelCobrancas';
import { FormularioMeta, type FormularioMetaProps } from '../components/metas/FormularioMeta';
import { ResultadosMeta } from '../components/metas/ResultadosMeta';
import {
  OKRS_UPDATED_EVENT,
  OPERACIONAIS_UPDATED_EVENT,
  apagarOperacionalDoNavegador,
  atualizarOkr,
  mensagemDeErro,
  carregarOkrs,
  versoesDasMetas,
  carregarOperacionaisDerivados,
  criarCongressLinkVazio,
  enviarOperacionalDoNavegador,
  excluirOperacionalDerivado,
  listarOperacionaisDoNavegador,
  getPastaPorSigla,
  salvarOperacionalDerivado,
  type IndicadorOperacionalDerivado,
  type OkrSalvoPasta,
  type PeriodicidadeOperacional,
} from '../data/okrsLocalStore';
import { AcessoLeitura } from '../components/metas/AcessoLeitura';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../components/metas/AcessoMetas';
import {
  ResponsavelPrazo,
  descreverAlvo,
  formatarPrazo,
} from '../components/metas/CamposMeta';
import { resolverPerformanceComparativaJoinville } from '../data/performanceComparativa';
import { formatarNumeroPtBr } from '../data/indicesCatalogoHome';
import { nomeDePasta, type ApiPrefeitaSemaforoPasta } from '../services/api';
import {
  COR_TEXTO_SEMAFORO,
  REGRA_SEMAFORO,
  ROTULO_SITUACAO_PASTA,
  SUPERFICIE_SEMAFORO,
  carregarLeituraPastas,
} from '../utils/leituraPasta';
import { buscarAoConectar } from '../utils/buscarAoConectar';
import {
  OUVIDORIA_2025_RESUMO,
  getResumoOuvidoriaPorPasta,
} from '../data/ouvidoria2025Data';
import type {
  CongressLink,
  IpaQuadrant,
} from '../types/pastaConsultor';


export interface PastaDetailViewProps {
  pastaSigla: string;
  aba?: AbaPasta;
  onMudarAba: (aba: AbaPasta) => void;
  onVoltar: () => void;
  onNavigateOkrs?: (pastaSigla?: string) => void;
  onNavigateOuvidoria?: () => void;
  /** Abre um caso no módulo de Arrecadação. */
  onAbrirCaso?: (casoId: string) => void;
  breadcrumbPrefix?: string;
}

interface DrawerOperacional {
  indicadorId: string;
  indicadorNome: string;
  indiceNome: string;
}

function resolverQuadranteIpaCalibrado(
  item: ItemCoberturaPastaDetalhe,
  siglaPasta: string
): IpaQuadrant | 'PENDENTE' {
  const encontrado = encontrarIpaItemParaIndicador(siglaPasta, item.nome);
  if (!encontrado) return 'PENDENTE';
  if (encontrado.desempenho === null || encontrado.quadrante === 'CEGUEIRA') {
    return 'CEGUEIRA';
  }
  return encontrado.quadrante;
}

function isUrlSegura(url: string | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export const PastaDetailView: React.FC<PastaDetailViewProps> = ({
  pastaSigla,
  aba: abaAtiva = 'arvore',
  onMudarAba: setAbaAtiva,
  onVoltar,
  onNavigateOkrs,
  onNavigateOuvidoria,
  onAbrirCaso,
  breadcrumbPrefix = 'Pastas e metas',
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const siglaNorm = pastaSigla.trim().toUpperCase();
  const pastaInfo = useMemo(() => getPastaPorSigla(siglaNorm), [siglaNorm]);
  const consultorData = CONSULTORES_POR_PASTA[siglaNorm] ?? null;
  const ouvidoriaPasta = useMemo(() => getResumoOuvidoriaPorPasta(siglaNorm), [siglaNorm]);

  const [todosOkrs, setTodosOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrs());
  const [operacionaisDerivados, setOperacionaisDerivados] = useState<
    IndicadorOperacionalDerivado[]
  >(() => carregarOperacionaisDerivados());
  const [nosAbertos, setNosAbertos] = useState<Record<string, boolean>>({});
  const [fichaCopiadaId, setFichaCopiadaId] = useState<string | null>(null);

  // Filtros da Árvore Estratégica
  const [buscaArvore, setBuscaArvore] = useState('');
  const [filtroPapelArvore, setFiltroPapelArvore] = useState<'TODOS' | 'Titular' | 'Corresponsável'>(
    'TODOS'
  );
  const [filtroFepeseArvore, setFiltroFepeseArvore] = useState<
    'TODOS' | ItemCoberturaPastaDetalhe['status']
  >('TODOS');
  const [filtroIpaArvore, setFiltroIpaArvore] = useState<'TODOS' | IpaQuadrant | 'PENDENTE'>('TODOS');
  const [externosAberto, setExternosAberto] = useState(true);

  // Edição inline do vínculo Congress na aba 3
  const { podeEditar, conhecidas } = useEstadoMetas();
  const [salvandoMeta, setSalvandoMeta] = useState<boolean>(false);
  const [erroMeta, setErroMeta] = useState<string | null>(null);
  const [editandoCongressOkrId, setEditandoCongressOkrId] = useState<string | null>(null);
  const [versaoCongress, setVersaoCongress] = useState<number | null>(null);
  const [editCongressId, setEditCongressId] = useState('');
  const [editCongressUrl, setEditCongressUrl] = useState('');

  const [formulario, setFormulario] = useState<Omit<FormularioMetaProps, 'onFechar'> | null>(null);
  const [leitura, setLeitura] = useState<ApiPrefeitaSemaforoPasta | null>(null);
  const [indicadoresMedidos, setIndicadoresMedidos] = useState<IndicadorParaProposta[]>([]);
  const [operacionaisDoNavegador, setOperacionaisDoNavegador] = useState(
    listarOperacionaisDoNavegador
  );

  // Gaveta do indicador operacional
  const [drawerContexto, setDrawerContexto] = useState<DrawerOperacional | null>(null);
  const [nomeOperacionalInput, setNomeOperacionalInput] = useState('');
  const [unidadeOperacionalInput, setUnidadeOperacionalInput] = useState('%');
  const [periodicidadeOperacionalInput, setPeriodicidadeOperacionalInput] =
    useState<PeriodicidadeOperacional>('Mensal');
  const [baselineOperacionalInput, setBaselineOperacionalInput] = useState('');
  const [metaOperacionalInput, setMetaOperacionalInput] = useState('');

  useEffect(() => {
    const syncOkrs = () => setTodosOkrs(carregarOkrs());
    const syncOps = () => {
      setOperacionaisDerivados(carregarOperacionaisDerivados());
      setOperacionaisDoNavegador(listarOperacionaisDoNavegador());
    };
    window.addEventListener(OKRS_UPDATED_EVENT, syncOkrs);
    window.addEventListener(OPERACIONAIS_UPDATED_EVENT, syncOps);
    window.addEventListener('storage', syncOkrs);
    window.addEventListener('storage', syncOps);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, syncOkrs);
      window.removeEventListener(OPERACIONAIS_UPDATED_EVENT, syncOps);
      window.removeEventListener('storage', syncOkrs);
      window.removeEventListener('storage', syncOps);
    };
  }, []);

  useEffect(() => {
    setDrawerContexto(null);
    setFormulario(null);
    setNosAbertos({});
    setBuscaArvore('');
    setFiltroPapelArvore('TODOS');
    setFiltroFepeseArvore('TODOS');
    setFiltroIpaArvore('TODOS');
    setExternosAberto(true);
    setEditandoCongressOkrId(null);
  }, [siglaNorm]);

  useEffect(() => {
    if (!drawerContexto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerContexto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerContexto]);

  // A cor muda com prazo e situação das metas, então é relida quando alguma meta muda. O aviso de
  // atualização também sai quando as metas são só relidas: sem mudança, não há o que buscar.
  useEffect(() => {
    let ativo = true;
    let pedido = 0;
    let versoesLidas = versoesDasMetas();
    const ler = async (): Promise<boolean> => {
      const atual = ++pedido;
      const visao = await carregarLeituraPastas().catch(() => null);
      // Sem servidor, nenhuma cor é mostrada. Uma resposta antiga não cobre a mais nova.
      if (ativo && atual === pedido) {
        setLeitura(visao?.semaforo_pastas?.find((p) => p.sigla === siglaNorm) ?? null);
      }
      return visao !== null;
    };
    const aoMudarMetas = () => {
      const versoes = versoesDasMetas();
      if (versoes === versoesLidas) return;
      versoesLidas = versoes;
      void ler();
    };
    setLeitura(null);
    const parar = buscarAoConectar(ler);
    window.addEventListener(OKRS_UPDATED_EVENT, aoMudarMetas);
    return () => {
      ativo = false;
      parar();
      window.removeEventListener(OKRS_UPDATED_EVENT, aoMudarMetas);
    };
  }, [siglaNorm]);

  useEffect(() => {
    let ativo = true;
    setIndicadoresMedidos([]);
    listarIndicadoresPropostaApi(siglaNorm)
      .then((lista) => ativo && setIndicadoresMedidos(lista))
      .catch(() => undefined); // Sem a lista, a meta ainda pode ser escrita à mão.
    return () => {
      ativo = false;
    };
  }, [siglaNorm]);

  const [metaAberta, setMetaAberta] = useState<{ id: string } | null>(null);
  const abrirMeta = (id: string) => {
    setAbaAtiva('metas');
    setMetaAberta({ id });
  };
  // Só depois de a aba aparecer o cartão da meta existe.
  useEffect(() => {
    if (metaAberta) document.getElementById(`meta-${metaAberta.id}`)?.scrollIntoView({ block: 'start' });
  }, [metaAberta]);

  const lacunas = useMemo(() => calcularLacunasOperacionais(null), []);
  const coberturaPasta = useMemo(
    () => getIndicadoresCoberturaPorPasta(lacunas, siglaNorm),
    [lacunas, siglaNorm]
  );

  const comparativosDaPasta = useMemo(
    () =>
      [DADOS_OFICIAIS_RECENTES, COMPARATIVO_CLP_2026, COMPARATIVO_CSC_2026].filter((dados) =>
        dados.indicadores.some((indicador) => indicador.pasta === siglaNorm)
      ),
    [siglaNorm]
  );

  const okrsDaPasta = useMemo(
    () => todosOkrs.filter((o) => o.pastaSigla === siglaNorm),
    [todosOkrs, siglaNorm]
  );

  const totalVinculadosCongress = useMemo(
    () =>
      okrsDaPasta.filter(
        (o) =>
          o.congressLink &&
          o.congressLink.statusSincronizacao === 'vinculado' &&
          o.congressLink.congressProjetoId !== null
      ).length,
    [okrsDaPasta]
  );

  const itensArvoreFiltrados = useMemo(() => {
    const termo = buscaArvore.trim().toLowerCase();
    return coberturaPasta.itens.filter((item) => {
      if (filtroPapelArvore !== 'TODOS' && item.papelNaPasta !== filtroPapelArvore) {
        return false;
      }
      if (filtroFepeseArvore !== 'TODOS' && item.status !== filtroFepeseArvore) {
        return false;
      }
      if (filtroIpaArvore !== 'TODOS') {
        const quadrante = resolverQuadranteIpaCalibrado(item, siglaNorm);
        if (quadrante !== filtroIpaArvore) return false;
      }
      if (termo) {
        const texto =
          `${item.nome} ${item.grupo} ${item.indiceNome} ${item.notaCobertura} ${item.orgaoExterno ?? ''}`.toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [
    coberturaPasta.itens,
    buscaArvore,
    filtroPapelArvore,
    filtroFepeseArvore,
    filtroIpaArvore,
    siglaNorm,
  ]);

  // Agrupamento da árvore de 2 níveis por Índice -> Indicadores Estratégicos
  const gruposPorIndice = useMemo(() => {
    const mapa = new Map<string, ItemCoberturaPastaDetalhe[]>();
    for (const item of itensArvoreFiltrados) {
      const lista = mapa.get(item.indiceNome) ?? [];
      lista.push(item);
      mapa.set(item.indiceNome, lista);
    }
    return Array.from(mapa.entries()).map(([indiceNome, itens]) => ({
      indiceNome,
      itens,
      cegueira: itens.filter((i) => i.status === 'INEXISTENTE').length,
      backlog: itens.filter((i) => i.status === 'BACKLOG_FEPESE').length,
      prontos: itens.filter((i) => i.status === 'PRONTO').length,
    }));
  }, [itensArvoreFiltrados]);

  const abrirEdicaoCongressInline = (okr: OkrSalvoPasta) => {
    setErroMeta(null);
    setEditandoCongressOkrId(okr.id);
    setVersaoCongress(okr.versao ?? null);
    setEditCongressId(okr.congressLink?.congressProjetoId ?? '');
    setEditCongressUrl(okr.congressLink?.congressUrl ?? '');
  };

  const salvarEdicaoCongressInline = async (okr: OkrSalvoPasta) => {
    const idLimpo = editCongressId.trim();
    const urlLimpa = editCongressUrl.trim();
    const temVinculo = idLimpo.length > 0 || urlLimpa.length > 0;

    const novoLink: CongressLink = temVinculo
      ? {
          congressProjetoId: idLimpo.length > 0 ? idLimpo : null,
          congressUrl: urlLimpa.length > 0 ? urlLimpa : null,
          statusSincronizacao: idLimpo.length > 0 ? 'vinculado' : 'pendente_envio',
          ultimoSyncEm: okr.congressLink?.ultimoSyncEm ?? null,
          percentualExecucaoCongress: okr.congressLink?.percentualExecucaoCongress ?? null,
        }
      : criarCongressLinkVazio();

    setSalvandoMeta(true);
    setErroMeta(null);
    try {
      await atualizarOkr(okr.id, { congressLink: novoLink }, versaoCongress);
      setEditandoCongressOkrId(null);
    } catch (falha) {
      setErroMeta(mensagemDeErro(falha));
    } finally {
      setSalvandoMeta(false);
    }
  };

  const expandirOuRecolherTodos = () => {
    const todosIds = itensArvoreFiltrados.map((i) => i.id);
    const algumFechado = todosIds.some((id) => !nosAbertos[id]);
    if (algumFechado) {
      const next: Record<string, boolean> = {};
      for (const id of todosIds) next[id] = true;
      setNosAbertos(next);
    } else {
      setNosAbertos({});
    }
  };

  const abrirMetaDoIndicador = (item: ItemCoberturaPastaDetalhe) =>
    setFormulario({
      pastaSigla: siglaNorm,
      contexto: contextoDoIndicador(item, indicadoresMedidos),
    });

  const abrirNovaMeta = () => setFormulario({ pastaSigla: siglaNorm });

  const abrirDrawerOperacional = (item: ItemCoberturaPastaDetalhe) => {
    setDrawerContexto({
      indicadorId: item.id,
      indicadorNome: item.nome,
      indiceNome: item.indiceNome,
    });
    setNomeOperacionalInput('');
    setUnidadeOperacionalInput('%');
    setPeriodicidadeOperacionalInput('Mensal');
    setBaselineOperacionalInput('');
    setMetaOperacionalInput('');
    setErroMeta(null);
  };

  const handleSalvarOperacional = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerContexto || !nomeOperacionalInput.trim() || salvandoMeta) return;
    const { indicadorId, indicadorNome, indiceNome } = drawerContexto;
    setSalvandoMeta(true);
    setErroMeta(null);
    try {
      await salvarOperacionalDerivado({
        indicadorEstrategicoId: indicadorId,
        indicadorEstrategicoNome: indicadorNome,
        indiceOrigem: indiceNome,
        pastaSigla: siglaNorm,
        nome: nomeOperacionalInput,
        unidade: unidadeOperacionalInput,
        periodicidade: periodicidadeOperacionalInput,
        baseline: baselineOperacionalInput,
        meta: metaOperacionalInput,
      });
      setNosAbertos((prev) => ({ ...prev, [indicadorId]: true }));
      setDrawerContexto(null);
    } catch (falha) {
      setErroMeta(mensagemDeErro(falha));
    } finally {
      setSalvandoMeta(false);
    }
  };

  /** Envia, apaga ou exclui um indicador operacional e mostra a falha na tela. */
  const executarOperacional = async (operacao: () => Promise<void>) => {
    setErroMeta(null);
    try {
      await operacao();
    } catch (falha) {
      setErroMeta(mensagemDeErro(falha));
    }
  };

  const copiarFichaCongress = async (okr: OkrSalvoPasta) => {
    const linhas = [
      '=== FICHA DE ABERTURA DE PROJETO — CONGRESS (CITINSIGHT) ===',
      `Pasta: ${okr.pastaSigla} — ${nomeDePasta(okr.pastaNome)}`,
      `Ciclo: ${okr.cicloReferencia}`,
      `Responsável: ${okr.responsavel || 'não informado'}`,
      `Prazo: ${okr.prazo ? formatarPrazo(okr.prazo) : 'não informado'}`,
      `Índice: ${okr.indiceOrigem ?? (okr.indicesImpactados?.join(', ') || 'Não especificado')}`,
      `Indicador: ${okr.indicadorOrigem ?? 'Não especificado'}`,
      `Status Congress: ${
        okr.congressLink?.congressProjetoId
          ? `Vinculado (#${okr.congressLink.congressProjetoId})`
          : 'Não vinculado (aguardando cadastro)'
      }`,
      '',
      `Objetivo da meta: ${okr.objetivo}`,
      'Resultados esperados:',
      ...okr.krs.map(
        (kr, idx) =>
          `- Resultado ${idx + 1}: ${kr.descricao}${descreverAlvo(kr) ? ` (Alvo: ${descreverAlvo(kr)})` : ''}${
            kr.baselineTexto ? ` (Baseline: ${kr.baselineTexto})` : ' (Baseline: null)'
          }`
      ),
    ];
    const texto = linhas.join('\n');

    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const area = document.createElement('textarea');
      area.value = texto;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }

    setFichaCopiadaId(okr.id);
    window.setTimeout(() => setFichaCopiadaId(null), 2200);
  };

  const toggleNo = (id: string) => {
    setNosAbertos((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pendentesDoNavegador = operacionaisDoNavegador.filter((op) => op.pastaSigla === siglaNorm);

  const totalSemDadoFepese =
    consultorData?.coberturaFepese.semDado ?? coberturaPasta.inexistentes;
  const totalIndicadoresExibido =
    consultorData?.coberturaFepese.totalIndicadores ?? coberturaPasta.total;

  return (
    <div className="space-y-6">
      {/* Breadcrumb e Cabeçalho da Pasta */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={onVoltar}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-950 self-start focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{breadcrumbPrefix} /</span>
            <span className="font-mono font-bold text-slate-900">{siglaNorm}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {podeEditar && (
              <button
                type="button"
                onClick={abrirNovaMeta}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar meta da Pasta
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded border ${
                siglaNorm === 'SITEC'
                  ? 'border-teal-300 bg-teal-50 text-teal-900'
                  : 'border-slate-200 bg-slate-100 text-slate-800'
              }`}
            >
              {siglaNorm}
            </span>
            <span className="text-xs font-medium text-slate-500">
              Administração {pastaInfo.tipo === 'INDIRETA' ? 'Indireta' : 'Direta'}
            </span>
            {consultorData && (
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-900">
                Especialista de IA pronto
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {pastaInfo.nome}
          </h1>
          <p className="text-xs text-slate-600">
            Do índice ao indicador, do indicador à meta, e da meta ao projeto.
          </p>
        </div>

        {leitura && (
          <div className={`rounded-lg border p-3.5 ${SUPERFICIE_SEMAFORO[leitura.semaforo_status]}`}>
            <p className="text-xs text-slate-600" title={REGRA_SEMAFORO}>
              Situação da Pasta, a mesma que a prefeita vê:{' '}
              <span className={COR_TEXTO_SEMAFORO[leitura.semaforo_status]}>
                {ROTULO_SITUACAO_PASTA[leitura.semaforo_status]}
              </span>
            </p>
            <ul className="mt-1 text-sm text-slate-800 space-y-0.5">
              {leitura.semaforo_motivos.map((motivo) => (
                <li key={motivo}>{motivo}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 4 Contadores Rápidos */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">
              Indicadores sob Gestão da Pasta
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {totalIndicadoresExibido}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {coberturaPasta.qtdTitular} titular · {coberturaPasta.qtdCorresponsavel} corresp.
              {coberturaPasta.itensExternos.length > 0
                ? ` · ${coberturaPasta.itensExternos.length} externo(s) separado(s)`
                : ''}
            </p>
          </div>

          <div
            title="Indicadores sem painel operacional entregue na FEPESE (valor técnico: null)"
            className="rounded-lg border border-rose-200 bg-rose-50/50 p-3.5"
          >
            <p className="text-[11px] font-medium text-rose-800">
              Sem painel de acompanhamento
            </p>
            <p className="mt-1 text-xl font-bold text-rose-900 tabular-nums">
              {totalSemDadoFepese} / {totalIndicadoresExibido}
            </p>
            <p className="mt-0.5 text-[11px] text-rose-800/90">
              Aguardando painel na FEPESE
            </p>
          </div>

          <div className="rounded-lg border border-teal-200 bg-teal-50/45 p-3.5">
            <p className="text-[11px] font-medium text-teal-900">Metas ativas</p>
            <p className="mt-1 text-xl font-bold text-teal-950 tabular-nums">
              {conhecidas ? okrsDaPasta.length : '—'}
            </p>
            <p className="mt-0.5 text-[11px] text-teal-800">
              Vinculados à Pasta {siglaNorm}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Vinculados ao Congress</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {conhecidas ? `${totalVinculadosCongress} / ${okrsDaPasta.length}` : '—'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Projetos com ID Congress ativo
            </p>
          </div>
        </div>
        {/* Card compacto: Voz do Cidadão (Ouvidoria 2025) */}
        <div className="pt-1">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <MessageSquareText
                className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-slate-900">
                  Voz do Cidadão (Ouvidoria 2025)
                </p>
                {ouvidoriaPasta.volumePrimeiroDespacho !== null ? (
                  <p className="text-xs text-slate-600 tabular-nums">
                    <strong className="font-semibold text-slate-900">
                      {ouvidoriaPasta.volumePrimeiroDespacho.toLocaleString('pt-BR')} manifestações
                    </strong>{' '}
                    no 1º despacho (
                    {formatarNumeroPtBr(ouvidoriaPasta.percentualTotal, 2)}% das{' '}
                    {OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} da prefeitura ·{' '}
                    {ouvidoriaPasta.posicaoRankingPastas}º maior volume entre as Pastas)
                    {ouvidoriaPasta.elogios !== null
                      ? ` · ${ouvidoriaPasta.elogios.toLocaleString('pt-BR')} elogios (${formatarNumeroPtBr(ouvidoriaPasta.elogiosPct, 2)}%)`
                      : ''}
                    .
                  </p>
                ) : (
                  <p
                    title="Sem registro nominal separado no consolidado oficial da Ouvidoria 2025 (valor técnico: null)"
                    className="text-xs text-slate-600"
                  >
                    Sem registro nominal separado no relatório da Ouvidoria 2025 (
                    <code className="font-mono text-[11px]">null</code> — consolidado anual de{' '}
                    {OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} manifestações).
                  </p>
                )}
              </div>
            </div>

            {onNavigateOuvidoria && (
              <button
                type="button"
                onClick={onNavigateOuvidoria}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 hover:border-teal-400 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-auto focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <span>Ver análise da Ouvidoria →</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <Protecao parte="a confirmação das metas">
        <ConfirmarMetas pastaSigla={siglaNorm} onAbrirMeta={abrirMeta} />
      </Protecao>

      <Protecao parte="as cobranças">
        <PainelCobrancas papel="PASTA" pastaSigla={siglaNorm} onAbrirMeta={abrirMeta} />
      </Protecao>

      {siglaNorm === PASTA_ARRECADACAO && cidadeAtiva.codigoIbge && onAbrirCaso && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 empty:hidden">
          <Protecao parte="os casos de Arrecadação">
            <CasosEmGestao
              codigoIbge={cidadeAtiva.codigoIbge}
              papel="PASTA"
              onAbrirCaso={onAbrirCaso}
              onAbrirMeta={abrirMeta}
            />
          </Protecao>
        </div>
      )}

      {/* Aviso discreto de modelo-referência se cidade ativa != Joinville */}
      <AvisoModeloReferenciaBanner />

      {/* Assistente Especialista da Pasta (chips contextuais + histórico na sessão) */}
      <Protecao parte="o assistente">
        <LowPolyAssistant pastaSigla={siglaNorm} semaforo={leitura ? [leitura] : undefined} />
      </Protecao>

      {/* 3 Abas Internas */}
      <div
        role="tablist"
        aria-label={`Seções da Pasta ${siglaNorm}`}
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'arvore'}
          onClick={() => setAbaAtiva('arvore')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'arvore'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5 text-teal-700" />
          Indicadores ({coberturaPasta.total})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'comparar'}
          onClick={() => setAbaAtiva('comparar')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'comparar'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 text-teal-700" />
          Comparar com outras cidades
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'consultor'}
          onClick={() => setAbaAtiva('consultor')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'consultor'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-teal-700" />
          Especialista de IA
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'metas'}
          onClick={() => setAbaAtiva('metas')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'metas'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Target className="w-3.5 h-3.5 text-teal-700" />
          Metas e projetos ({conhecidas ? okrsDaPasta.length : '—'})
        </button>
      </div>

      {/* ABA 1: ÁRVORE ESTRATÉGICA (2 níveis) */}
      {abaAtiva === 'arvore' && (
        <section className="space-y-4">
          {!drawerContexto && <ErroAoSalvarMeta mensagem={erroMeta} />}
          {podeEditar && pendentesDoNavegador.length > 0 && (
            <div className="bg-white border border-amber-200 rounded-xl p-4 space-y-2 text-xs">
              <p className="font-semibold text-slate-900">
                Indicadores operacionais que estão só neste navegador
              </p>
              {pendentesDoNavegador.map((op) => (
                <div key={op.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-700">
                    {op.nome} ({op.indicadorEstrategicoNome})
                  </span>
                  <span className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void executarOperacional(() => enviarOperacionalDoNavegador(op.id))
                      }
                      className="px-2.5 py-1 font-semibold text-teal-900 border border-teal-300 hover:bg-teal-50 rounded-md"
                    >
                      Enviar ao servidor
                    </button>
                    <button
                      type="button"
                      onClick={() => apagarOperacionalDoNavegador(op.id)}
                      className="px-2.5 py-1 text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-md"
                    >
                      Apagar
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
          {coberturaPasta.itens.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={buscaArvore}
                  onChange={(e) => setBuscaArvore(e.target.value)}
                  placeholder="Buscar indicador, eixo ou índice na árvore..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar por papel da Pasta"
                  value={filtroPapelArvore}
                  onChange={(e) =>
                    setFiltroPapelArvore(
                      e.target.value as 'TODOS' | 'Titular' | 'Corresponsável'
                    )
                  }
                  className="px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none"
                >
                  <option value="TODOS">Papel: Todos</option>
                  <option value="Titular">Titular ({coberturaPasta.qtdTitular})</option>
                  <option value="Corresponsável">
                    Corresponsável ({coberturaPasta.qtdCorresponsavel})
                  </option>
                </select>

                <select
                  aria-label="Filtrar por cobertura FEPESE"
                  value={filtroFepeseArvore}
                  onChange={(e) =>
                    setFiltroFepeseArvore(
                      e.target.value as 'TODOS' | ItemCoberturaPastaDetalhe['status']
                    )
                  }
                  className="px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none"
                >
                  <option value="TODOS">Painéis: Todos</option>
                  <option value="INEXISTENTE">Sem painel de acompanhamento</option>
                  <option value="BACKLOG_FEPESE">Em fila (FEPESE)</option>
                  <option value="PRONTO">Prontos / Entregues</option>
                </select>

                <select
                  aria-label="Filtrar por importância e desempenho"
                  value={filtroIpaArvore}
                  onChange={(e) =>
                    setFiltroIpaArvore(e.target.value as 'TODOS' | IpaQuadrant | 'PENDENTE')
                  }
                  className="px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none"
                >
                  <option value="TODOS">Importância e desempenho: todos</option>
                  <option value="Q1">Q1 · Concentrar</option>
                  <option value="Q2">Q2 · Manter</option>
                  <option value="Q3">Q3 · Baixa Prio.</option>
                  <option value="CEGUEIRA">Sem painel / Sem dado</option>
                  <option value="PENDENTE">Ainda sem avaliação</option>
                </select>

                <button
                  type="button"
                  onClick={expandirOuRecolherTodos}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {itensArvoreFiltrados.some((i) => !nosAbertos[i.id])
                    ? 'Expandir todos'
                    : 'Recolher todos'}
                </button>

                <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                  {itensArvoreFiltrados.length}/{coberturaPasta.itens.length}
                </span>
              </div>
            </div>
          )}

          {coberturaPasta.itens.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
              <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
              <h2 className="text-sm font-semibold text-slate-900">
                Nenhum indicador estratégico de ranking vinculado diretamente à Pasta {siglaNorm}
              </h2>
              <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                Nenhum valor numérico foi estimado. Você ainda pode pactuar metas estruturantes ou
                internos clicando em <span className="font-semibold">+ Criar meta da Pasta</span>
                {podeEditar ? '.' : ', com o código de edição.'}
              </p>
            </div>
          ) : gruposPorIndice.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                Nenhum indicador corresponde aos filtros aplicados na árvore.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBuscaArvore('');
                  setFiltroPapelArvore('TODOS');
                  setFiltroFepeseArvore('TODOS');
                  setFiltroIpaArvore('TODOS');
                }}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline"
              >
                Limpar filtros
              </button>
            </div>
          ) : (
            gruposPorIndice.map((grupo) => (
              <div
                key={grupo.indiceNome}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-900">
                      {grupo.indiceNome}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      ({grupo.itens.length} indicador{grupo.itens.length === 1 ? '' : 'es'})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                    <span className="px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 font-medium">
                      Prontos: {grupo.prontos}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-900 font-medium">
                      Na fila: {grupo.backlog}
                    </span>
                    <span
                      title="Sem painel operacional entregue (status técnico: null)"
                      className="px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-800 font-medium"
                    >
                      Sem painel: {grupo.cegueira}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {grupo.itens.map((item) => {
                    const aberto = Boolean(nosAbertos[item.id]);
                    const ipaItem = encontrarIpaItemParaIndicador(siglaNorm, item.nome);
                    const performance = aberto
                      ? resolverPerformanceComparativaJoinville(item, siglaNorm)
                      : null;
                    const operacionaisDoNo = operacionaisDerivados.filter(
                      (op) =>
                        op.pastaSigla === siglaNorm && op.indicadorEstrategicoId === item.id
                    );
                    const okrsDoIndicador = okrsDaPasta.filter(
                      (o) =>
                        o.indicadorEstrategicoId === item.id ||
                        indicadoresMedidos.some(
                          (medido) =>
                            medido.id === o.indicadorEstrategicoId &&
                            medido.arvore?.includes(item.id)
                        ) ||
                        (o.indicadorOrigem &&
                          o.indicadorOrigem
                            .toLowerCase()
                            .includes(item.nome.toLowerCase().slice(0, 14)))
                    );

                    return (
                      <div key={item.id} className="p-4 space-y-3">
                        {/* Nível 1: Cabeçalho do Indicador Estratégico */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => toggleNo(item.id)}
                            aria-expanded={aberto}
                            className="flex items-start gap-2.5 text-left min-w-0 flex-1 group focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                          >
                            <span className="mt-0.5 text-slate-400 group-hover:text-teal-700 shrink-0">
                              {aberto ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </span>
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs sm:text-sm font-semibold text-slate-900 group-hover:text-teal-900">
                                  {item.nome}
                                </span>
                                {ipaItem ? (
                                  <IpaScoreBadge
                                    importancia={ipaItem.importancia}
                                    desempenho={ipaItem.desempenho}
                                    quadrante={ipaItem.quadrante}
                                  />
                                ) : (
                                  <IpaPendenteBadge />
                                )}
                                <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold rounded border border-teal-200 bg-teal-50 text-teal-900 tabular-nums">
                                  Impacto {item.alavancagem.scoreAlavancagem}/100
                                </span>
                                {item.alavancagem.alertaClp && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-300 bg-rose-50 text-rose-900">
                                    CLP {item.alavancagem.alertaClp.colocacao}º
                                  </span>
                                )}
                                {item.escopoCompetencia === 'COMPARTILHADA' && item.orgaoExterno && (
                                  <span
                                    title={`Indicador compartilhado com órgão externo: ${item.orgaoExterno}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded border border-amber-200 bg-amber-50 text-amber-900"
                                  >
                                    <Share2 className="w-3 h-3 shrink-0" />
                                    Compartilhado: {item.orgaoExterno}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {item.grupo} · Papel: {item.papelNaPasta} ·{' '}
                                {item.status === 'PRONTO'
                                  ? 'Painel FEPESE: Entregue'
                                  : item.status === 'BACKLOG_FEPESE'
                                    ? 'Painel FEPESE: Em fila'
                                    : 'Sem painel de acompanhamento'}
                                {operacionaisDoNo.length > 0
                                  ? ` · ${operacionaisDoNo.length} operacional(is) da Pasta`
                                  : ''}
                                {okrsDoIndicador.length > 0
                                  ? ` · ${okrsDoIndicador.length} meta(s)`
                                  : ''}
                              </p>
                            </div>
                          </button>

                          <div className="flex flex-wrap items-center gap-2 lg:justify-end pl-6 lg:pl-0">
                            <SeloDesatualizado chave={item.id} />
                            <AcoesCongeladas chave={item.id} />
                            {podeEditar && !dadoCongelado(item.id) && (
                              <button
                                type="button"
                                onClick={() => abrirMetaDoIndicador(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                              >
                                <Target className="w-3.5 h-3.5" />
                                {medidoDaArvore(item, indicadoresMedidos)
                                  ? 'Criar meta com a IA'
                                  : 'Criar meta'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Nível 2 (Oficial + Performance de Joinville) + Nível 3 (Operacionais + OKRs/Congress) */}
                        {aberto && performance && (
                          <div className="ml-6 pl-4 border-l-2 border-slate-200 space-y-3">
                            {/* Nível 2: Indicador Estratégico Oficial · Performance de Joinville */}
                            <div className="rounded-lg border border-slate-200 bg-slate-50/75 p-3.5 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                                  <BarChart3 className="w-3.5 h-3.5 text-teal-700" />
                                  Indicador Estratégico Oficial · Performance de Joinville
                                </span>
                                <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700">
                                  {performance.fonteIndice}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                                <div className="rounded-md border border-slate-200/90 bg-white p-2.5 space-y-0.5">
                                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                    Posição / Colocação oficial
                                  </p>
                                  <p className="font-semibold text-slate-900 tabular-nums leading-snug">
                                    {performance.posicaoOficial ?? 'null'}
                                  </p>
                                  {performance.deltaEdicaoAnterior && (
                                    <p className="text-[11px] font-mono text-slate-600 tabular-nums">
                                      {performance.deltaEdicaoAnterior}
                                    </p>
                                  )}
                                </div>

                                <div className="rounded-md border border-slate-200/90 bg-white p-2.5 space-y-0.5">
                                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                    Nota / Score oficial · Escopo
                                  </p>
                                  <p className="font-semibold text-slate-900 tabular-nums leading-snug">
                                    {performance.notaScoreOficial ?? 'null'}
                                  </p>
                                  <p className="text-[11px] text-slate-500 leading-snug">
                                    {performance.faixaEscopo}
                                  </p>
                                </div>

                                <div className="rounded-md border border-slate-200/90 bg-white p-2.5 space-y-0.5">
                                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                    Distância e referência
                                  </p>
                                  {performance.gapReferencia ? (
                                    <p className="text-[11px] font-medium text-slate-800 tabular-nums leading-snug">
                                      {performance.gapReferencia}
                                    </p>
                                  ) : (
                                    <p className="text-[11px] font-mono text-slate-500 leading-snug">
                                      Sem comparativo municipal disponível (null)
                                    </p>
                                  )}
                                </div>
                              </div>

                              {performance.clpVinculado && (
                                <div
                                  className={`rounded-md border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                                    performance.clpVinculado.abaixoPosicao100
                                      ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                                      : 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                                  }`}
                                >
                                  <span className="font-semibold">
                                    CLP 2026 · Pilar {performance.clpVinculado.nome}
                                  </span>
                                  <span className="font-mono tabular-nums">
                                    <strong>{performance.clpVinculado.colocacao}º</strong> · Nota{' '}
                                    {formatarNumeroPtBr(performance.clpVinculado.nota, 2)} · Δ{' '}
                                    {performance.clpVinculado.delta > 0
                                      ? `+${performance.clpVinculado.delta}`
                                      : performance.clpVinculado.delta}{' '}
                                    · Peso {formatarNumeroPtBr(performance.clpVinculado.pesoPct, 2)}%
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Nível 3: Indicadores Operacionais Vinculados (Nossos) + OKRs / Congress */}
                            <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                                  <Activity className="w-3.5 h-3.5 text-teal-700" />
                                  Indicadores Operacionais Vinculados (Nossos)
                                </span>
                                <AcoesCongeladas chave={item.id} />
                                {podeEditar && !dadoCongelado(item.id) && (
                                <button
                                  type="button"
                                  onClick={() => abrirDrawerOperacional(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Plus className="w-3 h-3" />
                                  Acompanhar um indicador operacional
                                </button>
                                )}
                              </div>

                              {/* Status FEPESE oficial */}
                              <div
                                className={`rounded-lg border p-3 text-xs space-y-1 ${
                                  item.status === 'PRONTO'
                                    ? 'border-emerald-200 bg-emerald-50/50'
                                    : item.status === 'BACKLOG_FEPESE'
                                      ? 'border-amber-200 bg-amber-50/50'
                                      : 'border-rose-200 bg-rose-50/45'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                                    {item.status === 'INEXISTENTE' && (
                                      <EyeOff className="w-3.5 h-3.5 text-rose-700" />
                                    )}
                                    Esteira FEPESE (Joinville 360)
                                  </span>
                                  <span
                                    title={
                                      item.status === 'INEXISTENTE'
                                        ? 'Status técnico: INEXISTENTE (operacional = null)'
                                        : item.status === 'BACKLOG_FEPESE'
                                          ? 'Status técnico: BACKLOG_FEPESE (painel = null)'
                                          : 'Status técnico: PRONTO'
                                    }
                                    className="font-mono text-[10px] font-bold px-2 py-0.5 rounded border bg-white border-slate-200 text-slate-700"
                                  >
                                    {item.status === 'PRONTO'
                                      ? 'Painel entregue'
                                      : item.status === 'BACKLOG_FEPESE'
                                        ? 'Em fila FEPESE'
                                        : 'Sem painel de acompanhamento'}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-700 leading-relaxed">
                                  {item.status === 'INEXISTENTE'
                                    ? `Status explícito: null — ${item.notaCobertura}. Nenhum valor operacional fictício preenchido.`
                                    : item.notaCobertura}
                                </p>
                              </div>

                              {/* Indicadores Operacionais derivados pela Pasta */}
                              {operacionaisDoNo.length > 0 ? (
                                <div className="space-y-2">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                    Indicadores Operacionais Escolhidos pela Pasta (
                                    {operacionaisDoNo.length})
                                  </p>
                                  {operacionaisDoNo.map((op) => (
                                    <div
                                      key={op.id}
                                      className="rounded-lg border border-teal-200 bg-teal-50/35 px-3 py-2.5 flex flex-wrap items-start justify-between gap-2 text-xs"
                                    >
                                      <div className="space-y-1 min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="font-semibold text-slate-900">
                                            {op.nome}
                                          </span>
                                          <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border border-teal-200 bg-white text-teal-800">
                                            {op.periodicidade}
                                          </span>
                                          <span className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-slate-200 bg-white text-slate-600">
                                            Unid.: {op.unidade}
                                          </span>
                                        </div>
                                        <p className="text-[11px] font-mono text-slate-600">
                                          Baseline: {op.baseline ?? 'null'} · Meta:{' '}
                                          {op.meta ?? 'null'}
                                        </p>
                                      </div>
                                      {podeEditar && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void executarOperacional(() =>
                                            excluirOperacionalDerivado(op.id)
                                          )
                                        }
                                        aria-label={`Remover indicador operacional ${op.nome}`}
                                        className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500">
                                  Nenhum indicador operacional customizado derivado pela Pasta{' '}
                                  {siglaNorm} para este nó ainda.
                                </p>
                              )}

                              {/* Cadeia OKR -> Congress para este nó */}
                              {okrsDoIndicador.length > 0 ? (
                                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                    Metas e projetos ligados ({okrsDoIndicador.length})
                                  </p>
                                  {okrsDoIndicador.map((okr) => (
                                    <div
                                      key={okr.id}
                                      className="rounded-lg border border-indigo-200/70 bg-indigo-50/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                    >
                                      <div className="min-w-0">
                                        <span className="font-semibold text-indigo-950">Meta: </span>
                                        <span className="text-slate-800">{okr.objetivo}</span>
                                        {okr.indicadorOperacionalNome && (
                                          <span className="block text-[10px] font-mono text-teal-800 mt-0.5">
                                            Operacional: {okr.indicadorOperacionalNome}
                                          </span>
                                        )}
                                      </div>
                                      <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-slate-200 bg-white text-slate-700 whitespace-nowrap">
                                        Congress:{' '}
                                        {okr.congressLink?.congressProjetoId
                                          ? `#${okr.congressLink.congressProjetoId}`
                                          : 'Não vinculado'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                                  Nenhuma meta ou projeto do Congress ligado a este indicador estratégico
                                  ainda.
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          {/* Bloco separado: Indicadores Fora do Controle Direto da Prefeitura (Atribuição Externa) */}
          {coberturaPasta.itensExternos.length > 0 && (
            <div className="bg-slate-50 border border-slate-300/90 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setExternosAberto((prev) => !prev)}
                aria-expanded={externosAberto}
                className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-100/80 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <span className="text-slate-500 shrink-0 mt-0.5 sm:mt-0">
                    {externosAberto ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                  <Landmark className="w-4 h-4 text-slate-600 shrink-0 mt-0.5 sm:mt-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-bold uppercase tracking-wide text-slate-800 block">
                      Fora do Controle Direto da Prefeitura · Atribuição Externa (
                      {coberturaPasta.itensExternos.length})
                    </span>
                    <span className="text-[11px] text-slate-600 block">
                      Separados dos indicadores sem painel de acompanhamento da Pasta {siglaNorm} — a gestão
                      direta compete ao órgão/poder externo indicado abaixo.
                    </span>
                  </div>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded border border-slate-300 bg-white text-slate-700 whitespace-nowrap">
                  Articulação / Monitoramento
                </span>
              </button>

              {externosAberto && (
                <div className="divide-y divide-slate-200/80 border-t border-slate-200 bg-white">
                  {coberturaPasta.itensExternos.map((ext) => (
                    <div
                      key={ext.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-semibold text-slate-900">
                            {ext.nome}
                          </span>
                          <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border border-slate-200 bg-slate-100 text-slate-700">
                            {ext.indiceNome}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {ext.grupo} · Interface municipal ({ext.papelNaPasta}): {siglaNorm}
                        </p>
                      </div>

                      <div className="shrink-0">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-300 bg-slate-100 text-slate-800">
                          <Landmark className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                          <span>Atribuição: {ext.orgaoExterno ?? 'Órgão Externo'}</span>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {abaAtiva === 'comparar' && (
        <div className="space-y-4">
          {comparativosDaPasta.length === 0 && (
            <p className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-700">
              O CLP 2026 e o CSC 2026 não têm indicadores ligados à Pasta {siglaNorm}.
            </p>
          )}
          {comparativosDaPasta.map((dados) => (
            <ComparativoIndicadoresPanel
              key={`${dados.indice}-${siglaNorm}`}
              dados={dados}
              pastaFixa={siglaNorm}
              titulo={
                dados === DADOS_OFICIAIS_RECENTES ? 'Dados oficiais mais novos que os dos índices' : undefined
              }
              descricao={
                dados === DADOS_OFICIAIS_RECENTES
                  ? 'Vêm direto das bases oficiais. O mesmo assunto pode aparecer nas tabelas abaixo com o ano que o índice usou.'
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {/* ABA 2: CONSULTOR IPA & BENCHMARKING */}
      {abaAtiva === 'consultor' &&
        (consultorData ? (
          <Protecao parte="o consultor da Pasta">
            <PastaConsultorPanel
              data={consultorData}
              municipioReferencia={cidadeAtiva.nome}
              ocultarAvisoCidadeReferencia
              onUsarOkr={(okr) =>
                setFormulario({ pastaSigla: siglaNorm, contexto: contextoDaSugestao(okr) })
              }
            />
          </Protecao>
        ) : (
          <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2.5">
            <Compass className="w-8 h-8 text-slate-300 mx-auto" />
            <h2 className="text-sm font-semibold text-slate-900">
              O consultor da Pasta {siglaNorm} ainda não foi preparado
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Por enquanto, veja a comparação com outras cidades e crie as metas à mão.
            </p>
          </section>
        ))}

      {/* ABA 3: OKRs & PROJETOS (CONGRESS) */}
      {abaAtiva === 'metas' && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Metas da Pasta {siglaNorm} &amp; Vínculo Congress (Fase 1)
              </h2>
              <p className="text-xs text-slate-600">
                Gere a ficha estruturada para abertura no Congress ou vincule o ID do projeto para
                fechar a rastreabilidade ponta a ponta.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onNavigateOkrs && (
                <button
                  type="button"
                  onClick={() => onNavigateOkrs(siglaNorm)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  Abrir Metas e projetos
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {podeEditar && (
                <button
                  type="button"
                  onClick={abrirNovaMeta}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar meta
                </button>
              )}
            </div>
          </div>

          <AcessoLeitura />
          {!podeEditar && <AcessoMetas />}

          {!conhecidas ? null : okrsDaPasta.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <Target className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Nenhuma meta cadastrada para a Pasta {siglaNorm}
                </h3>
                <p className="text-xs text-slate-600">
                  {podeEditar
                    ? 'Crie uma meta na aba Indicadores da Pasta ou clicando no botão abaixo.'
                    : 'Para criar o primeiro, informe o código de edição acima.'}
                </p>
              </div>
              {podeEditar && (
                <button
                  type="button"
                  onClick={abrirNovaMeta}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar a primeira meta da Pasta {siglaNorm}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {okrsDaPasta.map((okr) => {
                const congress = okr.congressLink ?? criarCongressLinkVazio();
                const vinculado =
                  congress.statusSincronizacao === 'vinculado' &&
                  congress.congressProjetoId !== null;
                const copiada = fichaCopiadaId === okr.id;

                return (
                  <article
                    key={okr.id}
                    id={`meta-${okr.id}`}
                    className="scroll-mt-20 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded border border-slate-200 bg-slate-100 text-slate-800">
                            {okr.cicloReferencia}
                          </span>
                          {vinculado ? (
                            isUrlSegura(congress.congressUrl) ? (
                              <a
                                href={congress.congressUrl!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100 transition-colors"
                              >
                                <Link2 className="w-3 h-3" />
                                Congress #{congress.congressProjetoId}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-indigo-200 bg-indigo-50 text-indigo-900">
                                <Link2 className="w-3 h-3" />
                                Congress #{congress.congressProjetoId}
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-600">
                              Congress: Não vinculado
                            </span>
                          )}
                          {congress.percentualExecucaoCongress !== null && (
                            <span className="text-[11px] font-mono text-indigo-800 tabular-nums">
                              Exec. Congress: {congress.percentualExecucaoCongress}%
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                          {okr.objetivo}
                        </h3>

                        <ResponsavelPrazo okr={okr} />

                        {(okr.indiceOrigem || okr.indicadorOrigem) && (
                          <p className="text-xs text-slate-500">
                            {okr.indiceOrigem ? `${okr.indiceOrigem} · ` : ''}
                            {okr.indicadorOrigem ?? ''}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                        {podeEditar && okr.versao && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormulario({ pastaSigla: siglaNorm, okr })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar meta
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            editandoCongressOkrId === okr.id
                              ? setEditandoCongressOkrId(null)
                              : abrirEdicaoCongressInline(okr)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {vinculado ? 'Editar Congress' : 'Vincular Congress'}
                        </button>

                        <button
                          type="button"
                          onClick={() => void copiarFichaCongress(okr)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          {copiada ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                              Ficha copiada!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copiar Ficha para o Congress
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {editandoCongressOkrId === okr.id && (
                      <div className="rounded-lg border border-indigo-200 bg-indigo-50/45 p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-indigo-950">
                            Vínculo Congress (Fase 1) — vazio salva <code className="font-mono">null</code>
                          </p>
                          <button
                            type="button"
                            onClick={() => setEditandoCongressOkrId(null)}
                            className="text-slate-400 hover:text-slate-700"
                            aria-label="Cancelar edição do vínculo Congress"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <label className="block space-y-1">
                            <span className="text-[11px] font-semibold text-slate-700">
                              ID do Projeto no Congress
                            </span>
                            <input
                              type="text"
                              value={editCongressId}
                              onChange={(e) => setEditCongressId(e.target.value)}
                              placeholder="Ex: PRJ-2026-042"
                              className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-indigo-600"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] font-semibold text-slate-700">
                              Link do Projeto (URL)
                            </span>
                            <input
                              type="url"
                              value={editCongressUrl}
                              onChange={(e) => setEditCongressUrl(e.target.value)}
                              placeholder="https://congress..."
                              className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-indigo-600"
                            />
                          </label>
                        </div>
                        {!podeEditar && <AcessoMetas />}
                        <ErroAoSalvarMeta mensagem={erroMeta} />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditandoCongressOkrId(null)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={salvandoMeta}
                            onClick={() => void salvarEdicaoCongressInline(okr)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-md"
                          >
                            Salvar vínculo
                          </button>
                        </div>
                      </div>
                    )}

                    <ResultadosMeta okr={okr} editavel={podeEditar && Boolean(okr.versao)} />
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {formulario && (
        <FormularioMeta
          {...formulario}
          pastaFixa
          onFechar={() => setFormulario(null)}
          onSalvo={() => setAbaAtiva('metas')}
        />
      )}

      {drawerContexto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-operacional-titulo"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
          onClick={() => setDrawerContexto(null)}
        >
          <form
            onSubmit={(e) => void handleSalvarOperacional(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                  Indicador operacional
                </p>
                <h2
                  id="drawer-operacional-titulo"
                  className="text-base font-bold text-slate-900"
                >
                  Pasta {siglaNorm} — {pastaInfo.nome}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar gaveta"
                onClick={() => setDrawerContexto(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <p className="rounded-lg border border-teal-200 bg-teal-50/45 p-3 text-xs text-teal-950">
                Ajuda a mover: <strong>{drawerContexto.indicadorNome}</strong> (
                {drawerContexto.indiceNome})
              </p>

              {/* Derivação de Indicador Operacional escolhido pela Pasta (Nível 3) */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-900">
                    O que a equipe vai acompanhar
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Uma medida do dia a dia da Pasta. Fica gravada para todos os computadores.
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Nome do Indicador Operacional
                  </span>
                  <input
                    type="text"
                    value={nomeOperacionalInput}
                    onChange={(e) => setNomeOperacionalInput(e.target.value)}
                    placeholder="Ex.: Tempo médio de fila na regulação / Taxa de reciclagem mensal"
                    className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">Unidade</span>
                    <input
                      type="text"
                      value={unidadeOperacionalInput}
                      onChange={(e) => setUnidadeOperacionalInput(e.target.value)}
                      placeholder="%, dias, unid., t/mês"
                      className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">Periodicidade</span>
                    <select
                      value={periodicidadeOperacionalInput}
                      onChange={(e) =>
                        setPeriodicidadeOperacionalInput(
                          e.target.value as PeriodicidadeOperacional
                        )
                      }
                      className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    >
                      <option value="Semanal">Semanal</option>
                      <option value="Quinzenal">Quinzenal</option>
                      <option value="Mensal">Mensal</option>
                      <option value="Trimestral">Trimestral</option>
                      <option value="Anual">Anual</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Valor hoje (opcional)
                    </span>
                    <input
                      type="text"
                      value={baselineOperacionalInput}
                      onChange={(e) => setBaselineOperacionalInput(e.target.value)}
                      placeholder="Ex.: 120 vagas"
                      className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Aonde quer chegar (opcional)
                    </span>
                    <input
                      type="text"
                      value={metaOperacionalInput}
                      onChange={(e) => setMetaOperacionalInput(e.target.value)}
                      placeholder="Ex.: 200 vagas até dezembro"
                      className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </label>
                </div>
              </div>

            </div>

            <div className="px-5 pb-3 space-y-2 empty:hidden">
              <ErroAoSalvarMeta mensagem={erroMeta} />
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDrawerContexto(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoMeta || !nomeOperacionalInput.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                {salvandoMeta ? 'Salvando…' : 'Salvar indicador'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
