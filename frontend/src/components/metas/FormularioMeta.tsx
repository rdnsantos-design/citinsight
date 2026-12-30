import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, X } from 'lucide-react';
import type { OkrStatusApi } from '../../services/api';
import type { IndicadorParaProposta, PropostaOkr } from '../../services/metasApi';
import type { CongressLink } from '../../types/pastaConsultor';
import { MODULOS, type ModuloId } from '../../navegacao/modulos';
import type { StatusCoberturaOperacional } from '../../data/lacunasOperacionaisData';
import {
  PASTAS_JOINVILLE_CATALOGO,
  atualizarOkr,
  cicloPadrao,
  fimDoCicloPadrao,
  criarCongressLinkVazio,
  mensagemDeErro,
  obterModeloOkr,
  salvarOkr,
  type AcaoPlano,
  type OkrOrigemLocal,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from './AcessoMetas';
import {
  CamposAlvo,
  CamposResponsavelPrazo,
  comUnidade,
  escreverNumeroPtBr,
  lerNumeroPtBr,
} from './CamposMeta';
import { EditorPlano } from './CicloMeta';
import { PropostaIA } from './PropostaIA';
import { BOTAO, BOTAO_PRINCIPAL } from '../prefeita/estilos';

/** De onde a meta nasceu: um indicador da árvore ou uma sugestão do consultor. */
export interface ContextoMeta {
  origem: OkrOrigemLocal;
  indicadorId?: string | null;
  indicadorNome?: string;
  indiceNome?: string;
  /** Indicador medido que a IA pode usar; null quando ainda não há nenhum. */
  indicadorPropostaId?: string | null;
  /** A meta não é sobre um indicador medido: o formulário não oferece proposta da IA. */
  semPropostaIa?: boolean;
  scoreAlavancagem?: number;
  statusFepese?: StatusCoberturaOperacional;
  indicesImpactados?: string[];
  alertaClpPilar?: string;
  objetivo?: string;
  resultados?: string[];
  /** Sem ele, vale o semestre corrente. */
  ciclo?: string;
  /** Ações já escritas, que a pessoa pode mudar ou tirar. */
  planoAcao?: AcaoPlano[];
  /** Prazo já preenchido, que a pessoa pode mudar. */
  prazo?: string;
  /** Proposta da IA que a pessoa já leu em outra tela: o formulário abre com ela. */
  proposta?: PropostaOkr;
}

export interface FormularioMetaProps {
  pastaSigla: string;
  /** Meta em edição. Sem ela, o formulário cria uma nova. */
  okr?: OkrSalvoPasta;
  contexto?: ContextoMeta;
  pastaFixa?: boolean;
  onFechar: () => void;
  onSalvo?: (metaId: string) => void;
  /** Módulo do caso que vira meta: o formulário diz que ela vai para Gestão. */
  vindoDe?: ModuloId;
}

interface KrFormulario {
  id: string;
  descricao: string;
  progressoPct: number | null;
  metaTexto?: string | null;
  baselineTexto: string;
  valorInicial: string;
  valorAlvo: string;
  unidadeAlvo: string;
  valorAtual?: number | null;
  medidoEm?: string | null;
}

interface EstadoFormulario {
  pastaSigla: string;
  objetivo: string;
  cicloReferencia: string;
  responsavel: string;
  prazo: string;
  status: OkrStatusApi;
  congressProjetoId: string;
  congressUrl: string;
  krs: KrFormulario[];
  planoAcao: AcaoPlano[];
  /** Preenchido quando o rascunho veio da IA. */
  proposta: PropostaOkr | null;
}

function krVazio(id: string, descricao = ''): KrFormulario {
  return {
    id,
    descricao,
    progressoPct: null,
    baselineTexto: '',
    valorInicial: '',
    valorAlvo: '',
    unidadeAlvo: '',
  };
}

function formularioVazio(pastaSigla: string, contexto?: ContextoMeta): EstadoFormulario {
  const resultados = contexto?.resultados?.length ? contexto.resultados : ['', ''];
  return {
    pastaSigla,
    objetivo: contexto?.objetivo ?? '',
    cicloReferencia: contexto?.ciclo ?? cicloPadrao(),
    responsavel: '',
    // Meta que nasce de um indicador já vem com o fim do período: sem prazo, ela não pode ir à Pasta.
    prazo: contexto?.prazo ?? (contexto && !contexto.ciclo ? fimDoCicloPadrao() : ''),
    status: 'PLANEJADO',
    congressProjetoId: '',
    congressUrl: '',
    krs: resultados.map((descricao, idx) => krVazio(`kr-novo-${idx + 1}`, descricao)),
    planoAcao: contexto?.planoAcao ?? [],
    proposta: null,
  };
}

function comProposta(form: EstadoFormulario, proposta: PropostaOkr): EstadoFormulario {
  return {
    ...form,
    objetivo: proposta.objetivo,
    krs: proposta.resultados.map((r, idx) => ({
      ...krVazio(`kr-ia-${Date.now()}-${idx}`, r.descricao),
      baselineTexto:
        r.valor_inicial === null
          ? 'Medir antes de começar'
          : comUnidade(r.valor_inicial, r.unidade) + (r.ponto_de_partida ? ` (${r.ponto_de_partida})` : ''),
      valorInicial: escreverNumeroPtBr(r.valor_inicial),
      valorAlvo: escreverNumeroPtBr(r.valor_alvo),
      unidadeAlvo: r.unidade,
    })),
    planoAcao: proposta.acoes,
    proposta,
  };
}

function formularioDaMeta(okr: OkrSalvoPasta): EstadoFormulario {
  return {
    ...formularioVazio(okr.pastaSigla),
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
            valorInicial: escreverNumeroPtBr(kr.valorInicial),
            valorAlvo: escreverNumeroPtBr(kr.valorAlvo),
            unidadeAlvo: kr.unidadeAlvo ?? '',
            valorAtual: kr.valorAtual,
            medidoEm: kr.medidoEm,
          }))
        : [krVazio('kr-novo-1')],
    planoAcao: okr.planoAcao ?? [],
  };
}

