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
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import { LowPolyAssistant } from '../components/assistant/LowPolyAssistant';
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
import { gerarRascunhoOkrIndicador } from '../data/pesosIndicesData';
import {
  OKRS_UPDATED_EVENT,
  OPERACIONAIS_UPDATED_EVENT,
  atualizarOkr,
  calcularProgressoOkr,
  cicloPadrao,
  mensagemDeErro,
  carregarOkrs,
  carregarOperacionaisDerivados,
  criarCongressLinkVazio,
  excluirOperacionalDerivado,
  getPastaPorSigla,
  salvarOkr,
  salvarOperacionalDerivado,
  type IndicadorOperacionalDerivado,
  type OkrSalvoPasta,
  type PeriodicidadeOperacional,
} from '../data/okrsLocalStore';
import { AcessoLeitura } from '../components/metas/AcessoLeitura';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../components/metas/AcessoMetas';
import {
  CamposAlvo,
  CamposResponsavelPrazo,
  ResponsavelPrazo,
  descreverAlvo,
  formatarPrazo,
  lerNumeroPtBr,
} from '../components/metas/CamposMeta';
import { resolverPerformanceComparativaJoinville } from '../data/performanceComparativa';
import { formatarNumeroPtBr } from '../data/indicesCatalogoHome';
import {
  OUVIDORIA_2025_RESUMO,
  getResumoOuvidoriaPorPasta,
} from '../data/ouvidoria2025Data';
import type {
  CongressLink,
  IpaQuadrant,
  OkrSugerido,
} from '../types/pastaConsultor';

type AbaDetalhePasta = 'ARVORE' | 'CONSULTOR' | 'OKRS_CONGRESS';

export interface PastaDetailViewProps {
  pastaSigla: string;
  onVoltar: () => void;
  onNavigateOkrs?: (pastaSigla?: string) => void;
  onNavigateOuvidoria?: () => void;
  breadcrumbPrefix?: string;
}

interface DrawerContextoOkr {
  indicadorId: string | null;
  indiceNome: string;
  indicadorNome: string;
  statusFepese: ItemCoberturaPastaDetalhe['status'] | null;
  notaOperacional: string | null;
  scoreAlavancagem?: number;
  indicesImpactados?: string[];
  alertaClpPilar?: string;
}

interface KrDraft {
  id: string;
  descricao: string;
  baseline: string;
  valorAlvo?: string;
  unidadeAlvo?: string;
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
  onVoltar,
  onNavigateOkrs,
  onNavigateOuvidoria,
  breadcrumbPrefix = 'Governança / Pastas',
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const siglaNorm = pastaSigla.trim().toUpperCase();
  const pastaInfo = useMemo(() => getPastaPorSigla(siglaNorm), [siglaNorm]);
  const consultorData = CONSULTORES_POR_PASTA[siglaNorm] ?? null;
  const ouvidoriaPasta = useMemo(() => getResumoOuvidoriaPorPasta(siglaNorm), [siglaNorm]);

  const [abaAtiva, setAbaAtiva] = useState<AbaDetalhePasta>('ARVORE');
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

  // Estado da Gaveta lateral (+ Derivar Indicador Operacional / OKR)
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [drawerContexto, setDrawerContexto] = useState<DrawerContextoOkr | null>(null);
  const [nomeOperacionalInput, setNomeOperacionalInput] = useState('');
  const [unidadeOperacionalInput, setUnidadeOperacionalInput] = useState('%');
  const [periodicidadeOperacionalInput, setPeriodicidadeOperacionalInput] =
    useState<PeriodicidadeOperacional>('Mensal');
  const [baselineOperacionalInput, setBaselineOperacionalInput] = useState('');
  const [metaOperacionalInput, setMetaOperacionalInput] = useState('');
  const [objetivoInput, setObjetivoInput] = useState('');
  const [cicloInput, setCicloInput] = useState(() => cicloPadrao());
  const [responsavelInput, setResponsavelInput] = useState('');
  const [prazoInput, setPrazoInput] = useState('');
  const [krsInput, setKrsInput] = useState<KrDraft[]>([
    { id: 'kr-1', descricao: '', baseline: '' },
    { id: 'kr-2', descricao: '', baseline: '' },
  ]);
  const [congressProjetoIdInput, setCongressProjetoIdInput] = useState('');
  const [congressUrlInput, setCongressUrlInput] = useState('');

