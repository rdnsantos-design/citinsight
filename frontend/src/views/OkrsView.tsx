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
  atualizarOkr,
  calcularProgressoOkr,
  carregarOkrs,
  criarCongressLinkVazio,
  excluirOkr,
  calcularProgressoMedio,
  cicloPadrao,
  enviarMetaDoNavegador,
  listarMetasDoNavegador,
  mensagemDeErro,
  obterModeloOkr,
  sincronizarMetas,
  salvarOkr,
  type AcaoPlano,
  type OkrOrigemLocal,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
import { AcessoLeitura } from '../components/metas/AcessoLeitura';
import {
  AcessoMetas,
  ControleProgresso,
  ErroAoSalvarMeta,
  useEstadoMetas,
} from '../components/metas/AcessoMetas';
import {
  CamposAlvo,
  CamposResponsavelPrazo,
  ResponsavelPrazo,
  comUnidade,
  descreverAlvo,
  escreverNumeroPtBr,
  lerNumeroPtBr,
} from '../components/metas/CamposMeta';
import { PropostaIA } from '../components/metas/PropostaIA';
import {
  EditorPlano,
  EvolucaoMeta,
  MedicaoKr,
  PlanoDeAcao,
  krTemMedicao,
} from '../components/metas/CicloMeta';
import type { PropostaOkr } from '../services/metasApi';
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

interface OkrFormState {
  idEdicao: string | null;
  versaoEdicao: number | null;
  pastaSigla: string;
  objetivo: string;
  cicloReferencia: string;
  responsavel: string;
  prazo: string;
  status: OkrStatusApi;
  congressProjetoId: string;
  congressUrl: string;
  krs: Array<{
    id: string;
    descricao: string;
    progressoPct: number | null;
    metaTexto?: string | null;
    baselineTexto: string;
    valorAlvo: string;
    unidadeAlvo: string;
    valorInicial?: number | null;
    valorAtual?: number | null;
    medidoEm?: string | null;
  }>;
  planoAcao: AcaoPlano[];
  /** Preenchido quando o rascunho veio da IA. */
  proposta: PropostaOkr | null;
}

