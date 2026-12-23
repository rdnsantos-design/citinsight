import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  Link2,
  Plus,
  RotateCcw,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { OkrStatusApi } from '../services/api';
import type { CongressLink } from '../types/pastaConsultor';
import {
  OKRS_UPDATED_EVENT,
  PASTAS_JOINVILLE_CATALOGO,
  atualizarOkrLocal,
  calcularProgressoOkr,
  carregarOkrsLocais,
  criarCongressLinkVazio,
  excluirOkrLocal,
  restaurarOkrsPadrao,
  salvarOkrLocal,
  type OkrOrigemLocal,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';

type AbaOkrs = 'matriz' | 'lista';

interface OkrsViewProps {
  pastaInicialSigla?: string | null;
  onLimparPastaInicial?: () => void;
}

const STATUS_META: Record<
  OkrStatusApi,
  { label: string; badgeClass: string }
> = {
  PLANEJADO: {
    label: 'Planejado',
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  EM_ANDAMENTO: {
    label: 'Em andamento',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-900',
  },
  CONCLUIDO: {
    label: 'Concluído',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
};

const ORIGEM_LABEL: Record<OkrOrigemLocal, string> = {
  ALAVANCA_RANKING: 'Alavanca de Ranking',
  CONSULTOR_PASTA: 'Consultor da Pasta',
  REFERENCIA_JOINVILLE: 'Referência Joinville',
  MANUAL: 'Criado manualmente',
};

interface OkrFormState {
  idEdicao: string | null;
  pastaSigla: string;
  objetivo: string;
  cicloReferencia: string;
  status: OkrStatusApi;
  congressProjetoId: string;
  congressUrl: string;
  krs: Array<{
    id: string;
    descricao: string;
    progressoPct: number;
    baselineTexto: string;
  }>;
}

const FORM_INICIAL = (pastaSigla = 'SITEC'): OkrFormState => ({
  idEdicao: null,
  pastaSigla,
  objetivo: '',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  congressProjetoId: '',
  congressUrl: '',
  krs: [
    { id: 'kr-new-1', descricao: '', progressoPct: 0, baselineTexto: '' },
    { id: 'kr-new-2', descricao: '', progressoPct: 0, baselineTexto: '' },
  ],
});

function isUrlSeguraCongress(url: string | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export const OkrsView: React.FC<OkrsViewProps> = ({
  pastaInicialSigla,
  onLimparPastaInicial,
}) => {
  const [okrs, setOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrsLocais());
  const [abaAtiva, setAbaAtiva] = useState<AbaOkrs>(
    pastaInicialSigla ? 'lista' : 'matriz'
  );
  const [siglaFiltro, setSiglaFiltro] = useState<string>(pastaInicialSigla ?? '');
  const [statusFiltro, setStatusFiltro] = useState<string>('');
  const [busca, setBusca] = useState<string>('');
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<string | null>(null);
  const [confirmandoReset, setConfirmandoReset] = useState<boolean>(false);

  const [modalAberto, setModalAberto] = useState<boolean>(false);
  const [form, setForm] = useState<OkrFormState>(() => FORM_INICIAL('SITEC'));

  useEffect(() => {
    const sync = () => setOkrs(carregarOkrsLocais());
    window.addEventListener(OKRS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (pastaInicialSigla) {
      setSiglaFiltro(pastaInicialSigla);
      setAbaAtiva('lista');
      onLimparPastaInicial?.();
    }
  }, [pastaInicialSigla, onLimparPastaInicial]);

  const okrsFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return okrs.filter((okr) => {
      if (siglaFiltro && okr.pastaSigla !== siglaFiltro) return false;
      if (statusFiltro && okr.status !== statusFiltro) return false;
      if (termo) {
        const texto = [
          okr.pastaSigla,
          okr.pastaNome,
          okr.objetivo,
          okr.indicadorOrigem ?? '',
          okr.alertaClpPilar ?? '',
          okr.krs.map((kr) => kr.descricao).join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [okrs, siglaFiltro, statusFiltro, busca]);

  const matrizPastas = useMemo(() => {
    return PASTAS_JOINVILLE_CATALOGO.map((pasta) => {
      const lista = okrs.filter((o) => o.pastaSigla === pasta.sigla);
      const progressoMedio =
        lista.length > 0
          ? Math.round(
              lista.reduce((acc, item) => acc + calcularProgressoOkr(item), 0) /
                lista.length
            )
          : 0;
      const totalKrs = lista.reduce((acc, item) => acc + item.krs.length, 0);
      return {
        ...pasta,
        okrs: lista,
        totalOkrs: lista.length,
        totalKrs,
        progressoMedio,
      };
    });
  }, [okrs]);

  const matrizFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return matrizPastas.filter((p) => {
      if (siglaFiltro && p.sigla !== siglaFiltro) return false;
      if (termo) {
        return (
          p.sigla.toLowerCase().includes(termo) ||
          p.nome.toLowerCase().includes(termo)
        );
      }
      return true;
    });
  }, [matrizPastas, siglaFiltro, busca]);

  const resumo = useMemo(() => {
    const totalOkrs = okrs.length;
    const totalKrs = okrs.reduce((acc, item) => acc + item.krs.length, 0);
    const pastasComOkr = new Set(okrs.map((o) => o.pastaSigla)).size;
    const pastasSemOkr = Math.max(0, PASTAS_JOINVILLE_CATALOGO.length - pastasComOkr);
    const progressoMedio =
      totalOkrs > 0
        ? Math.round(
            okrs.reduce((acc, item) => acc + calcularProgressoOkr(item), 0) / totalOkrs
          )
        : 0;
    return { totalOkrs, totalKrs, pastasComOkr, pastasSemOkr, progressoMedio };
  }, [okrs]);

  const abrirNovoOkr = (pastaSigla?: string) => {
    setForm(FORM_INICIAL(pastaSigla || siglaFiltro || 'SITEC'));
    setModalAberto(true);
  };

  const abrirEdicaoOkr = (okr: OkrSalvoPasta) => {
    setForm({
      idEdicao: okr.id,
      pastaSigla: okr.pastaSigla,
      objetivo: okr.objetivo,
      cicloReferencia: okr.cicloReferencia,
      status: okr.status,
      congressProjetoId: okr.congressLink?.congressProjetoId ?? '',
      congressUrl: okr.congressLink?.congressUrl ?? '',
      krs:
        okr.krs.length > 0
          ? okr.krs.map((kr) => ({
              id: kr.id,
              descricao: kr.descricao,
              progressoPct: kr.progressoPct,
              baselineTexto: kr.baselineTexto ?? '',
            }))
          : [{ id: `kr-${Date.now()}`, descricao: '', progressoPct: 0, baselineTexto: '' }],
    });
    setModalAberto(true);
  };

  const handleSalvarForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.objetivo.trim()) return;

    const krsValidos = form.krs.filter((kr) => kr.descricao.trim().length > 0);
    const idCongressLimpo = form.congressProjetoId.trim();
    const urlCongressLimpa = form.congressUrl.trim();
    const temVinculoCongress = idCongressLimpo.length > 0 || urlCongressLimpa.length > 0;

    if (form.idEdicao) {
      const okrAnterior = okrs.find((item) => item.id === form.idEdicao);
      const congressLink: CongressLink = temVinculoCongress
        ? {
            congressProjetoId: idCongressLimpo.length > 0 ? idCongressLimpo : null,
            congressUrl: urlCongressLimpa.length > 0 ? urlCongressLimpa : null,
            statusSincronizacao: idCongressLimpo.length > 0 ? 'vinculado' : 'pendente_envio',
            ultimoSyncEm: okrAnterior?.congressLink?.ultimoSyncEm ?? null,
            percentualExecucaoCongress:
              okrAnterior?.congressLink?.percentualExecucaoCongress ?? null,
          }
        : criarCongressLinkVazio();

      const atualizada = atualizarOkrLocal(form.idEdicao, {
        pastaSigla: form.pastaSigla,
        objetivo: form.objetivo.trim(),
        cicloReferencia: form.cicloReferencia.trim() || '2026-Q1/Q2',
        status: form.status,
        congressLink,
        krs: krsValidos.map((kr) => ({
          id: kr.id,
          descricao: kr.descricao.trim(),
          progressoPct: kr.progressoPct,
          baselineTexto: kr.baselineTexto.trim().length > 0 ? kr.baselineTexto.trim() : null,
        })),
      });
      setOkrs(atualizada);
    } else {
      const congressLink: CongressLink = temVinculoCongress
        ? {
            congressProjetoId: idCongressLimpo.length > 0 ? idCongressLimpo : null,
            congressUrl: urlCongressLimpa.length > 0 ? urlCongressLimpa : null,
            statusSincronizacao: idCongressLimpo.length > 0 ? 'vinculado' : 'pendente_envio',
            ultimoSyncEm: null,
            percentualExecucaoCongress: null,
          }
        : criarCongressLinkVazio();

      salvarOkrLocal({
        pastaSigla: form.pastaSigla,
        objetivo: form.objetivo.trim(),
        cicloReferencia: form.cicloReferencia.trim() || '2026-Q1/Q2',
        status: form.status,
        origem: 'MANUAL',
        congressLink,
        krs: krsValidos.map((kr) => ({
          descricao: kr.descricao.trim(),
          progressoPct: kr.progressoPct,
          baselineTexto: kr.baselineTexto.trim().length > 0 ? kr.baselineTexto.trim() : null,
        })),
      });
      setOkrs(carregarOkrsLocais());
    }
    setModalAberto(false);
  };

  const handleAtualizarStatus = (okrId: string, status: OkrStatusApi) => {
    setOkrs(atualizarOkrLocal(okrId, { status }));
  };

  const handleAtualizarProgressoKr = (
    okr: OkrSalvoPasta,
    krId: string,
    progressoPct: number
  ) => {
    const novosKrs = okr.krs.map((kr) =>
      kr.id === krId ? { ...kr, progressoPct } : kr
    );
    const media =
      novosKrs.length > 0
        ? Math.round(
            novosKrs.reduce((acc, item) => acc + item.progressoPct, 0) /
              novosKrs.length
          )
        : 0;
    const novoStatus: OkrStatusApi =
      media === 100
        ? 'CONCLUIDO'
        : media > 0
          ? 'EM_ANDAMENTO'
          : 'PLANEJADO';
    setOkrs(atualizarOkrLocal(okr.id, { krs: novosKrs, status: novoStatus }));
  };

  const handleExcluir = (id: string) => {
    setOkrs(excluirOkrLocal(id));
    setConfirmandoExclusaoId(null);
  };

  const handleRestaurarPadrao = () => {
    setOkrs(restaurarOkrsPadrao());
    setConfirmandoReset(false);
  };

  return (
    <div className="space-y-6">
      <AvisoModeloReferenciaBanner />

      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            OKRs por Pasta
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Gestão interativa de objetivos e resultados-chave por Pasta (salvos localmente no navegador),
            integrada aos rascunhos de alavancagem da aba Governança.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {confirmandoReset ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-xs">
              <span className="font-medium text-amber-950">Restaurar iniciais?</span>
              <button
                type="button"
                onClick={handleRestaurarPadrao}
                className="px-2 py-0.5 font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded"
              >
                Sim
              </button>
              <button
                type="button"
                onClick={() => setConfirmandoReset(false)}
                className="px-2 py-0.5 font-medium text-slate-700 hover:text-slate-900"
              >
                Não
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmandoReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar modelo
            </button>
          )}

          <button
            type="button"
            onClick={() => abrirNovoOkr()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Novo OKR
          </button>
        </div>
      </div>

      {/* KPIs Consolidados */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">OKRs Ativos</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {resumo.totalOkrs}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {resumo.totalKrs} Key Results monitorados
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Cobertura de Pastas</p>
          <p className="mt-1 text-2xl font-bold text-teal-800 tabular-nums">
            {resumo.pastasComOkr} / {PASTAS_JOINVILLE_CATALOGO.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {resumo.pastasSemOkr} Pastas ainda sem OKR cadastrado
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Progresso Médio</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {resumo.progressoMedio}%
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-teal-600 rounded-full transition-all"
              style={{ width: `${resumo.progressoMedio}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Originados de Alavancas</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {okrs.filter((o) => o.origem === 'ALAVANCA_RANKING' || o.origem === 'CONSULTOR_PASTA').length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Promovidos da aba Governança
          </p>
        </div>
      </div>

      {/* Navegação de abas + Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start">
            <button
              type="button"
              onClick={() => setAbaAtiva('matriz')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                abaAtiva === 'matriz'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Matriz das 25 Pastas
            </button>
            <button
              type="button"
              onClick={() => setAbaAtiva('lista')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                abaAtiva === 'lista'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lista Detalhada ({okrsFiltrados.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar Pasta, objetivo ou KR..."
                className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filtrar por Pasta"
              value={siglaFiltro}
              onChange={(e) => setSiglaFiltro(e.target.value)}
              className="px-2.5 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
            >
              <option value="">Todas as 25 Pastas</option>
              {PASTAS_JOINVILLE_CATALOGO.map((p) => (
                <option key={p.sigla} value={p.sigla}>
                  {p.sigla} — {p.nome}
                </option>
              ))}
            </select>

            {abaAtiva === 'lista' && (
              <select
                aria-label="Filtrar por status"
                value={statusFiltro}
                onChange={(e) => setStatusFiltro(e.target.value)}
                className="px-2.5 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
              >
                <option value="">Todos os status</option>
                <option value="PLANEJADO">Planejado</option>
                <option value="EM_ANDAMENTO">Em andamento</option>
                <option value="CONCLUIDO">Concluído</option>
              </select>
            )}

            {(siglaFiltro || statusFiltro || busca) && (
              <button
                type="button"
                onClick={() => {
                  setSiglaFiltro('');
                  setStatusFiltro('');
                  setBusca('');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <X className="w-3.5 h-3.5" />
                Limpar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Aba 1: Matriz das 25 Pastas */}
      {abaAtiva === 'matriz' ? (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {matrizFiltrada.map((pasta) => {
            const temOkrs = pasta.totalOkrs > 0;
            const ehSitec = pasta.sigla === 'SITEC';
            return (
              <div
                key={pasta.sigla}
                className={`border rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors ${
                  temOkrs
                    ? 'bg-white border-slate-200 hover:border-teal-500'
                    : 'bg-slate-50/70 border-slate-200/80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${
                            ehSitec
                              ? 'border-teal-300 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-slate-100 text-slate-800'
                          }`}
                        >
                          {pasta.sigla}
                        </span>
                        <span className="text-[10px] font-medium uppercase text-slate-500">
                          {pasta.tipo === 'INDIRETA' ? 'Indireta' : 'Direta'}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-xs font-semibold text-slate-900 leading-snug">
                        {pasta.nome}
                      </h3>
                    </div>

                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded border tabular-nums whitespace-nowrap ${
                        temOkrs
                          ? 'border-teal-200 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      {pasta.totalOkrs} OKR{pasta.totalOkrs === 1 ? '' : 's'}
                    </span>
                  </div>

                  {temOkrs ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                        <span>{pasta.totalKrs} KRs vinculados</span>
                        <span className="font-semibold text-slate-900">
                          {pasta.progressoMedio}% concluído
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full transition-all"
                          style={{ width: `${pasta.progressoMedio}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 pt-0.5 leading-relaxed">
                        {pasta.okrs[0].objetivo}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                      Nenhum OKR cadastrado para esta Pasta ainda.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  {temOkrs ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSiglaFiltro(pasta.sigla);
                        setAbaAtiva('lista');
                      }}
                      className="text-xs font-semibold text-teal-800 hover:text-teal-950"
                    >
                      Gerenciar OKRs →
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">Sem metas ativas</span>
                  )}
                  <button
                    type="button"
                    onClick={() => abrirNovoOkr(pasta.sigla)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-md transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Criar OKR
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        /* Aba 2: Lista Detalhada com Edição e Sliders de Progresso */
        <section className="space-y-4">
          {okrsFiltrados.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <Target className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  Nenhum OKR encontrado neste filtro
                </h3>
                <p className="text-xs text-slate-500">
                  Crie um novo OKR manualmente ou gere a partir dos indicadores de alta alavancagem na aba Governança.
                </p>
              </div>
              <button
                type="button"
                onClick={() => abrirNovoOkr(siglaFiltro || undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar OKR {siglaFiltro ? `para ${siglaFiltro}` : ''}
              </button>
            </div>
          ) : (
            okrsFiltrados.map((okr) => {
              const progresso = calcularProgressoOkr(okr);
              const metaStatus = STATUS_META[okr.status];
              return (
                <article
                  key={okr.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${
                            okr.pastaSigla === 'SITEC'
                              ? 'border-teal-300 bg-teal-50 text-teal-900'
                              : 'border-slate-200 bg-slate-100 text-slate-800'
                          }`}
                        >
                          {okr.pastaSigla}
                        </span>
                        <span className="text-xs font-medium text-slate-600">
                          {okr.pastaNome}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                          Ciclo {okr.cicloReferencia}
                        </span>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-600">
                          {ORIGEM_LABEL[okr.origem]}
                        </span>
                        {okr.scoreAlavancagem !== undefined && (
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-teal-200 bg-teal-50 text-teal-900 tabular-nums">
                            Alavancagem {okr.scoreAlavancagem}/100
                          </span>
                        )}
                        {okr.alertaClpPilar && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-800">
                            CLP: {okr.alertaClpPilar}
                          </span>
                        )}
                        {(() => {
                          const congress = okr.congressLink ?? criarCongressLinkVazio();
                          const vinculado =
                            congress.statusSincronizacao === 'vinculado' &&
                            congress.congressProjetoId !== null;
                          if (vinculado) {
                            return isUrlSeguraCongress(congress.congressUrl) ? (
                              <a
                                href={congress.congressUrl!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100"
                              >
                                <Link2 className="w-3 h-3" />
                                Congress #{congress.congressProjetoId}
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-900">
                                <Link2 className="w-3 h-3" />
                                Congress #{congress.congressProjetoId}
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-600">
                              Congress: Não vinculado
                            </span>
                          );
                        })()}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {okr.objetivo}
                      </h3>

                      {okr.indicadorOrigem && (
                        <p className="text-xs text-slate-500">
                          Indicador vinculado:{' '}
                          <span className="font-medium text-slate-700">
                            {okr.indicadorOrigem}
                          </span>
                        </p>
                      )}

                      {okr.indicesImpactados && okr.indicesImpactados.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          {okr.indicesImpactados.map((idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-slate-200 bg-slate-50 text-slate-700"
                            >
                              {idx}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label="Status do OKR"
                        value={okr.status}
                        onChange={(e) =>
                          handleAtualizarStatus(okr.id, e.target.value as OkrStatusApi)
                        }
                        className={`px-2.5 py-1 text-xs font-semibold rounded-lg border focus:outline-none ${metaStatus.badgeClass}`}
                      >
                        <option value="PLANEJADO">Planejado</option>
                        <option value="EM_ANDAMENTO">Em andamento</option>
                        <option value="CONCLUIDO">Concluído</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => abrirEdicaoOkr(okr)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar
                      </button>

                      {confirmandoExclusaoId === okr.id ? (
                        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-300 bg-rose-50 text-xs">
                          <button
                            type="button"
                            onClick={() => handleExcluir(okr.id)}
                            className="font-semibold text-rose-800 hover:underline"
                          >
                            Confirmar
                          </button>
                          <span className="text-rose-300">|</span>
                          <button
                            type="button"
                            onClick={() => setConfirmandoExclusaoId(null)}
                            className="text-slate-600 hover:text-slate-900"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label="Excluir OKR"
                          onClick={() => setConfirmandoExclusaoId(okr.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Barra geral de progresso */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600">
                        Avanço consolidado dos KRs
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {progresso}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          progresso === 100 ? 'bg-emerald-600' : 'bg-teal-600'
                        }`}
                        style={{ width: `${progresso}%` }}
                      />
                    </div>
                  </div>

                  {/* Lista interativa de Key Results */}
                  <div className="space-y-2.5 pt-1">
                    {okr.krs.map((kr, idx) => (
                      <div
                        key={kr.id}
                        className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3 text-xs">
                          <div className="space-y-0.5">
                            <p className="text-slate-800 leading-relaxed">
                              <span className="font-mono font-bold text-teal-800 mr-1.5">
                                KR{idx + 1}:
                              </span>
                              {kr.descricao}
                            </p>
                            {kr.baselineTexto !== undefined && (
                              <p className="text-[11px] font-mono text-slate-500">
                                Baseline: {kr.baselineTexto ?? 'null'}
                              </p>
                            )}
                          </div>
                          <span className="font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {kr.progressoPct}%
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            aria-label={`Progresso do KR ${idx + 1}`}
                            value={kr.progressoPct}
                            onChange={(e) =>
                              handleAtualizarProgressoKr(
                                okr,
                                kr.id,
                                Number(e.target.value)
                              )
                            }
                            className="flex-1 accent-teal-700 cursor-pointer"
                          />
                          {kr.progressoPct === 100 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                              <Check className="w-3.5 h-3.5" />
                              Atingido
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* Modal Criar / Editar OKR */}
      {modalAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-okr-crud-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setModalAberto(false)}
        >
          <form
            onSubmit={handleSalvarForm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <h2
                id="modal-okr-crud-titulo"
                className="text-sm font-bold text-slate-900"
              >
                {form.idEdicao ? 'Editar OKR da Pasta' : 'Novo OKR por Pasta'}
              </h2>
              <button
                type="button"
                onClick={() => setModalAberto(false)}
                aria-label="Fechar"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">
                    Pasta responsável
                  </span>
                  <select
                    value={form.pastaSigla}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, pastaSigla: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  >
                    {PASTAS_JOINVILLE_CATALOGO.map((p) => (
                      <option key={p.sigla} value={p.sigla}>
                        {p.sigla} — {p.nome}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Ciclo</span>
                  <input
                    type="text"
                    value={form.cicloReferencia}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        cicloReferencia: e.target.value,
                      }))
                    }
                    placeholder="2026-Q1/Q2"
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Objetivo</span>
                <textarea
                  required
                  rows={2}
                  value={form.objetivo}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, objetivo: e.target.value }))
                  }
                  placeholder="Descreva o objetivo estratégico da Pasta..."
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </label>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Key Results (KRs)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        krs: [
                          ...prev.krs,
                          {
                            id: `kr-new-${Date.now()}`,
                            descricao: '',
                            progressoPct: 0,
                            baselineTexto: '',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar KR
                  </button>
                </div>

                {form.krs.map((kr, idx) => (
                  <div
                    key={kr.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <span className="pt-2 font-mono text-xs font-bold text-teal-800 shrink-0">
                        KR{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={kr.descricao}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            krs: prev.krs.map((item) =>
                              item.id === kr.id
                                ? { ...item, descricao: e.target.value }
                                : item
                            ),
                          }))
                        }
                        placeholder="Resultado-chave mensurável..."
                        className="flex-1 px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                      />
                      {form.krs.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remover KR"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              krs: prev.krs.filter((item) => item.id !== kr.id),
                            }))
                          }
                          className="p-2 text-slate-400 hover:text-rose-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={kr.baselineTexto}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          krs: prev.krs.map((item) =>
                            item.id === kr.id
                              ? { ...item, baselineTexto: e.target.value }
                              : item
                          ),
                        }))
                      }
                      placeholder="Baseline atual (opcional — vazio salva null)"
                      className="w-full px-3 py-1.5 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                    />
                  </div>
                ))}
              </div>

              {/* Vínculo Congress (Opcional — Fase 1) */}
              <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/35 p-3 space-y-2.5">
                <p className="text-xs font-semibold text-indigo-950">
                  Vínculo Congress (Opcional — vazio mantém <code className="font-mono">null</code>)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      ID do Projeto no Congress
                    </span>
                    <input
                      type="text"
                      value={form.congressProjetoId}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, congressProjetoId: e.target.value }))
                      }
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
                      value={form.congressUrl}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, congressUrl: e.target.value }))
                      }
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
                onClick={() => setModalAberto(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!form.objetivo.trim()}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                {form.idEdicao ? 'Salvar alterações' : 'Criar OKR'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