  useEffect(() => {
    const syncOkrs = () => setTodosOkrs(carregarOkrs());
    const syncOps = () => setOperacionaisDerivados(carregarOperacionaisDerivados());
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
    setAbaAtiva('ARVORE');
    setDrawerAberto(false);
    setNosAbertos({});
    setBuscaArvore('');
    setFiltroPapelArvore('TODOS');
    setFiltroFepeseArvore('TODOS');
    setFiltroIpaArvore('TODOS');
    setExternosAberto(true);
    setEditandoCongressOkrId(null);
  }, [siglaNorm]);

  useEffect(() => {
    if (!drawerAberto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerAberto(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerAberto]);

  const lacunas = useMemo(() => calcularLacunasOperacionais(null), []);
  const coberturaPasta = useMemo(
    () => getIndicadoresCoberturaPorPasta(lacunas, siglaNorm),
    [lacunas, siglaNorm]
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

  const abrirDrawerParaIndicador = (item: ItemCoberturaPastaDetalhe) => {
    const rascunho = gerarRascunhoOkrIndicador(item);
    setDrawerContexto({
      indicadorId: item.id,
      indiceNome: item.indiceNome,
      indicadorNome: item.nome,
      statusFepese: item.status,
      notaOperacional: item.notaCobertura,
      scoreAlavancagem: item.alavancagem.scoreAlavancagem,
      indicesImpactados: item.alavancagem.indicesImpactados,
      alertaClpPilar: item.alavancagem.alertaClp
        ? `${item.alavancagem.alertaClp.pilarNome} (${item.alavancagem.alertaClp.colocacao}º)`
        : undefined,
    });
    setNomeOperacionalInput('');
    setUnidadeOperacionalInput('%');
    setPeriodicidadeOperacionalInput('Mensal');
    setBaselineOperacionalInput('');
    setMetaOperacionalInput('');
    // Quem só consulta define apenas o indicador operacional.
    setObjetivoInput(podeEditar ? rascunho.objetivo : '');
    setCicloInput(cicloPadrao());
    setResponsavelInput('');
    setPrazoInput('');
    setKrsInput([
      { id: 'kr-1', descricao: rascunho.kr1, baseline: '' },
      { id: 'kr-2', descricao: rascunho.kr2, baseline: '' },
    ]);
    setCongressProjetoIdInput('');
    setCongressUrlInput('');
    setErroMeta(null);
    setDrawerAberto(true);
  };

  const abrirDrawerNovoManual = () => {
    setDrawerContexto({
      indicadorId: null,
      indiceNome: 'Multi-índices',
      indicadorNome: `Iniciativa estratégica da Pasta ${siglaNorm}`,
      statusFepese: null,
      notaOperacional: null,
    });
    setNomeOperacionalInput('');
    setUnidadeOperacionalInput('%');
    setPeriodicidadeOperacionalInput('Mensal');
    setBaselineOperacionalInput('');
    setMetaOperacionalInput('');
    setObjetivoInput('');
    setCicloInput(cicloPadrao());
    setResponsavelInput('');
    setPrazoInput('');
    setKrsInput([
      { id: 'kr-1', descricao: '', baseline: '' },
      { id: 'kr-2', descricao: '', baseline: '' },
    ]);
    setCongressProjetoIdInput('');
    setCongressUrlInput('');
    setErroMeta(null);
    setDrawerAberto(true);
  };

  const handleSalvarOkrDrawer = async (e: React.FormEvent) => {
    e.preventDefault();
    const temObjetivo = objetivoInput.trim().length > 0;
    const temOperacional = nomeOperacionalInput.trim().length > 0;
    if ((!temObjetivo && !temOperacional) || salvandoMeta) return;

    const idLimpo = congressProjetoIdInput.trim();
    const urlLimpa = congressUrlInput.trim();
    const temVinculoCongress = idLimpo.length > 0 || urlLimpa.length > 0;

    const congressLink: CongressLink = temVinculoCongress
      ? {
          congressProjetoId: idLimpo.length > 0 ? idLimpo : null,
          congressUrl: urlLimpa.length > 0 ? urlLimpa : null,
          statusSincronizacao: idLimpo.length > 0 ? 'vinculado' : 'pendente_envio',
          ultimoSyncEm: null,
          percentualExecucaoCongress: null,
        }
      : criarCongressLinkVazio();

    let okrCriadoId: string | null = null;

    if (temObjetivo) {
      setSalvandoMeta(true);
      setErroMeta(null);
      try {
        const novoOkr = await salvarOkr({
          pastaSigla: siglaNorm,
          objetivo: objetivoInput.trim(),
          cicloReferencia: cicloInput.trim() || cicloPadrao(),
          responsavel: responsavelInput,
          prazo: prazoInput,
          status: 'PLANEJADO',
          origem: drawerContexto?.statusFepese ? 'ALAVANCA_RANKING' : 'MANUAL',
          indiceOrigem: drawerContexto?.indiceNome ?? null,
          indicadorOrigem: drawerContexto?.indicadorNome,
          indicadorEstrategicoId: drawerContexto?.indicadorId ?? null,
          indicadorOperacionalNome: temOperacional ? nomeOperacionalInput.trim() : null,
          scoreAlavancagem: drawerContexto?.scoreAlavancagem,
          statusFepese: drawerContexto?.statusFepese ?? undefined,
          indicesImpactados: drawerContexto?.indicesImpactados,
          alertaClpPilar: drawerContexto?.alertaClpPilar,
          congressLink,
          krs: krsInput
            .filter((kr) => kr.descricao.trim().length > 0)
            .slice(0, 3)
            .map((kr) => ({
              descricao: kr.descricao.trim(),
              progressoPct: 0,
              baselineTexto: kr.baseline.trim().length > 0 ? kr.baseline.trim() : null,
              valorAlvo: lerNumeroPtBr(kr.valorAlvo ?? ''),
              unidadeAlvo: kr.unidadeAlvo,
            })),
        });
        okrCriadoId = novoOkr.id;
      } catch (falha) {
        // Mantém o formulário aberto para que nada do que foi digitado se perca.
        setErroMeta(mensagemDeErro(falha));
        return;
      } finally {
        setSalvandoMeta(false);
      }
    }

    if (temOperacional && drawerContexto) {
      const indicadorKey = drawerContexto.indicadorId ?? `manual-${siglaNorm}`;
      salvarOperacionalDerivado({
        indicadorEstrategicoId: indicadorKey,
        indicadorEstrategicoNome: drawerContexto.indicadorNome,
        indiceOrigem: drawerContexto.indiceNome,
        pastaSigla: siglaNorm,
        nome: nomeOperacionalInput.trim(),
        unidade: unidadeOperacionalInput.trim() || 'unid.',
        periodicidade: periodicidadeOperacionalInput,
        baseline:
          baselineOperacionalInput.trim().length > 0
            ? baselineOperacionalInput.trim()
            : null,
        meta: metaOperacionalInput.trim().length > 0 ? metaOperacionalInput.trim() : null,
        okrIdVinculado: okrCriadoId,
      });
      setOperacionaisDerivados(carregarOperacionaisDerivados());
      if (drawerContexto.indicadorId) {
        setNosAbertos((prev) => ({ ...prev, [drawerContexto.indicadorId!]: true }));
      }
    }

    setDrawerAberto(false);
    if (!temOperacional && temObjetivo) {
      setAbaAtiva('OKRS_CONGRESS');
    } else if (drawerContexto?.indicadorId) {
      setAbaAtiva('ARVORE');
    } else {
      setAbaAtiva('OKRS_CONGRESS');
    }
  };

  const copiarFichaCongress = async (okr: OkrSalvoPasta) => {
    const linhas = [
      '=== FICHA DE ABERTURA DE PROJETO — CONGRESS (CITINSIGHT) ===',
      `Pasta: ${okr.pastaSigla} — ${okr.pastaNome}`,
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
      `Objetivo (OKR): ${okr.objetivo}`,
      'Key Results:',
      ...okr.krs.map(
        (kr, idx) =>
          `- KR${idx + 1}: ${kr.descricao}${descreverAlvo(kr) ? ` (Alvo: ${descreverAlvo(kr)})` : ''}${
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

  // Se o acesso cair no meio do preenchimento, o texto já digitado continua visível.
  const editandoOkr = podeEditar || objetivoInput.trim().length > 0;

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
                onClick={abrirDrawerNovoManual}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar OKR da Pasta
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
                Consultor IPA Calibrado
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {pastaInfo.nome}
          </h1>
          <p className="text-xs text-slate-600">
            Cadeia de causalidade: Índice → Indicador Estratégico → Operacional (FEPESE) → OKR →
            Congress.
          </p>
        </div>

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
            <p className="text-[11px] font-medium text-teal-900">OKRs Ativos</p>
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

      {/* Aviso discreto de modelo-referência se cidade ativa != Joinville */}
      <AvisoModeloReferenciaBanner />

      {/* Assistente Especialista da Pasta (chips contextuais + histórico na sessão) */}
      <LowPolyAssistant
        pastaSigla={siglaNorm}
        onNavigateOuvidoria={onNavigateOuvidoria}
      />

      {/* 3 Abas Internas */}
      <div
        role="tablist"
        aria-label={`Seções da Pasta ${siglaNorm}`}
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
      >
        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'ARVORE'}
          onClick={() => setAbaAtiva('ARVORE')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'ARVORE'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5 text-teal-700" />
          Árvore Estratégica ({coberturaPasta.total})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'CONSULTOR'}
          onClick={() => setAbaAtiva('CONSULTOR')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'CONSULTOR'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-teal-700" />
          Consultor IPA &amp; Benchmarking
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={abaAtiva === 'OKRS_CONGRESS'}
          onClick={() => setAbaAtiva('OKRS_CONGRESS')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
            abaAtiva === 'OKRS_CONGRESS'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Target className="w-3.5 h-3.5 text-teal-700" />
          OKRs &amp; Projetos (Congress) ({conhecidas ? okrsDaPasta.length : '—'})
        </button>
      </div>

      {/* ABA 1: ÁRVORE ESTRATÉGICA (2 níveis) */}
      {abaAtiva === 'ARVORE' && (
        <section className="space-y-4">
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
                  aria-label="Filtrar por quadrante IPA"
                  value={filtroIpaArvore}
                  onChange={(e) =>
                    setFiltroIpaArvore(e.target.value as 'TODOS' | IpaQuadrant | 'PENDENTE')
                  }
                  className="px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none"
                >
                  <option value="TODOS">IPA: Todos</option>
                  <option value="Q1">Q1 · Concentrar</option>
                  <option value="Q2">Q2 · Manter</option>
                  <option value="Q3">Q3 · Baixa Prio.</option>
                  <option value="CEGUEIRA">Sem painel / Sem dado</option>
                  <option value="PENDENTE">IPA pendente</option>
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
                Nenhum valor numérico foi estimado. Você ainda pode pactuar OKRs estruturantes ou
                internos clicando em <span className="font-semibold">+ Criar OKR da Pasta</span>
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
                      Backlog: {grupo.backlog}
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
                                  Alavancagem {item.alavancagem.scoreAlavancagem}/100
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
                                  ? ` · ${okrsDoIndicador.length} OKR(s)`
                                  : ''}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0 pl-6 lg:pl-0">
                            <button
                              type="button"
                              onClick={() => abrirDrawerParaIndicador(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {podeEditar ? 'Derivar Operacional / OKR' : 'Derivar Operacional'}
                            </button>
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
                                    Gap / Referência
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
                                    CLP 2025 · Pilar {performance.clpVinculado.nome}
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
                                <button
                                  type="button"
                                  onClick={() => abrirDrawerParaIndicador(item)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Plus className="w-3 h-3" />
                                  {podeEditar
                                    ? 'Derivar Indicador Operacional / OKR'
                                    : 'Derivar Indicador Operacional'}
                                </button>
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
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setOperacionaisDerivados(
                                            excluirOperacionalDerivado(op.id)
                                          )
                                        }
                                        aria-label={`Remover indicador operacional ${op.nome}`}
                                        className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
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
                                    OKRs &amp; Projetos Congress Vinculados ({okrsDoIndicador.length})
                                  </p>
                                  {okrsDoIndicador.map((okr) => (
                                    <div
                                      key={okr.id}
                                      className="rounded-lg border border-indigo-200/70 bg-indigo-50/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                    >
                                      <div className="min-w-0">
                                        <span className="font-semibold text-indigo-950">OKR: </span>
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
                                  Nenhum OKR/projeto Congress vinculado a este indicador estratégico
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

      {/* ABA 2: CONSULTOR IPA & BENCHMARKING */}
      {abaAtiva === 'CONSULTOR' &&
        (consultorData ? (
          <PastaConsultorPanel
            data={consultorData}
            municipioReferencia={cidadeAtiva.nome}
            ocultarAvisoCidadeReferencia
            onNavigateOkrs={onNavigateOkrs}
            onSaveOkr={async (okr: OkrSugerido) => {
              await salvarOkr({
                pastaSigla: okr.pastaSigla,
                objetivo: okr.objetivo,
                cicloReferencia: cicloPadrao(),
                status: 'PLANEJADO',
                origem: 'CONSULTOR_PASTA',
                indiceOrigem: `Consultor IPA (${okr.quadranteOrigem})`,
                indicadorOrigem: `Consultor da Pasta ${okr.pastaSigla} (${okr.quadranteOrigem})`,
                congressLink: okr.congressLink ?? criarCongressLinkVazio(),
                krs: okr.keyResults.map((kr) => ({
                  descricao: kr,
                  progressoPct: 0,
                  baselineTexto: null,
                })),
              });
            }}
          />
        ) : (
          <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2.5">
            <Compass className="w-8 h-8 text-slate-300 mx-auto" />
            <h2 className="text-sm font-semibold text-slate-900">
              Consultor ainda não calibrado para a Pasta {siglaNorm}
            </h2>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              Nenhum diagnóstico ou benchmark genérico foi inventado. Para habilitar o Consultor
              desta Pasta, cadastre seu arquivo em{' '}
              <code className="font-mono text-slate-800">frontend/src/data/consultores/</code> e
              registre-o em <code className="font-mono text-slate-800">index.ts</code>.
            </p>
          </section>
        ))}

      {/* ABA 3: OKRs & PROJETOS (CONGRESS) */}
      {abaAtiva === 'OKRS_CONGRESS' && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-slate-900">
                OKRs da Pasta {siglaNorm} &amp; Vínculo Congress (Fase 1)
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
                  Abrir painel geral de OKRs
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {podeEditar && (
                <button
                  type="button"
                  onClick={abrirDrawerNovoManual}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar OKR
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
                  Nenhum OKR cadastrado para a Pasta {siglaNorm}
                </h3>
                <p className="text-xs text-slate-600">
                  {podeEditar
                    ? 'Crie um OKR diretamente na aba Árvore Estratégica ou clicando no botão abaixo.'
                    : 'Para criar o primeiro, informe o código de edição acima.'}
                </p>
              </div>
              {podeEditar && (
                <button
                  type="button"
                  onClick={abrirDrawerNovoManual}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Criar primeiro OKR da Pasta {siglaNorm}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {okrsDaPasta.map((okr) => {
                const progresso = calcularProgressoOkr(okr);
                const congress = okr.congressLink ?? criarCongressLinkVazio();
                const vinculado =
                  congress.statusSincronizacao === 'vinculado' &&
                  congress.congressProjetoId !== null;
                const copiada = fichaCopiadaId === okr.id;

                return (
                  <article
                    key={okr.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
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

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 font-medium">Avanço dos KRs</span>
                        <span className="font-bold text-slate-900 tabular-nums">{progresso === null ? '—' : `${progresso}%`}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full transition-all"
                          style={{ width: `${progresso === null ? '—' : `${progresso}%`}` }}
                        />
                      </div>
                    </div>

                    <ul className="space-y-2">
                      {okr.krs.map((kr, idx) => (
                        <li
                          key={kr.id}
                          className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>
                            <span className="font-mono font-bold text-teal-800 mr-1.5">
                              KR{idx + 1}:
                            </span>
                            {kr.descricao}
                            {descreverAlvo(kr) && (
                              <span className="text-slate-500"> · Alvo: {descreverAlvo(kr)}</span>
                            )}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                            Baseline: {kr.baselineTexto ?? 'null'} · {kr.progressoPct === null ? '—' : `${kr.progressoPct}%`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Drawer (Gaveta Lateral) + Criar OKR */}
      {drawerAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-criar-okr-titulo"
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
          onClick={() => setDrawerAberto(false)}
        >
          <form
            onSubmit={(e) => void handleSalvarOkrDrawer(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                  {editandoOkr
                    ? 'Derivar Indicador Operacional & OKR · Congress'
                    : 'Derivar Indicador Operacional'}
                </p>
                <h2
                  id="drawer-criar-okr-titulo"
                  className="text-base font-bold text-slate-900"
                >
                  Pasta {siglaNorm} — {pastaInfo.nome}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Fechar gaveta"
                onClick={() => setDrawerAberto(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Contexto pré-preenchido */}
              {drawerContexto && (
                <div className="rounded-lg border border-teal-200 bg-teal-50/45 p-3 space-y-1 text-xs">
                  <p className="font-semibold text-teal-950">
                    Índice Oficial: <span className="font-normal">{drawerContexto.indiceNome}</span>
                  </p>
                  <p className="font-semibold text-teal-950">
                    Indicador Estratégico:{' '}
                    <span className="font-normal">{drawerContexto.indicadorNome}</span>
                  </p>
                  {drawerContexto.statusFepese && (
                    <p className="text-[11px] text-teal-900">
                      Esteira FEPESE:{' '}
                      <span
                        title={
                          drawerContexto.statusFepese === 'INEXISTENTE'
                            ? 'Valor técnico: null (sem painel operacional)'
                            : undefined
                        }
                        className="font-mono font-bold"
                      >
                        {drawerContexto.statusFepese === 'INEXISTENTE'
                          ? 'Sem painel de acompanhamento'
                          : drawerContexto.statusFepese}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Derivação de Indicador Operacional escolhido pela Pasta (Nível 3) */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-slate-900">
                    Indicador Operacional da Pasta (Nível 3{editandoOkr ? ' · Opcional' : ''})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Defina o indicador operacional acompanhado pela Pasta para mover este indicador
                    estratégico. Baseline e meta vazios preservam <code className="font-mono">null</code>.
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
                      Baseline (vazio = null)
                    </span>
                    <input
                      type="text"
                      value={baselineOperacionalInput}
                      onChange={(e) => setBaselineOperacionalInput(e.target.value)}
                      placeholder="Opcional — vazio salva null"
                      className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Meta operacional (vazio = null)
                    </span>
                    <input
                      type="text"
                      value={metaOperacionalInput}
                      onChange={(e) => setMetaOperacionalInput(e.target.value)}
                      placeholder="Ex.: +15% até Q4/2026"
                      className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </label>
                </div>
              </div>

              {editandoOkr && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="sm:col-span-2 block space-y-1">
                      <span className="text-xs font-semibold text-slate-800">
                        Objetivo (OKR{nomeOperacionalInput.trim() ? ' · opcional' : ''})
                      </span>
                      <textarea
                        required={!nomeOperacionalInput.trim()}
                        rows={3}
                        value={objetivoInput}
                        onChange={(e) => setObjetivoInput(e.target.value)}
                        placeholder="Descreva o objetivo estratégico vinculado ao indicador..."
                        className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-800">Ciclo</span>
                      <input
                        type="text"
                        value={cicloInput}
                        onChange={(e) => setCicloInput(e.target.value)}
                        placeholder={cicloPadrao()}
                        className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                      />
                    </label>
                  </div>

                  <CamposResponsavelPrazo
                    responsavel={responsavelInput}
                    prazo={prazoInput}
                    onResponsavel={setResponsavelInput}
                    onPrazo={setPrazoInput}
                  />

                  {/* Até 3 KRs (aceitando baseline null) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        Key Results (até 3 KRs · baseline aceita null)
                      </span>
                      {krsInput.length < 3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setKrsInput((prev) => [
                              ...prev,
                              {
                                id: `kr-${Date.now()}`,
                                descricao: '',
                                baseline: '',
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar KR
                        </button>
                      )}
                    </div>

                    {krsInput.map((kr, idx) => (
                      <div
                        key={kr.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] font-bold text-teal-800">
                            KR{idx + 1}
                          </span>
                          {krsInput.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setKrsInput((prev) => prev.filter((item) => item.id !== kr.id))
                              }
                              className="text-[11px] text-slate-500 hover:text-rose-700"
                            >
                              Remover
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          required={Boolean(kr.valorAlvo?.trim() || kr.unidadeAlvo?.trim())}
                          value={kr.descricao}
                          onChange={(e) =>
                            setKrsInput((prev) =>
                              prev.map((item) =>
                                item.id === kr.id
                                  ? { ...item, descricao: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Resultado-chave mensurável..."
                          className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                        />
                        <input
                          type="text"
                          value={kr.baseline}
                          onChange={(e) =>
                            setKrsInput((prev) =>
                              prev.map((item) =>
                                item.id === kr.id
                                  ? { ...item, baseline: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Baseline atual (opcional — vazio salva null)"
                          className="w-full px-3 py-1.5 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                        />
                        <CamposAlvo
                          rotulo={`KR${idx + 1}`}
                          valor={kr.valorAlvo ?? ''}
                          unidade={kr.unidadeAlvo ?? ''}
                          onValor={(valorAlvo) =>
                            setKrsInput((prev) =>
                              prev.map((item) => (item.id === kr.id ? { ...item, valorAlvo } : item))
                            )
                          }
                          onUnidade={(unidadeAlvo) =>
                            setKrsInput((prev) =>
                              prev.map((item) => (item.id === kr.id ? { ...item, unidadeAlvo } : item))
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>

                  {/* Campos opcionais do Vínculo Congress (Fase 1) */}
                  <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/35 p-3.5 space-y-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-indigo-950">
                        Vínculo Congress (Opcional — Fase 1)
                      </p>
                      <p className="text-[11px] text-indigo-900/80">
                        Deixe vazio para manter <code className="font-mono">null</code> (Não vinculado)
                        e copiar a ficha depois.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-semibold text-slate-700">
                          ID do Projeto no Congress
                        </span>
                        <input
                          type="text"
                          value={congressProjetoIdInput}
                          onChange={(e) => setCongressProjetoIdInput(e.target.value)}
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
                          value={congressUrlInput}
                          onChange={(e) => setCongressUrlInput(e.target.value)}
                          placeholder="https://congress..."
                          className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-indigo-600"
                        />
                      </label>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 pb-3 space-y-2 empty:hidden">
              {!podeEditar && objetivoInput.trim() && <AcessoMetas />}
              <ErroAoSalvarMeta mensagem={erroMeta} />
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDrawerAberto(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  salvandoMeta || (!objetivoInput.trim() && !nomeOperacionalInput.trim())
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                {nomeOperacionalInput.trim() && objetivoInput.trim()
                  ? `Salvar Operacional + OKR (${siglaNorm})`
                  : nomeOperacionalInput.trim()
                    ? `Salvar Indicador Operacional (${siglaNorm})`
                    : `Salvar OKR na Pasta ${siglaNorm}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
