import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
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
  Link2,
  Plus,
  Search,
  Target,
  X,
} from 'lucide-react';
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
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
  atualizarOkrLocal,
  calcularProgressoOkr,
  carregarOkrsLocais,
  criarCongressLinkVazio,
  getPastaPorSigla,
  salvarOkrLocal,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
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
  breadcrumbPrefix?: string;
}

interface DrawerContextoOkr {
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
  breadcrumbPrefix = 'Governança / Pastas',
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const siglaNorm = pastaSigla.trim().toUpperCase();
  const pastaInfo = useMemo(() => getPastaPorSigla(siglaNorm), [siglaNorm]);
  const consultorData = CONSULTORES_POR_PASTA[siglaNorm] ?? null;

  const [abaAtiva, setAbaAtiva] = useState<AbaDetalhePasta>('ARVORE');
  const [todosOkrs, setTodosOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrsLocais());
  const [nosAbertos, setNosAbertos] = useState<Record<string, boolean>>({});
  const [fichaCopiadaId, setFichaCopiadaId] = useState<string | null>(null);

  // Filtros da Árvore Estratégica
  const [buscaArvore, setBuscaArvore] = useState('');
  const [filtroFepeseArvore, setFiltroFepeseArvore] = useState<
    'TODOS' | ItemCoberturaPastaDetalhe['status']
  >('TODOS');
  const [filtroIpaArvore, setFiltroIpaArvore] = useState<'TODOS' | IpaQuadrant | 'PENDENTE'>('TODOS');

  // Edição inline do vínculo Congress na aba 3
  const [editandoCongressOkrId, setEditandoCongressOkrId] = useState<string | null>(null);
  const [editCongressId, setEditCongressId] = useState('');
  const [editCongressUrl, setEditCongressUrl] = useState('');

  // Estado da Gaveta lateral (+ Criar OKR)
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [drawerContexto, setDrawerContexto] = useState<DrawerContextoOkr | null>(null);
  const [objetivoInput, setObjetivoInput] = useState('');
  const [cicloInput, setCicloInput] = useState('2026-Q1/Q2');
  const [krsInput, setKrsInput] = useState<KrDraft[]>([
    { id: 'kr-1', descricao: '', baseline: '' },
    { id: 'kr-2', descricao: '', baseline: '' },
  ]);
  const [congressProjetoIdInput, setCongressProjetoIdInput] = useState('');
  const [congressUrlInput, setCongressUrlInput] = useState('');

