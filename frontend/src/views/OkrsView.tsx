import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  ExternalLink,
  Link2,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { OkrStatusApi } from '../services/api';
import {
  OKRS_UPDATED_EVENT,
  PASTAS_JOINVILLE_CATALOGO,
  atualizarOkr,
  carregarOkrs,
  criarCongressLinkVazio,
  excluirOkr,
  calcularProgressoMedio,
  enviarMetaDoNavegador,
  listarMetasDoNavegador,
  mensagemDeErro,
  sincronizarMetas,
  type OkrOrigemLocal,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
import { AcessoLeitura } from '../components/metas/AcessoLeitura';
import {
  AcessoMetas,
  ErroAoSalvarMeta,
  useEstadoMetas,
} from '../components/metas/AcessoMetas';
import { ResponsavelPrazo } from '../components/metas/CamposMeta';
import { FormularioMeta, type FormularioMetaProps } from '../components/metas/FormularioMeta';
import { dadoCongelado } from '../data/dadosDesatualizados';
import { ResultadosMeta } from '../components/metas/ResultadosMeta';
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
  REFERENCIA_JOINVILLE: 'Modelo (não pactuado)',
  MANUAL: 'Criado manualmente',
};

function isUrlSeguraCongress(url: string | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

export const OkrsView: React.FC<OkrsViewProps> = ({
  pastaInicialSigla,
  onLimparPastaInicial,
}) => {
  const [okrs, setOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrs());
  const [abaAtiva, setAbaAtiva] = useState<AbaOkrs>(
    pastaInicialSigla ? 'lista' : 'matriz'
  );
  const [siglaFiltro, setSiglaFiltro] = useState<string>(pastaInicialSigla ?? '');
  const [statusFiltro, setStatusFiltro] = useState<string>('');
  const [busca, setBusca] = useState<string>('');
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<string | null>(null);
  const { situacao, conhecidas, podeEditar, edicaoLivre } = useEstadoMetas();
  const [metasDoNavegador, setMetasDoNavegador] = useState(() => listarMetasDoNavegador());
  const [salvando, setSalvando] = useState<boolean>(false);
  const [erro, setErro] = useState<string | null>(null);

  const [formulario, setFormulario] = useState<Omit<FormularioMetaProps, 'onFechar'> | null>(null);

  useEffect(() => {
    const sync = () => {
      setOkrs(carregarOkrs());
      setMetasDoNavegador(listarMetasDoNavegador());
    };
    window.addEventListener(OKRS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    void sincronizarMetas();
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
          okr.responsavel ?? '',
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
      const progressoMedio = calcularProgressoMedio(lista);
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
    const progressoMedio = calcularProgressoMedio(okrs);
    return { totalOkrs, totalKrs, pastasComOkr, pastasSemOkr, progressoMedio };
  }, [okrs]);

  /** Grava no servidor e mostra a falha na tela. Devolve se deu certo. */
  const executar = async (operacao: () => Promise<unknown>): Promise<boolean> => {
    setSalvando(true);
    setErro(null);
    try {
      await operacao();
      return true;
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const abrirNovoOkr = (pastaSigla?: string) =>
    setFormulario({ pastaSigla: pastaSigla || siglaFiltro || 'SITEC' });

  const handleAtualizarStatus = (okrId: string, status: OkrStatusApi) => {
    void executar(() => atualizarOkr(okrId, { status }));
  };

  const handleExcluir = (id: string) => {
    void executar(() => excluirOkr(id));
    setConfirmandoExclusaoId(null);
  };

  return (
    <div className="space-y-6">
      <AvisoModeloReferenciaBanner />

      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Metas e Projetos
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Gestão de metas, resultados-chave (OKRs) e vínculos de projetos por Pasta.
            {edicaoLivre === false && ' A equipe central edita; as demais pessoas consultam.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {podeEditar && (
          <button
            type="button"
            onClick={() => abrirNovoOkr()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Novo OKR
          </button>
          )}
        </div>
      </div>

      {(edicaoLivre === false || erro) && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 space-y-2">
          <AcessoMetas />
          <ErroAoSalvarMeta mensagem={erro} />
        </div>
      )}

      <AcessoLeitura />

      {situacao !== 'atualizada' && situacao !== 'sem_codigo' && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
        >
          <span>
            {situacao === 'carregando'
              ? 'Buscando as metas no servidor. Isso pode levar até um minuto.'
              : 'O servidor não respondeu.'}{' '}
            {conhecidas
              ? 'Por enquanto, você vê a última versão recebida neste navegador.'
              : 'As metas ainda não foram carregadas.'}
          </span>
          {situacao === 'indisponivel' && (
            <button
              type="button"
              onClick={() => void sincronizarMetas()}
              className="px-2.5 py-1 font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md"
            >
              Tentar de novo
            </button>
          )}
        </div>
      )}

      {podeEditar && metasDoNavegador.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Metas que estão só neste navegador
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Foram criadas antes de as metas serem compartilhadas. Envie as que valem para todos.
            </p>
          </div>
          <ul className="divide-y divide-slate-100">
            {metasDoNavegador.map((meta) => (
              <li key={meta.id} className="flex items-start justify-between gap-3 py-2 text-xs">
                <span className="text-slate-800 leading-relaxed">
                  <span className="font-mono font-bold">{meta.pastaSigla}</span> {meta.objetivo}
                </span>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void executar(() => enviarMetaDoNavegador(meta.id))}
                  className="shrink-0 px-2.5 py-1 font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-50 disabled:opacity-50 rounded-md"
                >
                  Enviar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* KPIs Consolidados */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">OKRs Ativos</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {conhecidas ? resumo.totalOkrs : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {conhecidas ? resumo.totalKrs : '—'} Key Results monitorados
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Cobertura de Pastas</p>
          <p className="mt-1 text-2xl font-bold text-teal-800 tabular-nums">
            {conhecidas ? resumo.pastasComOkr : '—'} / {PASTAS_JOINVILLE_CATALOGO.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {conhecidas ? resumo.pastasSemOkr : '—'} Pastas ainda sem OKR cadastrado
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Progresso Médio</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {resumo.progressoMedio === null ? '—' : `${resumo.progressoMedio}%`}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-teal-600 rounded-full transition-all"
              style={{ width: `${resumo.progressoMedio ?? 0}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Originados de Indicadores</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {conhecidas
              ? okrs.filter(
                  (o) => o.origem === 'ALAVANCA_RANKING' || o.origem === 'CONSULTOR_PASTA'
                ).length
              : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Vindos da Governança ou da IA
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
              Lista Detalhada ({conhecidas ? okrsFiltrados.length : '—'})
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
              className="max-w-full px-2.5 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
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
                className="max-w-full px-2.5 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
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
                      {conhecidas ? pasta.totalOkrs : '—'} OKR{pasta.totalOkrs === 1 ? '' : 's'}
                    </span>
                  </div>

                  {temOkrs ? (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                        <span>{pasta.totalKrs} KRs vinculados</span>
                        <span className="font-semibold text-slate-900">
                          {pasta.progressoMedio === null
                            ? 'Sem progresso informado'
                            : `${pasta.progressoMedio}% concluído`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-teal-600 rounded-full transition-all"
                          style={{ width: `${pasta.progressoMedio ?? 0}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 pt-0.5 leading-relaxed">
                        {pasta.okrs[0].objetivo}
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                      {conhecidas
                        ? 'Nenhum OKR cadastrado para esta Pasta ainda.'
                        : 'Metas ainda não carregadas.'}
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
                      {podeEditar ? 'Gerenciar OKRs →' : 'Ver OKRs →'}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      {conhecidas ? 'Sem metas ativas' : '—'}
                    </span>
                  )}
                  {podeEditar && (
                  <button
                    type="button"
                    onClick={() => abrirNovoOkr(pasta.sigla)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-md transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    Criar OKR
                  </button>
                  )}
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
                  {conhecidas ? 'Nenhum OKR encontrado neste filtro' : 'Metas ainda não carregadas'}
                </h3>
                <p className="text-xs text-slate-500">
                  Crie um novo OKR manualmente ou gere a partir dos indicadores de alta alavancagem na aba Governança.
                </p>
              </div>
              {podeEditar && (
              <button
                type="button"
                onClick={() => abrirNovoOkr(siglaFiltro || undefined)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar OKR {siglaFiltro ? `para ${siglaFiltro}` : ''}
              </button>
              )}
            </div>
          ) : (
            okrsFiltrados.map((okr) => {
              const metaStatus = STATUS_META[okr.status];
              const editavel = podeEditar && Boolean(okr.versao);
              const congelada = dadoCongelado(okr.indicadorEstrategicoId) !== null;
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

                      <ResponsavelPrazo okr={okr} />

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
                        disabled={!editavel || salvando || congelada}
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

                      {editavel && !congelada && (
                      <button
                        type="button"
                        onClick={() => setFormulario({ pastaSigla: okr.pastaSigla, okr })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      )}

                      {!editavel ? null : confirmandoExclusaoId === okr.id ? (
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

                  <ResultadosMeta okr={okr} editavel={editavel} />
                </article>
              );
            })
          )}
        </section>
      )}

      {formulario && (
        <FormularioMeta {...formulario} onFechar={() => setFormulario(null)} />
      )}
    </div>
  );
};
