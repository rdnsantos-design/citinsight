import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, Edit3, ExternalLink, Link2, Plus, Target, X } from 'lucide-react';
import {
  atualizarOkr,
  criarCongressLinkVazio,
  mensagemDeErro,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import { nomeDePasta } from '../../services/api';
import type { CongressLink } from '../../types/pastaConsultor';
import { Protecao } from '../Protecao';
import { PainelCobrancas } from '../cobrancas/PainelCobrancas';
import { ConfirmarMetas } from '../implantacao/ConfirmarMetas';
import { AcessoLeitura } from '../metas/AcessoLeitura';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { ResponsavelPrazo, descreverAlvo, formatarPrazo } from '../metas/CamposMeta';
import { ResultadosMeta } from '../metas/ResultadosMeta';

function isUrlSegura(url: string | null): boolean {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

/** Aba Metas e projetos: o que a prefeita pediu, as cobranças e cada meta com as medições. */
export const MetasPasta: React.FC<{
  pastaSigla: string;
  metas: OkrSalvoPasta[];
  /** Cobrança que já abre com o campo de resposta. */
  responderId?: string;
  onAbrirMeta: (id: string) => void;
  onCriarMeta: () => void;
  onEditarMeta: (okr: OkrSalvoPasta) => void;
  onNavigateOkrs?: () => void;
}> = ({
  pastaSigla,
  metas: okrsDaPasta,
  responderId,
  onAbrirMeta,
  onCriarMeta,
  onEditarMeta,
  onNavigateOkrs,
}) => {
  const { podeEditar, conhecidas } = useEstadoMetas();
  const [fichaCopiadaId, setFichaCopiadaId] = useState<string | null>(null);
  const [salvandoMeta, setSalvandoMeta] = useState(false);
  const [erroMeta, setErroMeta] = useState<string | null>(null);
  const [editandoCongressOkrId, setEditandoCongressOkrId] = useState<string | null>(null);
  const [versaoCongress, setVersaoCongress] = useState<number | null>(null);
  const [editCongressId, setEditCongressId] = useState('');
  const [editCongressUrl, setEditCongressUrl] = useState('');
  const ligadas = okrsDaPasta.filter(
    (o) => o.congressLink?.statusSincronizacao === 'vinculado' && o.congressLink.congressProjetoId
  ).length;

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

  return (
    <section className="space-y-4">
      <Protecao parte="a confirmação das metas">
        <div id="confirmar-metas" className="scroll-mt-20 empty:hidden">
          <ConfirmarMetas pastaSigla={pastaSigla} onAbrirMeta={onAbrirMeta} />
        </div>
      </Protecao>

      <Protecao parte="as cobranças">
        <PainelCobrancas
          papel="PASTA"
          pastaSigla={pastaSigla}
          onAbrirMeta={onAbrirMeta}
          responderId={responderId}
        />
      </Protecao>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Metas da Pasta {pastaSigla}
          </h2>
          <p className="text-xs text-slate-600">
            {conhecidas && okrsDaPasta.length > 0
              ? `${okrsDaPasta.length} ${okrsDaPasta.length === 1 ? 'meta' : 'metas'}, ${ligadas} com projeto no Congress. `
              : ''}
            Copie a ficha para abrir o projeto no Congress ou ligue um que já existe.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNavigateOkrs && (
            <button
              type="button"
              onClick={() => onNavigateOkrs()}
              className="inline-flex items-center min-h-11 sm:min-h-0 gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              Ver as metas de todas as Pastas
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          {podeEditar && (
            <button
              type="button"
              onClick={onCriarMeta}
              className="inline-flex items-center min-h-11 sm:min-h-0 gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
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
              Nenhuma meta cadastrada para a Pasta {pastaSigla}
            </h3>
            <p className="text-xs text-slate-600">
              {podeEditar
                ? 'Comece por um indicador, na aba Indicadores, ou pelo botão abaixo.'
                : 'Para criar a primeira, informe o código de edição acima.'}
            </p>
          </div>
          {podeEditar && (
            <button
              type="button"
              onClick={onCriarMeta}
              className="inline-flex items-center min-h-11 sm:min-h-0 gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar a primeira meta da Pasta {pastaSigla}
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
                          onEditarMeta(okr)
                        }
                        className="inline-flex items-center min-h-11 sm:min-h-0 gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center min-h-11 sm:min-h-0 gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      {vinculado ? 'Editar Congress' : 'Vincular Congress'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void copiarFichaCongress(okr)}
                      className="inline-flex items-center min-h-11 sm:min-h-0 gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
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
                        Projeto no Congress. Deixe vazio para desligar.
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
  );
};