  useEffect(() => {
    const sync = () => setTodosOkrs(carregarOkrsLocais());
    window.addEventListener(OKRS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    setAbaAtiva('ARVORE');
    setDrawerAberto(false);
    setNosAbertos({});
    setBuscaArvore('');
    setFiltroFepeseArvore('TODOS');
    setFiltroIpaArvore('TODOS');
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
      if (filtroFepeseArvore !== 'TODOS' && item.status !== filtroFepeseArvore) {
        return false;
      }
      if (filtroIpaArvore !== 'TODOS') {
        const quadrante = resolverQuadranteIpaCalibrado(item, siglaNorm);
        if (quadrante !== filtroIpaArvore) return false;
      }
      if (termo) {
        const texto = `${item.nome} ${item.grupo} ${item.indiceNome} ${item.notaCobertura}`.toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [coberturaPasta.itens, buscaArvore, filtroFepeseArvore, filtroIpaArvore, siglaNorm]);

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
    setEditandoCongressOkrId(okr.id);
    setEditCongressId(okr.congressLink?.congressProjetoId ?? '');
    setEditCongressUrl(okr.congressLink?.congressUrl ?? '');
  };

  const salvarEdicaoCongressInline = (okr: OkrSalvoPasta) => {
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

    const atualizada = atualizarOkrLocal(okr.id, { congressLink: novoLink });
    setTodosOkrs(atualizada);
    setEditandoCongressOkrId(null);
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
    setObjetivoInput(rascunho.objetivo);
    setCicloInput('2026-Q1/Q2');
    setKrsInput([
      { id: 'kr-1', descricao: rascunho.kr1, baseline: '' },
      { id: 'kr-2', descricao: rascunho.kr2, baseline: '' },
    ]);
    setCongressProjetoIdInput('');
    setCongressUrlInput('');
    setDrawerAberto(true);
  };

  const abrirDrawerNovoManual = () => {
    setDrawerContexto({
      indiceNome: 'Multi-índices',
      indicadorNome: `Iniciativa estratégica da Pasta ${siglaNorm}`,
      statusFepese: null,
      notaOperacional: null,
    });
    setObjetivoInput('');
    setCicloInput('2026-Q1/Q2');
    setKrsInput([
      { id: 'kr-1', descricao: '', baseline: '' },
      { id: 'kr-2', descricao: '', baseline: '' },
    ]);
    setCongressProjetoIdInput('');
    setCongressUrlInput('');
    setDrawerAberto(true);
  };

  const handleSalvarOkrDrawer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!objetivoInput.trim()) return;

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

    salvarOkrLocal({
      pastaSigla: siglaNorm,
      objetivo: objetivoInput.trim(),
      cicloReferencia: cicloInput.trim() || '2026-Q1/Q2',
      status: 'PLANEJADO',
      origem: drawerContexto?.statusFepese ? 'ALAVANCA_RANKING' : 'MANUAL',
      indiceOrigem: drawerContexto?.indiceNome ?? null,
      indicadorOrigem: drawerContexto?.indicadorNome,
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
        })),
    });

    setTodosOkrs(carregarOkrsLocais());
    setDrawerAberto(false);
    setAbaAtiva('OKRS_CONGRESS');
  };

  const copiarFichaCongress = async (okr: OkrSalvoPasta) => {
    const linhas = [
      '=== FICHA DE ABERTURA DE PROJETO — CONGRESS (CITINSIGHT) ===',
      `Pasta: ${okr.pastaSigla} — ${okr.pastaNome}`,
      `Ciclo: ${okr.cicloReferencia}`,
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
          `- KR${idx + 1}: ${kr.descricao}${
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
            <button
              type="button"
              onClick={abrirDrawerNovoManual}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar OKR da Pasta
            </button>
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
            <p className="text-[11px] font-medium text-slate-500">Total de Indicadores</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {totalIndicadoresExibido}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {coberturaPasta.prontos} prontos · {coberturaPasta.backlogFepese} backlog FEPESE
            </p>
          </div>

          <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3.5">
            <p className="text-[11px] font-medium text-rose-800">
              Cegueira / Sem Dado FEPESE
            </p>
            <p className="mt-1 text-xl font-bold text-rose-900 tabular-nums">
              {totalSemDadoFepese} / {totalIndicadoresExibido}
            </p>
            <p className="mt-0.5 text-[11px] text-rose-800/90">
              Sem painel operacional entregue
            </p>
          </div>

          <div className="rounded-lg border border-teal-200 bg-teal-50/45 p-3.5">
            <p className="text-[11px] font-medium text-teal-900">OKRs Ativos</p>
            <p className="mt-1 text-xl font-bold text-teal-950 tabular-nums">
              {okrsDaPasta.length}
            </p>
            <p className="mt-0.5 text-[11px] text-teal-800">
              Vinculados à Pasta {siglaNorm}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Vinculados ao Congress</p>
            <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {totalVinculadosCongress} / {okrsDaPasta.length}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Projetos com ID Congress ativo
            </p>
          </div>
        </div>
      </section>

      {/* Aviso discreto de modelo-referência se cidade ativa != Joinville */}
      <AvisoModeloReferenciaBanner />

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
          OKRs &amp; Projetos (Congress) ({okrsDaPasta.length})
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
                  aria-label="Filtrar por cobertura FEPESE"
                  value={filtroFepeseArvore}
                  onChange={(e) =>
                    setFiltroFepeseArvore(
                      e.target.value as 'TODOS' | ItemCoberturaPastaDetalhe['status']
                    )
                  }
                  className="px-2.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none"
                >
                  <option value="TODOS">FEPESE: Todos</option>
                  <option value="INEXISTENTE">Cegueira (null)</option>
                  <option value="BACKLOG_FEPESE">Backlog FEPESE</option>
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
                  <option value="CEGUEIRA">Cegueira (X: n/d)</option>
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
                internos clicando em <span className="font-semibold">+ Criar OKR da Pasta</span>.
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
                    <span className="px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-800 font-medium">
                      Cegueira (null): {grupo.cegueira}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {grupo.itens.map((item) => {
                    const aberto = Boolean(nosAbertos[item.id]);
                    const ipaItem = encontrarIpaItemParaIndicador(siglaNorm, item.nome);
                    const okrsDoIndicador = okrsDaPasta.filter(
                      (o) =>
                        o.indicadorOrigem &&
                        o.indicadorOrigem
                          .toLowerCase()
                          .includes(item.nome.toLowerCase().slice(0, 14))
                    );

                    return (
                      <div key={item.id} className="p-4 space-y-3">
                        {/* Nível 1: Indicador Estratégico */}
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
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {item.grupo} · Papel: {item.papelNaPasta} ·{' '}
                                {item.status === 'PRONTO'
                                  ? 'Operacional FEPESE: Entregue'
                                  : item.status === 'BACKLOG_FEPESE'
                                    ? 'Operacional FEPESE: Backlog (painel null)'
                                    : 'Operacional FEPESE: null (Cegueira Operacional)'}
                                {okrsDoIndicador.length > 0
                                  ? ` · ${okrsDoIndicador.length} OKR(s) vinculado(s)`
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
                              Criar OKR
                            </button>
                          </div>
                        </div>

                        {/* Nível 2: Operacional FEPESE + OKRs + Congress */}
                        {aberto && (
                          <div className="ml-6 pl-4 border-l-2 border-slate-200 space-y-2.5">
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
                                  Indicador Operacional FEPESE
                                </span>
                                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded border bg-white border-slate-200 text-slate-700">
                                  {item.status === 'PRONTO'
                                    ? 'PRONTO · Entregue'
                                    : item.status === 'BACKLOG_FEPESE'
                                      ? 'BACKLOG · painel: null'
                                      : 'CEGUEIRA · operacional: null'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-700 leading-relaxed">
                                {item.status === 'INEXISTENTE'
                                  ? `Status explícito: null — ${item.notaCobertura}. Nenhum valor operacional fictício preenchido.`
                                  : item.notaCobertura}
                              </p>
                            </div>

                            {/* Cadeia OKR -> Congress para este nó */}
                            {okrsDoIndicador.length > 0 ? (
                              <div className="space-y-1.5">
                                {okrsDoIndicador.map((okr) => (
                                  <div
                                    key={okr.id}
                                    className="rounded-lg border border-teal-200/80 bg-teal-50/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-semibold text-teal-950">OKR: </span>
                                      <span className="text-slate-800">{okr.objetivo}</span>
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
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-1">
                                <span>
                                  Nenhum OKR/projeto Congress vinculado a este indicador ainda.
                                </span>
                                <button
                                  type="button"
                                  onClick={() => abrirDrawerParaIndicador(item)}
                                  className="font-semibold text-teal-800 hover:text-teal-950"
                                >
                                  + Vincular OKR agora
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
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
            onSaveOkr={(okr: OkrSugerido) => {
              salvarOkrLocal({
                pastaSigla: okr.pastaSigla,
                objetivo: okr.objetivo,
                cicloReferencia: '2026-Q1/Q2',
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
              setTodosOkrs(carregarOkrsLocais());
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
              <button
                type="button"
                onClick={abrirDrawerNovoManual}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar OKR
              </button>
            </div>
          </div>

          {okrsDaPasta.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <Target className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Nenhum OKR cadastrado para a Pasta {siglaNorm}
                </h3>
                <p className="text-xs text-slate-600">
                  Crie um OKR diretamente na aba Árvore Estratégica ou clicando no botão abaixo.
                </p>
              </div>
              <button
                type="button"
                onClick={abrirDrawerNovoManual}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar primeiro OKR da Pasta {siglaNorm}
              </button>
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
                            onClick={() => salvarEdicaoCongressInline(okr)}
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
                        <span className="font-bold text-slate-900 tabular-nums">{progresso}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full transition-all"
                          style={{ width: `${progresso}%` }}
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
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                            Baseline: {kr.baselineTexto ?? 'null'} · {kr.progressoPct}%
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
            onSubmit={handleSalvarOkrDrawer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
                  Novo OKR · Cadeia Estratégica → Congress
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
                    Índice: <span className="font-normal">{drawerContexto.indiceNome}</span>
                  </p>
                  <p className="font-semibold text-teal-950">
                    Indicador:{' '}
                    <span className="font-normal">{drawerContexto.indicadorNome}</span>
                  </p>
                  {drawerContexto.statusFepese && (
                    <p className="text-[11px] text-teal-900">
                      Operacional FEPESE:{' '}
                      <span className="font-mono font-bold">
                        {drawerContexto.statusFepese === 'INEXISTENTE'
                          ? 'null (Cegueira Operacional)'
                          : drawerContexto.statusFepese}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-800">Objetivo</span>
                  <textarea
                    required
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
                    placeholder="2026-Q1/Q2"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </label>
              </div>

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
                disabled={!objetivoInput.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                Salvar OKR na Pasta {siglaNorm}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