const FORM_INICIAL = (pastaSigla = 'SITEC'): OkrFormState => ({
  idEdicao: null,
  versaoEdicao: null,
  pastaSigla,
  objetivo: '',
  cicloReferencia: cicloPadrao(),
  responsavel: '',
  prazo: '',
  status: 'PLANEJADO',
  congressProjetoId: '',
  congressUrl: '',
  krs: [
    { id: 'kr-new-1', descricao: '', progressoPct: 0, baselineTexto: '', valorAlvo: '', unidadeAlvo: '' },
    { id: 'kr-new-2', descricao: '', progressoPct: 0, baselineTexto: '', valorAlvo: '', unidadeAlvo: '' },
  ],
  planoAcao: [],
  proposta: null,
});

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

  const [modalAberto, setModalAberto] = useState<boolean>(false);
  const [form, setForm] = useState<OkrFormState>(() => FORM_INICIAL('SITEC'));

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

  const abrirNovoOkr = (pastaSigla?: string) => {
    setErro(null);
    setForm(FORM_INICIAL(pastaSigla || siglaFiltro || 'SITEC'));
    setModalAberto(true);
  };

  const abrirEdicaoOkr = (okr: OkrSalvoPasta) => {
    setErro(null);
    setForm({
      idEdicao: okr.id,
      versaoEdicao: okr.versao ?? null,
      pastaSigla: okr.pastaSigla,
      objetivo: okr.objetivo,
      cicloReferencia: okr.cicloReferencia,
      responsavel: okr.responsavel ?? '',
      prazo: okr.prazo ?? '',
      status: okr.status,
      congressProjetoId: okr.congressLink?.congressProjetoId ?? '',
      congressUrl: okr.congressLink?.congressUrl ?? '',
      krs:
        okr.krs.length > 0
          ? okr.krs.map((kr) => ({
              id: kr.id,
              descricao: kr.descricao,
              progressoPct: kr.progressoPct,
              metaTexto: kr.metaTexto,
              baselineTexto: kr.baselineTexto ?? '',
              valorAlvo: escreverNumeroPtBr(kr.valorAlvo),
              unidadeAlvo: kr.unidadeAlvo ?? '',
              valorInicial: kr.valorInicial,
              valorAtual: kr.valorAtual,
              medidoEm: kr.medidoEm,
            }))
          : [{ id: `kr-${Date.now()}`, descricao: '', progressoPct: 0, baselineTexto: '', valorAlvo: '', unidadeAlvo: '' }],
      planoAcao: okr.planoAcao ?? [],
      proposta: null,
    });
    setModalAberto(true);
  };

  const modeloDaPasta = form.idEdicao ? null : obterModeloOkr(form.pastaSigla);

  const preencherComModelo = () => {
    if (!modeloDaPasta) return;
    setForm((prev) => ({
      ...prev,
      objetivo: modeloDaPasta.objetivo,
      krs: modeloDaPasta.krs.map((kr) => ({
        id: kr.id,
        descricao: kr.descricao,
        progressoPct: 0,
        metaTexto: kr.metaTexto,
        baselineTexto: '',
        valorAlvo: '',
        unidadeAlvo: '',
      })),
    }));
  };

  const preencherComProposta = (proposta: PropostaOkr) => {
    setForm((prev) => ({
      ...prev,
      objetivo: proposta.objetivo,
      krs: proposta.resultados.map((r, idx) => ({
        id: `kr-ia-${Date.now()}-${idx}`,
        descricao: r.descricao,
        progressoPct: 0,
        baselineTexto:
          r.valor_inicial === null
            ? 'Medir antes de começar'
            : `${comUnidade(r.valor_inicial, r.unidade)} (${r.ponto_de_partida})`,
        valorAlvo: escreverNumeroPtBr(r.valor_alvo),
        unidadeAlvo: r.unidade,
        valorInicial: r.valor_inicial,
      })),
      planoAcao: proposta.acoes,
      proposta,
    }));
  };

  const handleSalvarForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.objetivo.trim() || salvando) return;
    let gravou: boolean;

    const krsValidos = form.krs.filter((kr) => kr.descricao.trim().length > 0);
    const planoLimpo = form.planoAcao
      .map((item) => ({ ...item, acao: item.acao.trim() }))
      .filter((item) => item.acao.length > 0);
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

      const idEdicao = form.idEdicao;
      gravou = await executar(() =>
        atualizarOkr(idEdicao, {
          pastaSigla: form.pastaSigla,
          objetivo: form.objetivo.trim(),
          cicloReferencia: form.cicloReferencia.trim() || cicloPadrao(),
          responsavel: form.responsavel.trim() || null,
          prazo: form.prazo || null,
          status: form.status,
          congressLink,
          krs: krsValidos.map((kr) => ({
            id: kr.id,
            descricao: kr.descricao.trim(),
            progressoPct: kr.progressoPct,
            metaTexto: kr.metaTexto,
            valorAlvo: lerNumeroPtBr(kr.valorAlvo),
            unidadeAlvo: kr.unidadeAlvo.trim() || null,
            baselineTexto: kr.baselineTexto.trim().length > 0 ? kr.baselineTexto.trim() : null,
            ...(kr.valorInicial === undefined ? {} : { valorInicial: kr.valorInicial }),
            ...(kr.valorAtual === undefined ? {} : { valorAtual: kr.valorAtual }),
            ...(kr.medidoEm === undefined ? {} : { medidoEm: kr.medidoEm }),
          })),
          ...(form.planoAcao.length > 0 || okrAnterior?.planoAcao
            ? { planoAcao: planoLimpo }
            : {}),
        }, form.versaoEdicao)
      );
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

      gravou = await executar(() =>
        salvarOkr({
          pastaSigla: form.pastaSigla,
          objetivo: form.objetivo.trim(),
          cicloReferencia: form.cicloReferencia.trim() || cicloPadrao(),
          responsavel: form.responsavel,
          prazo: form.prazo,
          status: form.status,
          origem: form.proposta ? 'CONSULTOR_PASTA' : 'MANUAL',
          ...(form.proposta
            ? {
                indicadorOrigem: form.proposta.indicador.nome,
                indicadorEstrategicoId: form.proposta.indicador.id,
              }
            : {}),
          planoAcao: planoLimpo,
          congressLink,
          krs: krsValidos.map((kr) => ({
            descricao: kr.descricao.trim(),
            progressoPct: kr.progressoPct,
            metaTexto: kr.metaTexto,
            valorAlvo: lerNumeroPtBr(kr.valorAlvo),
            unidadeAlvo: kr.unidadeAlvo,
            valorInicial: kr.valorInicial,
            baselineTexto: kr.baselineTexto.trim().length > 0 ? kr.baselineTexto.trim() : null,
          })),
        })
      );
    }
    if (gravou) setModalAberto(false);
  };

  const handleAtualizarStatus = (okrId: string, status: OkrStatusApi) => {
    void executar(() => atualizarOkr(okrId, { status }));
  };

  const handleAtualizarProgressoKr = async (
    okr: OkrSalvoPasta,
    krId: string,
    progressoPct: number,
    medicao: { valorAtual?: number; medidoEm?: string } = {}
  ) => {
    const novosKrs = okr.krs.map((kr) =>
      kr.id === krId ? { ...kr, progressoPct, ...medicao } : kr
    );
    const media = calcularProgressoOkr({ ...okr, krs: novosKrs }) ?? 0;
    const novoStatus: OkrStatusApi =
      media === 100
        ? 'CONCLUIDO'
        : media > 0
          ? 'EM_ANDAMENTO'
          : 'PLANEJADO';
    const gravou = await executar(() =>
      atualizarOkr(okr.id, { krs: novosKrs, status: novoStatus })
    );
    if (!gravou) throw new Error('progresso não gravado');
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

      {(edicaoLivre === false || (erro && !modalAberto)) && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 space-y-2">
          <AcessoMetas />
          {!modalAberto && <ErroAoSalvarMeta mensagem={erro} />}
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
              const progresso = calcularProgressoOkr(okr);
              const metaStatus = STATUS_META[okr.status];
              const editavel = podeEditar && Boolean(okr.versao);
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
                        disabled={!editavel || salvando}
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

                      {editavel && (
                      <button
                        type="button"
                        onClick={() => abrirEdicaoOkr(okr)}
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

                  {/* Barra geral de progresso */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600">
                        Avanço consolidado dos KRs
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {progresso === null ? '—' : `${progresso}%`}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          progresso === 100 ? 'bg-emerald-600' : 'bg-teal-600'
                        }`}
                        style={{ width: `${progresso ?? 0}%` }}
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
                            {descreverAlvo(kr) && (
                              <p className="text-[11px] text-slate-600">
                                Alvo:{' '}
                                <span className="font-semibold text-slate-800">{descreverAlvo(kr)}</span>
                              </p>
                            )}
                            {kr.baselineTexto !== undefined && (
                              <p className="text-[11px] font-mono text-slate-500">
                                Baseline: {kr.baselineTexto ?? 'null'}
                              </p>
                            )}
                          </div>
                          <span className="font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {kr.progressoPct === null ? '—' : `${kr.progressoPct}%`}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          {krTemMedicao(kr) ? (
                            <MedicaoKr
                              kr={kr}
                              rotulo={`KR ${idx + 1}`}
                              desativado={!editavel || salvando}
                              onGravar={(progresso, medicao) =>
                                handleAtualizarProgressoKr(okr, kr.id, progresso, medicao)
                              }
                            />
                          ) : (
                            <ControleProgresso
                              rotulo={`Progresso do KR ${idx + 1}`}
                              valor={kr.progressoPct ?? 0}
                              desativado={!editavel || salvando}
                              onGravar={(valor) => handleAtualizarProgressoKr(okr, kr.id, valor)}
                            />
                          )}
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

                  {okr.planoAcao && okr.planoAcao.length > 0 && <PlanoDeAcao okr={okr} />}
                  <EvolucaoMeta okr={okr} />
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
            onSubmit={(e) => void handleSalvarForm(e)}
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
                      setForm((prev) =>
                        prev.proposta
                          ? { ...FORM_INICIAL(e.target.value), cicloReferencia: prev.cicloReferencia }
                          : { ...prev, pastaSigla: e.target.value }
                      )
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
                    placeholder={cicloPadrao()}
                    className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </label>
              </div>

              {!form.idEdicao && podeEditar && (
                <PropostaIA
                  key={form.pastaSigla}
                  pastaSigla={form.pastaSigla}
                  ciclo={form.cicloReferencia.trim() || cicloPadrao()}
                  proposta={form.proposta}
                  onProposta={preencherComProposta}
                />
              )}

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

              <CamposResponsavelPrazo
                responsavel={form.responsavel}
                prazo={form.prazo}
                onResponsavel={(responsavel) => setForm((prev) => ({ ...prev, responsavel }))}
                onPrazo={(prazo) => setForm((prev) => ({ ...prev, prazo }))}
              />

              {modeloDaPasta && !form.proposta && (
                <button
                  type="button"
                  onClick={preencherComModelo}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:text-teal-950"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Preencher com o modelo de redação da {modeloDaPasta.pastaSigla}
                </button>
              )}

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
                            valorAlvo: '',
                            unidadeAlvo: '',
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
                        required={Boolean(kr.valorAlvo.trim() || kr.unidadeAlvo.trim())}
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
                    <CamposAlvo
                      rotulo={`KR${idx + 1}`}
                      valor={kr.valorAlvo}
                      unidade={kr.unidadeAlvo}
                      onValor={(valorAlvo) =>
                        setForm((prev) => ({
                          ...prev,
                          krs: prev.krs.map((item) =>
                            item.id === kr.id ? { ...item, valorAlvo } : item
                          ),
                        }))
                      }
                      onUnidade={(unidadeAlvo) =>
                        setForm((prev) => ({
                          ...prev,
                          krs: prev.krs.map((item) =>
                            item.id === kr.id ? { ...item, unidadeAlvo } : item
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>

              {form.planoAcao.length > 0 && (
                <EditorPlano
                  plano={form.planoAcao}
                  onMudar={(planoAcao) => setForm((prev) => ({ ...prev, planoAcao }))}
                />
              )}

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

            <div className="px-5 pb-3 space-y-2 empty:hidden">
              {!podeEditar && <AcessoMetas />}
              <ErroAoSalvarMeta mensagem={erro} />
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
                disabled={!form.objetivo.trim() || salvando}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                {salvando ? 'Salvando…' : form.idEdicao ? 'Salvar alterações' : 'Criar OKR'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