/** Único formulário para criar e editar metas, usado por todas as telas. */
export const FormularioMeta: React.FC<FormularioMetaProps> = ({
  pastaSigla,
  okr,
  contexto,
  pastaFixa = false,
  onFechar,
  onSalvo,
  vindoDe,
}) => {
  const { podeEditar } = useEstadoMetas();
  // Guarda a versão aberta: se outra pessoa gravar no meio, o servidor avisa em vez de sobrepor.
  const [versaoLida] = useState(okr?.versao ?? null);
  const [form, setForm] = useState<EstadoFormulario>(() =>
    okr
      ? formularioDaMeta(okr)
      : contexto?.proposta
        ? comProposta(formularioVazio(pastaSigla, contexto), contexto.proposta)
        : formularioVazio(pastaSigla, contexto)
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);

  const modeloDaPasta = okr ? null : obterModeloOkr(form.pastaSigla);
  const semMedicao = contexto?.indicadorPropostaId === null;
  const [escolhido, setEscolhido] = useState<IndicadorParaProposta | null>(null);
  // Trocado o indicador na lista, a meta passa a ser sobre ele: o que veio com o primeiro não vale mais.
  const daMeta = form.proposta?.indicador ?? escolhido;
  const trocado =
    contexto?.indicadorPropostaId && daMeta && daMeta.id !== contexto.indicadorPropostaId ? daMeta : null;
  const doAssunto = trocado ? undefined : contexto;

  const preencherComModelo = () => {
    if (!modeloDaPasta) return;
    setForm((prev) => ({
      ...prev,
      objetivo: modeloDaPasta.objetivo,
      krs: modeloDaPasta.krs.map((kr) => ({
        ...krVazio(kr.id, kr.descricao),
        metaTexto: kr.metaTexto,
      })),
    }));
  };

  const preencherComProposta = (proposta: PropostaOkr) =>
    setForm((prev) => comProposta(prev, proposta));

  const montarCongress = (): CongressLink => {
    const projeto = form.congressProjetoId.trim() || null;
    const url = form.congressUrl.trim() || null;
    if (!projeto && !url) return criarCongressLinkVazio();
    return {
      congressProjetoId: projeto,
      congressUrl: url,
      statusSincronizacao: projeto ? 'vinculado' : 'pendente_envio',
      ultimoSyncEm: okr?.congressLink?.ultimoSyncEm ?? null,
      percentualExecucaoCongress: okr?.congressLink?.percentualExecucaoCongress ?? null,
    };
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.objetivo.trim() || salvando) return;
    const comuns = {
      pastaSigla: form.pastaSigla,
      objetivo: form.objetivo.trim(),
      cicloReferencia: form.cicloReferencia.trim() || cicloPadrao(),
      status: form.status,
      congressLink: montarCongress(),
    };
    const krs = form.krs
      .filter((kr) => kr.descricao.trim())
      .map((kr) => ({
        id: kr.id,
        descricao: kr.descricao.trim(),
        progressoPct: kr.progressoPct,
        metaTexto: kr.metaTexto,
        baselineTexto: kr.baselineTexto.trim() || null,
        valorInicial: lerNumeroPtBr(kr.valorInicial),
        valorAlvo: lerNumeroPtBr(kr.valorAlvo),
        unidadeAlvo: kr.unidadeAlvo.trim() || null,
        ...(kr.valorAtual === undefined ? {} : { valorAtual: kr.valorAtual }),
        ...(kr.medidoEm === undefined ? {} : { medidoEm: kr.medidoEm }),
      }));
    const planoAcao = form.planoAcao
      .map((item) => ({ ...item, acao: item.acao.trim() }))
      .filter((item) => item.acao);

    setSalvando(true);
    setErro(null);
    try {
      let metaId = okr?.id;
      if (okr) {
        await atualizarOkr(
          okr.id,
          {
            ...comuns,
            responsavel: form.responsavel.trim() || null,
            prazo: form.prazo || null,
            krs,
            ...(planoAcao.length > 0 || okr.planoAcao ? { planoAcao } : {}),
          },
          versaoLida
        );
      } else {
        const medido = form.proposta?.indicador;
        const salva = await salvarOkr({
          ...comuns,
          responsavel: form.responsavel,
          prazo: form.prazo,
          origem: medido ? 'CONSULTOR_PASTA' : (contexto?.origem ?? 'MANUAL'),
          indiceOrigem: doAssunto?.indiceNome ?? null,
          indicadorOrigem: (medido ?? trocado)?.nome ?? contexto?.indicadorNome,
          indicadorEstrategicoId: (medido ?? trocado)?.id ?? contexto?.indicadorId ?? null,
          scoreAlavancagem: doAssunto?.scoreAlavancagem,
          statusFepese: doAssunto?.statusFepese,
          indicesImpactados: doAssunto?.indicesImpactados,
          alertaClpPilar: doAssunto?.alertaClpPilar,
          krs,
          planoAcao,
        });
        metaId = salva.id;
      }
      if (metaId) onSalvo?.(metaId);
      onFechar();
    } catch (falha) {
      // Mantém o formulário aberto para que nada do que foi digitado se perca.
      setErro(mensagemDeErro(falha));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-okr-crud-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onFechar}
    >
      <form
        onSubmit={(e) => void salvar(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            {vindoDe && (
              <p className="text-sm text-slate-600">
                {MODULOS[vindoDe].nome} <span aria-hidden="true">→</span>
                <span className="sr-only">para</span>{' '}
                <strong className="text-teal-700">{MODULOS.gestao.nome}</strong>
              </p>
            )}
            <h2
              id="modal-okr-crud-titulo"
              className={`font-bold text-slate-900 text-xl`}
            >
              {okr
                ? 'Editar meta da Pasta'
                : `Nova meta da Pasta${vindoDe ? ` ${form.pastaSigla}` : ''}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="grid h-10 w-10 shrink-0 place-items-center text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 block space-y-1">
              <span className="text-sm font-semibold text-slate-700">
                Pasta responsável
              </span>
              <select
                disabled={pastaFixa}
                value={form.pastaSigla}
                onChange={(e) =>
                  setForm((prev) =>
                    prev.proposta
                      ? { ...formularioVazio(e.target.value), cicloReferencia: prev.cicloReferencia }
                      : { ...prev, pastaSigla: e.target.value }
                  )
                }
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                {PASTAS_JOINVILLE_CATALOGO.map((p) => (
                  <option key={p.sigla} value={p.sigla}>
                    {p.sigla} — {p.nome}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-semibold text-slate-700">Ciclo</span>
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
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </label>
          </div>

          {contexto?.indicadorNome && (
            <p className="text-sm text-slate-700">
              Indicador: <strong>{trocado?.nome ?? contexto.indicadorNome}</strong>
              {doAssunto?.indiceNome ? ` (${doAssunto.indiceNome})` : ''}
            </p>
          )}

          {!okr && semMedicao && !contexto?.semPropostaIa && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
              A IA ainda não propõe meta para este assunto, porque ele não está entre os
              indicadores com ficha desta Pasta. Você pode escrever a meta à mão.
            </p>
          )}

          {!okr && podeEditar && !semMedicao && !contexto?.semPropostaIa && (
            <PropostaIA
              key={form.pastaSigla}
              pastaSigla={form.pastaSigla}
              ciclo={form.cicloReferencia.trim() || cicloPadrao()}
              indicadorInicial={contexto?.indicadorPropostaId}
              proposta={form.proposta}
              onProposta={preencherComProposta}
              onIndicador={setEscolhido}
            />
          )}

          <label className="block space-y-1">
            <span className="text-sm font-semibold text-slate-700">Objetivo</span>
            <textarea
              required
              rows={2}
              value={form.objetivo}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, objetivo: e.target.value }))
              }
              placeholder="Descreva o objetivo estratégico da Pasta..."
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
            />
          </label>

          <CamposResponsavelPrazo
            responsavel={form.responsavel}
            prazo={form.prazo}
            onResponsavel={(responsavel) => setForm((prev) => ({ ...prev, responsavel }))}
            onPrazo={(prazo) => setForm((prev) => ({ ...prev, prazo }))}
          />

          {modeloDaPasta && !form.proposta && !contexto && (
            <button
              type="button"
              onClick={preencherComModelo}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-950"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Preencher com o modelo de redação da {modeloDaPasta.pastaSigla}
            </button>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">
                Resultados esperados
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
                        progressoPct: null,
                        baselineTexto: '',
                        valorAlvo: '',
                          valorInicial: '',
                        unidadeAlvo: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 text-sm font-semibold text-teal-800 hover:text-teal-950"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar resultado
              </button>
            </div>

            {form.krs.map((kr, idx) => (
              <div
                key={kr.id}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <span className="pt-2 text-sm font-bold text-teal-800 shrink-0">
                    Resultado {idx + 1}
                  </span>
                  <input
                    type="text"
                    required={Boolean(kr.valorInicial.trim() || kr.valorAlvo.trim() || kr.unidadeAlvo.trim())}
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
                    placeholder="Resultado que dá para medir..."
                    className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                  {form.krs.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remover resultado"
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
                  placeholder="De onde partimos e qual a fonte (opcional)"
                  className="w-full px-3 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600"
                />
                <CamposAlvo
                  rotulo={`Resultado ${idx + 1}`}
                  inicial={kr.valorInicial}
                  onInicial={(valorInicial) =>
                    setForm((prev) => ({
                      ...prev,
                      krs: prev.krs.map((item) =>
                        item.id === kr.id ? { ...item, valorInicial } : item
                      ),
                    }))
                  }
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
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
            <p className="text-sm font-semibold text-slate-900">
              Projeto no Congress (opcional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  ID do Projeto no Congress
                </span>
                <input
                  type="text"
                  value={form.congressProjetoId}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, congressProjetoId: e.target.value }))
                  }
                  placeholder="Ex: PRJ-2026-042"
                  className="w-full px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Link do Projeto (URL)
                </span>
                <input
                  type="url"
                  value={form.congressUrl}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, congressUrl: e.target.value }))
                  }
                  placeholder="https://congress..."
                  className="w-full px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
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
            onClick={onFechar}
            className={BOTAO}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!form.objetivo.trim() || salvando}
            className={BOTAO_PRINCIPAL}
          >
            {salvando ? 'Salvando…' : okr ? 'Salvar alterações' : vindoDe ? 'Criar e ir para Gestão' : 'Criar meta'}
          </button>
        </div>
      </form>
    </div>
  );
};
