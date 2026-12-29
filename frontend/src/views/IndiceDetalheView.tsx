import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  ChevronDown,
  ChevronRight,
  Info,
  Landmark,
  Layers,
  LayoutList,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  type IndiceHomeId,
  type IndicadorIndiceDetalhe,
  type TermometroAvaliacao,
  type TermometroBrasilDados,
  type TermometroPorteDados,
  avaliarTermometroBrasil,
  avaliarTermometroPorte,
  calcularSimulacaoIps,
  formatarNumeroPtBr,
  formatarValorIndicador,
  getIndicadoresDoIndiceParaCidade,
  getIndiceCatalogoParaCidade,
} from '../data/indicesCatalogoHome';
import type { AbaIndices } from './IndicesView';
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner, SeletorCidade } from '../components/SeletorCidade';
import { CLP_2026_JOINVILLE, PILARES_CLP_2026_ABAIXO_100, formatarDeltaClp } from '../data/clp2026Data';
import { COMPARATIVO_CLP_2026, COMPARATIVO_CSC_2026 } from '../data/comparativoIndicadores';
import { ComparativoIndicadoresPanel } from '../components/indices/ComparativoIndicadoresPanel';
import { PAINEIS_DADOS_RECENTES } from '../data/dadosOficiaisRecentes';
import { IgmaPilaresPanel } from '../components/indices/IgmaPilaresPanel';
import { CSC_2026_JOINVILLE } from '../data/csc2026Data';
import { getPastaPorSigla } from '../data/okrsLocalStore';
import {
  IpaPendenteBadge,
  IpaScoreBadge,
} from '../components/governanca/IpaScoreBadge';
import { encontrarIpaItemParaIndicador } from '../data/consultores';
import { getIndiceLabel } from '../utils/indiceLabels';
import { dadoCongelado, dadoDesatualizado } from '../data/dadosDesatualizados';
import { AcoesCongeladas, AtencaoIndice, SeloDesatualizado } from '../components/dados/DadoDesatualizado';

type ModoVisualizacaoIndice = 'AGRUPADO' | 'LISTA';

function extrairSiglaPrincipalPasta(raw: string): string {
  return raw.split('/')[0]?.trim().toUpperCase() ?? raw.trim().toUpperCase();
}

interface IndiceDetalheViewProps {
  indiceId: IndiceHomeId;
  onVoltar: () => void;
  onNavigateIndicesTab?: (tab: AbaIndices) => void;
  onOpenPasta?: (pastaSigla: string) => void;
}

const TOM_TEXTO_FAIXA: Record<TermometroAvaliacao['tom'], string> = {
  emerald: 'text-emerald-700',
  amber: 'text-amber-700',
  rose: 'text-rose-700',
  slate: 'text-slate-600',
};

const TOM_FUNDO_FAIXA: Record<TermometroAvaliacao['tom'], string> = {
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  amber: 'bg-amber-50 border-amber-200 text-amber-800',
  rose: 'bg-rose-50 border-rose-200 text-rose-800',
  slate: 'bg-slate-50 border-slate-200 text-slate-700',
};

interface TermometroBarraProps {
  titulo: string;
  subtitulo: string;
  avaliacao: TermometroAvaliacao;
  detalheReferencia: string;
  mostrarP80: boolean;
  nomeCidade: string;
}

const TermometroBarra: React.FC<TermometroBarraProps> = ({
  titulo,
  subtitulo,
  avaliacao,
  detalheReferencia,
  mostrarP80,
  nomeCidade,
}) => {
  return (
    <div className="rounded-lg border border-slate-200/90 bg-slate-50/60 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
            {titulo}
          </span>
          <span className="ml-1.5 text-[11px] text-slate-500 tabular-nums">{subtitulo}</span>
        </div>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${
            TOM_FUNDO_FAIXA[avaliacao.tom]
          }`}
        >
          {avaliacao.faixaTexto}
        </span>
      </div>

      {/* Trilha horizontal (esquerda = pior desempenho, direita = melhor desempenho) */}
      <div className="mt-3 mb-2 relative h-5 flex items-center" aria-hidden="true">
        <div className="w-full h-2 rounded-full bg-gradient-to-r from-rose-200 via-amber-200 to-emerald-200 relative">
          {/* Marcador da Mediana */}
          {avaliacao.posMedianaPct !== null && (
            <div
              className="absolute -top-1 bottom-[-4px] w-0.5 bg-slate-600"
              style={{ left: `${avaliacao.posMedianaPct}%` }}
              title="Cidade do meio"
            />
          )}

          {/* Marcador P80 (apenas Porte) */}
          {mostrarP80 && avaliacao.posP80Pct !== null && (
            <div
              className="absolute -top-1 bottom-[-4px] w-0.5 bg-emerald-700"
              style={{ left: `${avaliacao.posP80Pct}%` }}
              title="P80"
            />
          )}

          {/* Ponto Oficial da cidade referência */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-slate-900 border-2 border-white shadow-xs"
            style={{ left: `${avaliacao.posOficialPct}%` }}
            title={`${nomeCidade} (Dado Oficial)`}
          />

          {/* Ponto Simulado What-If (quando alterado) */}
          {avaliacao.posSimuladoPct !== null && (
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-teal-600 border-2 border-white ring-2 ring-teal-300 shadow-xs"
              style={{ left: `${avaliacao.posSimuladoPct}%` }}
              title={`${nomeCidade} (Simulação de metas)`}
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-600 tabular-nums">
        <span>{detalheReferencia}</span>
        <span className="text-[10px] text-slate-500">Melhor desempenho →</span>
      </div>
    </div>
  );
};

interface IndicadorRowProps {
  ind: IndicadorIndiceDetalhe;
  nomeCidade: string;
  valorSimulado: number | undefined;
  onChangeSimulado: (id: string, valor: number) => void;
  onResetIndicador: (id: string) => void;
  onOpenPasta?: (pastaSigla: string) => void;
  ocultarBadgePastaPrincipal?: boolean;
}

const IndicadorRow: React.FC<IndicadorRowProps> = ({
  ind,
  nomeCidade,
  valorSimulado,
  onChangeSimulado,
  onResetIndicador,
  onOpenPasta,
  ocultarBadgePastaPrincipal = false,
}) => {
  const valorAtual =
    ind.simulavel && ind.valorOficial !== null
      ? valorSimulado !== undefined
        ? valorSimulado
        : ind.valorOficial
      : null;

  const alterado =
    ind.simulavel &&
    ind.valorOficial !== null &&
    valorAtual !== null &&
    Math.abs(valorAtual - ind.valorOficial) > 1e-6;

  const deltaValor =
    alterado && valorAtual !== null && ind.valorOficial !== null
      ? valorAtual - ind.valorOficial
      : 0;

  const melhoraDelta =
    alterado &&
    (ind.polaridade === 'menor_melhor' ? deltaValor < 0 : deltaValor > 0);

  const termPorte: TermometroPorteDados | null = ind.termometroPorte ?? null;
  const termBrasil: TermometroBrasilDados | null = ind.termometroBrasil ?? null;

  const evalPorte = termPorte ? avaliarTermometroPorte(termPorte, valorAtual) : null;
  const evalBrasil = termBrasil ? avaliarTermometroBrasil(termBrasil, valorAtual) : null;

  const ehSitec =
    ind.pastaPrincipal === 'SITEC' || ind.pastasCorresponsaveis.includes('SITEC');
  const siglaPastaPrincipal = extrairSiglaPrincipalPasta(ind.pastaPrincipal);
  // Os indicadores do IGMA não entram na prioridade: sem selo de IPA.
  const doIgma = ind.id.startsWith('igma-');
  const ipaItem = encontrarIpaItemParaIndicador(ind.pastaPrincipal, ind.nome);

  return (
    <article
      className={`p-4 sm:p-5 transition-colors ${
        alterado ? 'bg-teal-50/25' : 'bg-white'
      }`}
    >
      {/* Linha principal: título, metadados e valor */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900 leading-snug">{ind.nome}</h3>
            <SeloDesatualizado chave={ind.id} />
            {doIgma ? null : ipaItem ? (
              <IpaScoreBadge
                importancia={ipaItem.importancia}
                desempenho={ipaItem.desempenho}
                quadrante={ipaItem.quadrante}
              />
            ) : (
              <IpaPendenteBadge />
            )}
            {!ocultarBadgePastaPrincipal &&
              (onOpenPasta ? (
                <button
                  type="button"
                  onClick={() => onOpenPasta(siglaPastaPrincipal)}
                  title={`Abrir página da Pasta ${siglaPastaPrincipal}`}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    ind.pastaPrincipal === 'SITEC'
                      ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-500 hover:text-teal-800'
                  }`}
                >
                  <span>Pasta: {ind.pastaPrincipal}</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              ) : ind.pastaPrincipal === 'SITEC' ? (
                <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-800 whitespace-nowrap shrink-0">
                  Pasta: SITEC
                </span>
              ) : (
                <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-700 whitespace-nowrap shrink-0">
                  Pasta: {ind.pastaPrincipal}
                </span>
              ))}
            {ehSitec && ind.pastaPrincipal !== 'SITEC' && (
              <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-800 whitespace-nowrap shrink-0">
                Co-resp.: SITEC
              </span>
            )}
            {ind.sobreposto && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded border border-indigo-200 bg-indigo-50 text-indigo-800 whitespace-nowrap shrink-0">
                <Layers className="w-3 h-3" aria-hidden="true" />
                Sobreposto ({ind.indicesSobrepostos.length + 1}+ índices)
              </span>
            )}
            {ind.escopoCompetencia === 'EXTERNA' && ind.orgaoExterno && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-semibold rounded border border-slate-300 bg-slate-100 text-slate-800 whitespace-nowrap shrink-0">
                <Landmark className="w-3 h-3 shrink-0" aria-hidden="true" />
                Atribuição externa: {ind.orgaoExterno}
              </span>
            )}
            {ind.escopoCompetencia === 'COMPARTILHADA' && ind.orgaoExterno && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded border border-amber-200 bg-amber-50 text-amber-900 whitespace-nowrap shrink-0">
                <Share2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                Compartilhado: {ind.orgaoExterno}
              </span>
            )}
            {alterado && (
              <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-semibold rounded border border-teal-300 bg-teal-100/70 text-teal-900 whitespace-nowrap shrink-0">
                Simulado
              </span>
            )}
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            <span>{ind.grupo}</span>
            {ind.subgrupo && <span> · {ind.subgrupo}</span>}
            <span> · Ano ref.: {dadoDesatualizado(ind.id)?.ano ?? ind.anoReferencia}</span>
            <span> · Fonte: {ind.fonte}</span>
            {ind.pastasCorresponsaveis.length > 0 && (
              <span> · Co-responsáveis: {ind.pastasCorresponsaveis.join(', ')}</span>
            )}
          </p>

          {ind.observacao && <p className="text-xs text-slate-700">{ind.observacao}</p>}

          {ind.sobreposto && ind.indicesSobrepostos.length > 0 && (
            <p className="text-xs text-indigo-800">
              Também compõe: <span className="font-medium">{ind.indicesSobrepostos.join(' · ')}</span>
            </p>
          )}
        </div>

        {/* Coluna de valor oficial / simulado */}
        <div className="flex sm:items-end justify-between lg:flex-col lg:items-end gap-1 shrink-0 lg:min-w-[180px]">
          <div className="lg:text-right">
            <span className="block text-[11px] font-medium text-slate-500">
              {alterado ? 'Simulação de meta' : 'Dado Oficial'}
            </span>
            <p
              className={`text-lg font-semibold tabular-nums ${
                alterado ? 'text-teal-800' : 'text-slate-900'
              }`}
            >
              {alterado && valorAtual !== null
                ? formatarValorIndicador(valorAtual, ind.unidade)
                : ind.valorOficialTexto}
            </p>
          </div>
          {alterado && (
            <div className="text-xs tabular-nums lg:text-right">
              <span className="text-slate-500">Oficial: {ind.valorOficialTexto}</span>
              <span
                className={`ml-2 font-semibold ${
                  melhoraDelta ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {deltaValor >= 0 ? '+' : ''}
                {formatarNumeroPtBr(deltaValor, ind.sliderStep && ind.sliderStep < 0.1 ? 2 : 1)}
              </span>
            </div>
          )}
          {!alterado && ind.referenciaAuxiliar && (
            <span className="text-[11px] text-slate-500 tabular-nums lg:text-right">
              {ind.referenciaAuxiliar}
            </span>
          )}
        </div>
      </div>

      {/* Controle What-If ou aviso de não simulável */}
      {dadoCongelado(ind.id) ? (
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <AcoesCongeladas chave={ind.id} />
          <span>Simulação e metas param até sair um número mais novo.</span>
        </div>
      ) : ind.simulavel &&
      ind.valorOficial !== null &&
      valorAtual !== null &&
      ind.sliderMin !== undefined &&
      ind.sliderMax !== undefined ? (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span className="font-medium">Simular metas</span>
              <span className="text-slate-500">
                · {ind.polaridade === 'menor_melhor' ? 'Menor é melhor' : 'Maior é melhor'}
              </span>
            </div>
            {alterado && (
              <button
                type="button"
                onClick={() => onResetIndicador(ind.id)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 hover:text-teal-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Restaurar oficial
              </button>
            )}
          </div>

          <div className="mt-2 flex items-center gap-3">
            <span className="text-[11px] text-slate-500 tabular-nums shrink-0 w-16">
              {formatarNumeroPtBr(ind.sliderMin, ind.sliderStep && ind.sliderStep < 0.1 ? 2 : 1)}
            </span>
            <input
              type="range"
              min={ind.sliderMin}
              max={ind.sliderMax}
              step={ind.sliderStep ?? 0.1}
              value={valorAtual}
              aria-label={`Simular valor para ${ind.nome}`}
              onChange={(e) => onChangeSimulado(ind.id, Number(e.target.value))}
              className="flex-1 h-2 rounded-lg appearance-none bg-slate-200 accent-teal-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-700"
            />
            <span className="text-[11px] text-slate-500 tabular-nums text-right shrink-0 w-16">
              {formatarNumeroPtBr(ind.sliderMax, ind.sliderStep && ind.sliderStep < 0.1 ? 2 : 1)}
            </span>
          </div>
        </div>
      ) : (
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-600">
            {doIgma ? 'Sem simulação neste índice' : 'Sem dado numérico para simulação'}
          </span>
          {ind.motivoNaoSimulavel && (
            <span className="text-slate-500">{ind.motivoNaoSimulavel}</span>
          )}
        </div>
      )}

      {/* 2 Termômetros horizontais: Porte (500k–1M) e Brasil */}
      {(evalPorte || evalBrasil) && (
        <div className="mt-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
          {termPorte && evalPorte && (
            <TermometroBarra
              titulo="Porte (500k–1M hab.)"
              subtitulo={
                termPorte.rank !== null
                  ? `#${termPorte.rank} de ${termPorte.total}`
                  : `${termPorte.total} cidades`
              }
              avaliacao={evalPorte}
              mostrarP80
              nomeCidade={nomeCidade}
              detalheReferencia={`Cidade do meio: ${
                termPorte.mediana !== null
                  ? formatarValorIndicador(termPorte.mediana, ind.unidade)
                  : '—'
              } · 20% melhores: ${
                termPorte.p80 !== null
                  ? formatarValorIndicador(termPorte.p80, ind.unidade)
                  : '—'
              }`}
            />
          )}

          {termBrasil && evalBrasil && (
            <TermometroBarra
              titulo="Brasil"
              subtitulo={
                termBrasil.posicaoGeral !== null
                  ? `IPS #${termBrasil.posicaoGeral} / ${termBrasil.totalGeral.toLocaleString('pt-BR')}`
                  : `${termBrasil.totalGeral.toLocaleString('pt-BR')} municípios`
              }
              avaliacao={evalBrasil}
              mostrarP80={false}
              nomeCidade={nomeCidade}
              detalheReferencia={`Cidade do meio do país: ${
                termBrasil.medianaBrasil !== null
                  ? formatarValorIndicador(termBrasil.medianaBrasil, ind.unidade)
                  : '—'
              }`}
            />
          )}
        </div>
      )}
    </article>
  );
};

export const IndiceDetalheView: React.FC<IndiceDetalheViewProps> = ({
  indiceId,
  onVoltar,
  onNavigateIndicesTab,
  onOpenPasta,
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const indice = useMemo(
    () => getIndiceCatalogoParaCidade(indiceId, cidadeAtiva),
    [indiceId, cidadeAtiva]
  );
  const indicadores = useMemo(
    () => getIndicadoresDoIndiceParaCidade(indiceId, cidadeAtiva),
    [indiceId, cidadeAtiva]
  );

  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [busca, setBusca] = useState('');
  const [filtroPasta, setFiltroPasta] = useState('TODAS');
  const [filtroGrupo, setFiltroGrupo] = useState('TODOS');
  const [apenasSitec, setApenasSitec] = useState(false);
  const [apenasSobrepostos, setApenasSobrepostos] = useState(false);
  const [apenasAlterados, setApenasAlterados] = useState(false);
  const [apenasPilaresClpCriticos, setApenasPilaresClpCriticos] = useState(false);
  const [clpSimulacaoDeltas, setClpSimulacaoDeltas] = useState<Record<string, number>>({});
  const [modoVisualizacao, setModoVisualizacao] = useState<ModoVisualizacaoIndice>('AGRUPADO');
  const [pastasExpandidas, setPastasExpandidas] = useState<Record<string, boolean>>({});

  // Reinicia simulação e filtros ao alternar entre índices ou cidade referência
  useEffect(() => {
    setOverrides({});
    setBusca('');
    setFiltroPasta('TODAS');
    setFiltroGrupo('TODOS');
    setApenasSitec(false);
    setApenasSobrepostos(false);
    setApenasAlterados(false);
    setApenasPilaresClpCriticos(false);
    setClpSimulacaoDeltas({});
    setModoVisualizacao('AGRUPADO');
    setPastasExpandidas({});
  }, [indiceId, cidadeAtiva.chave]);

  const simulacaoIps = useMemo(() => {
    if (!indice.suportaWhatIf) return null;
    return calcularSimulacaoIps(indicadores, overrides, cidadeAtiva);
  }, [indice.suportaWhatIf, indicadores, overrides, cidadeAtiva]);

  const simulacaoClp = useMemo(() => {
    if (indice.id !== 'clp-2026' || !cidadeAtiva.ehJoinville) return null;

    let deltaGeral = 0;
    let qtdPilaresSimulados = 0;

    for (const pilar of PILARES_CLP_2026_ABAIXO_100) {
      const delta = clpSimulacaoDeltas[pilar.id] ?? 0;
      if (delta > 0) {
        qtdPilaresSimulados += 1;
        deltaGeral += delta * (pilar.pesoPct / 100);
      }
    }

    const notaSimulada = Math.min(100, CLP_2026_JOINVILLE.geral.nota + deltaGeral);
    const ganhoPosicoesEstimado =
      deltaGeral > 0.05 ? Math.min(CLP_2026_JOINVILLE.geral.colocacao - 1, Math.round(deltaGeral / 0.35)) : 0;
    const colocacaoEstimada = Math.max(
      1,
      CLP_2026_JOINVILLE.geral.colocacao - ganhoPosicoesEstimado
    );

    const dimensoes = CLP_2026_JOINVILLE.dimensoes.map((dim) => {
      const pilaresDim = CLP_2026_JOINVILLE.pilares.filter((p) => p.dimensao === dim.nome);
      const pesoTotalDim = pilaresDim.reduce((acc, p) => acc + p.pesoPct, 0);
      let deltaDim = 0;
      if (pesoTotalDim > 0) {
        for (const pilar of pilaresDim) {
          const d = clpSimulacaoDeltas[pilar.id] ?? 0;
          if (d > 0) {
            deltaDim += d * (pilar.pesoPct / pesoTotalDim);
          }
        }
      }
      return {
        ...dim,
        deltaSimulado: deltaDim,
        notaSimulada: Math.min(100, dim.nota + deltaDim),
      };
    });

    return {
      ativo: qtdPilaresSimulados > 0,
      qtdPilaresSimulados,
      deltaGeral,
      notaSimulada,
      ganhoPosicoesEstimado,
      colocacaoEstimada,
      dimensoes,
    };
  }, [indice.id, cidadeAtiva.ehJoinville, clpSimulacaoDeltas]);

  const qtdAlterados = simulacaoIps?.qtdAlterados ?? 0;
  const isWhatIfAtivo =
    (indice.suportaWhatIf && qtdAlterados > 0) || Boolean(simulacaoClp?.ativo);

  const pastasDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const ind of indicadores) {
      set.add(ind.pastaPrincipal);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [indicadores]);

  const gruposDisponiveis = useMemo(() => {
    const set = new Set<string>();
    for (const ind of indicadores) {
      set.add(ind.grupo);
    }
    return Array.from(set);
  }, [indicadores]);

  const contagemSitec = useMemo(
    () =>
      indicadores.filter(
        (ind) =>
          ind.pastaPrincipal === 'SITEC' || ind.pastasCorresponsaveis.includes('SITEC')
      ).length,
    [indicadores]
  );

  const contagemSobrepostos = useMemo(
    () => indicadores.filter((ind) => ind.sobreposto).length,
    [indicadores]
  );

  const contagemSimulaveis = useMemo(
    () => indicadores.filter((ind) => ind.simulavel).length,
    [indicadores]
  );

  const indicadoresFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return indicadores.filter((ind) => {
      if (filtroPasta !== 'TODAS' && ind.pastaPrincipal !== filtroPasta) return false;
      if (filtroGrupo !== 'TODOS' && ind.grupo !== filtroGrupo) return false;
      if (
        apenasSitec &&
        ind.pastaPrincipal !== 'SITEC' &&
        !ind.pastasCorresponsaveis.includes('SITEC')
      ) {
        return false;
      }
      if (apenasSobrepostos && !ind.sobreposto) return false;
      if (apenasAlterados) {
        const vSim = overrides[ind.id];
        if (
          vSim === undefined ||
          ind.valorOficial === null ||
          Math.abs(vSim - ind.valorOficial) <= 1e-6
        ) {
          return false;
        }
      }
      if (termo) {
        const texto = [
          ind.nome,
          ind.codigo,
          ind.grupo,
          ind.subgrupo ?? '',
          ind.pastaPrincipal,
          ind.pastasCorresponsaveis.join(' '),
          ind.fonte,
          ind.indicesSobrepostos.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [
    indicadores,
    busca,
    filtroPasta,
    filtroGrupo,
    apenasSitec,
    apenasSobrepostos,
    apenasAlterados,
    overrides,
  ]);

  const { gruposPorPasta, itensExternosFiltrados } = useMemo(() => {
    const mapa = new Map<string, IndicadorIndiceDetalhe[]>();
    const externos: IndicadorIndiceDetalhe[] = [];

    for (const ind of indicadoresFiltrados) {
      if (ind.escopoCompetencia === 'EXTERNA') {
        externos.push(ind);
        continue;
      }
      const chave = ind.pastaPrincipal;
      const lista = mapa.get(chave) ?? [];
      lista.push(ind);
      mapa.set(chave, lista);
    }

    const grupos = Array.from(mapa.entries())
      .map(([pastaChave, itens]) => {
        const siglaPrincipal = extrairSiglaPrincipalPasta(pastaChave);
        const info = getPastaPorSigla(siglaPrincipal);
        const simuladosNoGrupo = itens.filter((ind) => {
          const vSim = overrides[ind.id];
          return (
            vSim !== undefined &&
            ind.valorOficial !== null &&
            Math.abs(vSim - ind.valorOficial) > 1e-6
          );
        }).length;
        return {
          pastaChave,
          siglaPrincipal,
          pastaNome: info.nome,
          itens,
          simuladosNoGrupo,
          temSobrepostos: itens.filter((i) => i.sobreposto).length,
        };
      })
      .sort((a, b) => {
        if (b.itens.length !== a.itens.length) return b.itens.length - a.itens.length;
        return a.siglaPrincipal.localeCompare(b.siglaPrincipal, 'pt-BR');
      });

    return { gruposPorPasta: grupos, itensExternosFiltrados: externos };
  }, [indicadoresFiltrados, overrides]);

  const temFiltroRestritivoAtivo =
    busca.trim().length > 0 ||
    filtroPasta !== 'TODAS' ||
    filtroGrupo !== 'TODOS' ||
    apenasSitec ||
    apenasSobrepostos ||
    apenasAlterados;

  const isPastaExpandida = (pastaChave: string, idx: number): boolean => {
    if (pastaChave in pastasExpandidas) {
      return pastasExpandidas[pastaChave];
    }
    if (temFiltroRestritivoAtivo) return true;
    return idx < 2;
  };

  const togglePastaExpandida = (pastaChave: string, idx: number) => {
    const atual = isPastaExpandida(pastaChave, idx);
    setPastasExpandidas((prev) => ({
      ...prev,
      [pastaChave]: !atual,
    }));
  };

  const handleChangeSimulado = (id: string, valor: number) => {
    const ind = indicadores.find((item) => item.id === id);
    if (!ind || ind.valorOficial === null) return;
    setOverrides((prev) => {
      if (Math.abs(valor - ind.valorOficial!) <= 1e-6) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: valor };
    });
  };

  const handleResetIndicador = (id: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleResetarTudo = () => {
    setOverrides({});
    setApenasAlterados(false);
  };

  return (
    <div className="space-y-6">
      {/* Barra de retorno, seletor de Cidade Referência e atalho para comparativo completo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onVoltar}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Voltar para todos os Índices
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <SeletorCidade variant="compact" />

          {indice.abaIndicesDestino && onNavigateIndicesTab && (
            <button
              type="button"
              onClick={() => onNavigateIndicesTab(indice.abaIndicesDestino!)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              {indice.abaIndicesDestino === 'importar'
                ? 'Ir para Importar CSV'
                : 'Abrir comparativo completo em Índices'}
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Cabeçalho fixo (sticky) de simulação e score oficial */}
      <section
        aria-label="Resumo do ranking e simulação de metas"
        className={`sticky top-16 z-20 rounded-xl border bg-white/95 backdrop-blur-xs shadow-xs p-4 sm:p-5 transition-colors ${
          isWhatIfAtivo ? 'border-teal-300' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const labelIndice = getIndiceLabel(indice.id, indice.nome);
                return (
                  <>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                      {labelIndice.tituloLeigo}
                    </h1>
                    <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-medium rounded border border-slate-200 bg-slate-50 text-slate-600 whitespace-nowrap shrink-0">
                      {labelIndice.siglaSubtitulo}
                    </span>
                  </>
                );
              })()}
              {isWhatIfAtivo ? (
                <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded border border-teal-300 bg-teal-50 text-teal-900 whitespace-nowrap shrink-0">
                  Simulação de metas (não grava no banco)
                </span>
              ) : indice.statusIntegracao === 'sem_dado_cidade' ? (
                <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded border border-slate-200 bg-slate-100 text-slate-700 whitespace-nowrap shrink-0">
                  Sem dado oficial neste ranking
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded border border-slate-200 bg-slate-50 text-slate-700 whitespace-nowrap shrink-0">
                  Dados oficiais
                </span>
              )}
              <AtencaoIndice
                indiceId={indice.id}
                totalIndicadores={indice.totalIndicadoresMapeados}
                className="px-2.5 py-1 rounded-lg"
              />
            </div>

            <p className="text-xs text-slate-600">
              {cidadeAtiva.nome}/{cidadeAtiva.uf}
              {cidadeAtiva.codigoIbge ? ` (IBGE ${cidadeAtiva.codigoIbge})` : ''} · {indice.escopo} ·{' '}
              {indice.fonte}
            </p>
            <p className="text-xs font-medium text-slate-800 tabular-nums">
              {indice.posicaoResumo}
            </p>
            {indice.suportaWhatIf && !isWhatIfAtivo && (
              <p className="text-[11px] text-slate-500">
                Simulação de metas disponível nos controles abaixo — cálculo local em memória, nunca
                altera os dados oficiais.
              </p>
            )}
          </div>

          {/* Bloco de Score Oficial vs. Simulado */}
          {indice.suportaWhatIf && simulacaoIps ? (
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 shrink-0">
              <div>
                <span className="block text-[11px] font-medium text-slate-500">
                  Score Oficial (Baseline)
                </span>
                <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
                  {formatarNumeroPtBr(simulacaoIps.scoreOficial, 2)} pts
                </p>
              </div>

              <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

              <div>
                <span className="block text-[11px] font-medium text-teal-800">
                  Nota Simulada (Metas)
                </span>
                <div className="flex items-baseline gap-2">
                  <p
                    className={`text-xl sm:text-2xl font-bold tabular-nums ${
                      isWhatIfAtivo ? 'text-teal-700' : 'text-slate-700'
                    }`}
                  >
                    {formatarNumeroPtBr(simulacaoIps.scoreSimulado, 2)} pts
                  </p>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      simulacaoIps.deltaScore > 0.004
                        ? 'text-emerald-700'
                        : simulacaoIps.deltaScore < -0.004
                          ? 'text-rose-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {simulacaoIps.deltaScore >= 0 ? '+' : ''}
                    {formatarNumeroPtBr(simulacaoIps.deltaScore, 2)} pts
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={qtdAlterados === 0}
                onClick={handleResetarTudo}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-teal-600 hover:text-teal-800 disabled:opacity-45 disabled:hover:border-slate-200 disabled:hover:text-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Resetar simulação
                {qtdAlterados > 0 && (
                  <span className="tabular-nums">({qtdAlterados})</span>
                )}
              </button>
            </div>
          ) : indice.id === 'clp-2026' && cidadeAtiva.ehJoinville ? (
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 shrink-0">
              <div className="lg:text-right">
                <span className="block text-[11px] font-medium text-slate-500">
                  Resultado Oficial · Joinville (IBGE {CLP_2026_JOINVILLE.ibge})
                </span>
                <div className="flex flex-wrap lg:justify-end items-baseline gap-2">
                  <p className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
                    {CLP_2026_JOINVILLE.geral.colocacao}º lugar geral · Nota{' '}
                    {formatarNumeroPtBr(CLP_2026_JOINVILLE.geral.nota, 2)}
                  </p>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      CLP_2026_JOINVILLE.geral.delta < 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    (Δ {formatarDeltaClp(CLP_2026_JOINVILLE.geral.delta)})
                  </span>
                </div>
                <span className="block mt-0.5 text-[11px] text-slate-500 tabular-nums">
                  {CLP_2026_JOINVILLE.totalIndicadores} indicadores · {CLP_2026_JOINVILLE.totalPilares}{' '}
                  pilares · {CLP_2026_JOINVILLE.totalMunicipios} municípios
                </span>
              </div>

              {simulacaoClp?.ativo && (
                <>
                  <div className="h-9 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />
                  <div className="lg:text-right">
                    <span className="block text-[11px] font-medium text-teal-800">
                      Projeção de metas ({simulacaoClp.qtdPilaresSimulados} pilar
                      {simulacaoClp.qtdPilaresSimulados === 1 ? '' : 'es'})
                    </span>
                    <div className="flex flex-wrap lg:justify-end items-baseline gap-2">
                      <p className="text-lg sm:text-xl font-bold text-teal-700 tabular-nums">
                        {formatarNumeroPtBr(simulacaoClp.notaSimulada, 2)} pts
                      </p>
                      <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                        +{formatarNumeroPtBr(simulacaoClp.deltaGeral, 2)} pts
                      </span>
                    </div>
                    <span className="block mt-0.5 text-[11px] font-medium text-teal-800 tabular-nums">
                      Estimativa: ~{simulacaoClp.colocacaoEstimada}º lugar (+
                      {simulacaoClp.ganhoPosicoesEstimado} pos.)
                    </span>
                  </div>
                </>
              )}
            </div>
          ) : indice.id === 'csc-2026' && cidadeAtiva.ehJoinville ? (
            <div className="lg:text-right shrink-0">
              <span className="block text-[11px] font-medium text-slate-500">
                Resultado Oficial · Joinville (IBGE {CSC_2026_JOINVILLE.ibge})
              </span>
              <div className="flex flex-wrap lg:justify-end items-baseline gap-2">
                <p className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
                  {CSC_2026_JOINVILLE.posicaoTop100}º lugar no Top 100 · Nota{' '}
                  {formatarNumeroPtBr(CSC_2026_JOINVILLE.nota2026, 2)}
                </p>
                <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                  (Δ +{CSC_2026_JOINVILLE.deltaPosicao} vs 2024: {CSC_2026_JOINVILLE.posicao2024}º)
                </span>
              </div>
              <span className="block mt-0.5 text-[11px] text-slate-500 tabular-nums">
                {CSC_2026_JOINVILLE.totalIndicadores} indicadores · {CSC_2026_JOINVILLE.totalEixos}{' '}
                eixos temáticos · Top 100 nacional
              </span>
            </div>
          ) : (
            <div className="lg:text-right shrink-0">
              <span className="block text-[11px] font-medium text-slate-500">
                Score Oficial
              </span>
              <p className="text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
                {indice.scoreTextoOficial}
              </p>
              <span className="block mt-0.5 text-[11px] text-slate-500">
                {indice.id === 'igma'
                  ? `${indicadores.length} indicadores em 6 pilares`
                  : 'Sem dado numérico municipal para simulação de metas'}
              </span>
            </div>
          )}
        </div>

        {/* Quebra compacta das 3 dimensões do IPS 2026 */}
        {indice.suportaWhatIf && simulacaoIps && (
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {simulacaoIps.dimensoes.map((dim) => {
              const mudouDim = Math.abs(dim.delta) > 0.004;
              return (
                <div
                  key={dim.codigo}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-slate-600 truncate">
                    <strong className="font-semibold text-slate-800">{dim.sigla}</strong> ·{' '}
                    {dim.nome}
                  </span>
                  <span className="tabular-nums whitespace-nowrap shrink-0">
                    <span className="font-semibold text-slate-900">
                      {formatarNumeroPtBr(dim.valorSimulado, 2)}
                    </span>
                    {mudouDim && (
                      <span
                        className={`ml-1.5 font-semibold ${
                          dim.delta > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        ({dim.delta >= 0 ? '+' : ''}
                        {formatarNumeroPtBr(dim.delta, 2)})
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Quebra compacta das 3 dimensões do CLP 2026 */}
        {indice.id === 'clp-2026' && cidadeAtiva.ehJoinville && (
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(simulacaoClp?.dimensoes ??
              CLP_2026_JOINVILLE.dimensoes.map((d) => ({
                ...d,
                deltaSimulado: 0,
                notaSimulada: d.nota,
              }))
            ).map((dim) => (
              <div
                key={dim.nome}
                className={`flex items-center justify-between gap-2 text-xs rounded-lg border px-3 py-2 ${
                  dim.deltaSimulado > 0.004
                    ? 'bg-teal-50/70 border-teal-200'
                    : 'bg-slate-50/80 border-slate-200/80'
                }`}
              >
                <span className="font-semibold text-slate-800 truncate">{dim.nome}</span>
                <span className="tabular-nums whitespace-nowrap shrink-0">
                  <span className="font-bold text-slate-900">{dim.colocacao}º</span>
                  <span className="mx-1 text-slate-400">·</span>
                  <span
                    className={`font-medium ${
                      dim.deltaSimulado > 0.004 ? 'text-teal-800 font-bold' : 'text-slate-700'
                    }`}
                  >
                    {formatarNumeroPtBr(dim.notaSimulada, 2)}
                  </span>
                  {dim.deltaSimulado > 0.004 ? (
                    <span className="ml-1.5 font-semibold text-emerald-700">
                      (+{formatarNumeroPtBr(dim.deltaSimulado, 2)})
                    </span>
                  ) : (
                    <span
                      className={`ml-1.5 font-semibold ${
                        dim.delta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      ({dim.delta >= 0 ? '+' : ''}
                      {dim.delta})
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Resumo estrutural e alinhamento ISO/ABNT do CSC 2026 */}
        {indice.id === 'csc-2026' && (
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-3 gap-3">
            <div className="flex items-center justify-between gap-2 text-xs rounded-lg bg-slate-50/80 border border-slate-200/80 px-3 py-2">
              <span className="font-semibold text-slate-700">Estrutura CSC 2026</span>
              <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {CSC_2026_JOINVILLE.totalIndicadores} indicadores · {CSC_2026_JOINVILLE.totalEixos}{' '}
                eixos
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs rounded-lg bg-teal-50/60 border border-teal-200/80 px-3 py-2">
              <span className="font-semibold text-teal-900">Alinhamento ISO/ABNT</span>
              <span className="font-bold text-teal-900 tabular-nums whitespace-nowrap">
                {CSC_2026_JOINVILLE.alinhamentoIsoAbnt.totalAlinhados} /{' '}
                {CSC_2026_JOINVILLE.totalIndicadores} (
                {formatarNumeroPtBr(CSC_2026_JOINVILLE.alinhamentoIsoAbnt.percentualAlinhados, 1)}%)
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] rounded-lg bg-slate-50/80 border border-slate-200/80 px-3 py-2">
              {CSC_2026_JOINVILLE.alinhamentoIsoAbnt.normas.map((norma) => (
                <span
                  key={norma.codigo}
                  className="inline-flex items-center gap-1 font-medium text-slate-700 tabular-nums whitespace-nowrap"
                >
                  <span className="text-slate-500">{norma.codigo}:</span>
                  <strong className="font-bold text-slate-900">{norma.quantidade}</strong>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Aviso discreto de modelo-referência de 25 Pastas quando cidade ativa não for Joinville */}
      <AvisoModeloReferenciaBanner />

      {/* Aviso metodológico / transparência (quando aplicável) */}
      {indice.avisoMetodologico && (
        <section
          aria-label="Aviso metodológico"
          className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 flex items-start gap-3"
        >
          <AlertTriangle
            className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="text-xs text-amber-950 leading-relaxed space-y-1">
            <p className="font-semibold">Nota de transparência e escopo oficial</p>
            <p>{indice.avisoMetodologico}</p>
          </div>
        </section>
      )}

      {indice.id === 'csc-2026' && cidadeAtiva.ehJoinville && (
        <ComparativoIndicadoresPanel dados={COMPARATIVO_CSC_2026} />
      )}

      {cidadeAtiva.ehJoinville && PAINEIS_DADOS_RECENTES[indice.id] && (
        <ComparativoIndicadoresPanel key={indice.id} {...PAINEIS_DADOS_RECENTES[indice.id]} />
      )}

      {indice.id === 'igma' && cidadeAtiva.ehJoinville && <IgmaPilaresPanel />}

      {/* Simulador What-If + Tabela consolidada dos 13 pilares do CLP 2026 */}
      {indice.id === 'clp-2026' && cidadeAtiva.ehJoinville ? (
        <div className="space-y-5">
          {/* Simulador What-If dos pilares críticos do CLP 2026 */}
          <section
            aria-label="Simulador de metas dos pilares críticos do CLP 2026"
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-teal-700 shrink-0" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Simular metas · {PILARES_CLP_2026_ABAIXO_100.length} Pilares Críticos (&gt; 100ª posição)
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Simule ganhos de pontuação nos {PILARES_CLP_2026_ABAIXO_100.length} pilares abaixo da 100ª
                  posição usando os pesos
                  oficiais do CLP 2026 (cálculo local em memória; não altera a base oficial).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setClpSimulacaoDeltas({
                      telecomunicacoes: 15,
                      saneamento: 15,
                    })
                  }
                  className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors"
                >
                  SITEC + Saneamento (+15)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setClpSimulacaoDeltas({
                      'acesso-educacao': 15,
                      'capital-humano': 15,
                    })
                  }
                  className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors"
                >
                  Educação + Capital humano (+15)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const todos: Record<string, number> = {};
                    for (const p of PILARES_CLP_2026_ABAIXO_100) {
                      todos[p.id] = 15;
                    }
                    setClpSimulacaoDeltas(todos);
                  }}
                  className="px-2.5 py-1.5 text-[11px] font-semibold text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors"
                >
                  Choque nos {PILARES_CLP_2026_ABAIXO_100.length} críticos (+15)
                </button>
                <button
                  type="button"
                  disabled={!simulacaoClp?.ativo}
                  onClick={() => setClpSimulacaoDeltas({})}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-400 disabled:opacity-45 rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Resetar
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {PILARES_CLP_2026_ABAIXO_100.map((pilar) => {
                const delta = clpSimulacaoDeltas[pilar.id] ?? 0;
                const maxGanho = Math.min(35, Math.floor(100 - pilar.nota));
                const notaSim = Math.min(100, pilar.nota + delta);
                const impactoGeral = delta * (pilar.pesoPct / 100);
                const ipaPilar = encontrarIpaItemParaIndicador(pilar.pastaPrincipal, pilar.nome);
                return (
                  <div
                    key={pilar.id}
                    className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                      delta > 0
                        ? 'border-teal-300 bg-teal-50/45'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-semibold text-slate-900 leading-snug">
                          {pilar.nome}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {pilar.pastaPrincipal} · Peso {formatarNumeroPtBr(pilar.pesoPct, 2)}% ·{' '}
                          <span className="font-semibold text-rose-700">{pilar.colocacao}º</span>
                        </p>
                        <div>
                          {ipaPilar ? (
                            <IpaScoreBadge
                              importancia={ipaPilar.importancia}
                              desempenho={ipaPilar.desempenho}
                              quadrante={ipaPilar.quadrante}
                            />
                          ) : (
                            <IpaPendenteBadge />
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatarNumeroPtBr(notaSim, 2)}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <input
                        type="range"
                        min={0}
                        max={maxGanho}
                        step={1}
                        aria-label={`Simular ganho em ${pilar.nome}`}
                        value={delta}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setClpSimulacaoDeltas((prev) => {
                            const next = { ...prev };
                            if (val <= 0) {
                              delete next[pilar.id];
                            } else {
                              next[pilar.id] = val;
                            }
                            return next;
                          });
                        }}
                        className="w-full accent-teal-700 cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="text-slate-500">
                          Atual: {formatarNumeroPtBr(pilar.nota, 2)}
                        </span>
                        {delta > 0 ? (
                          <span className="font-semibold text-emerald-700">
                            +{delta} pts (+{formatarNumeroPtBr(impactoGeral, 2)} no geral)
                          </span>
                        ) : (
                          <span className="text-slate-400">Sem alteração</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section
            aria-label="13 pilares do CLP 2026"
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-slate-900">
                  13 Pilares do CLP 2026 ({CLP_2026_JOINVILLE.edicao})
                </h2>
                <p className="text-xs text-slate-600 tabular-nums">
                  Joinville/SC (IBGE {CLP_2026_JOINVILLE.ibge}) ·{' '}
                  {CLP_2026_JOINVILLE.totalIndicadores} indicadores ·{' '}
                  {CLP_2026_JOINVILLE.totalDimensoes} dimensões ·{' '}
                  {CLP_2026_JOINVILLE.totalMunicipios} municípios avaliados
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setApenasPilaresClpCriticos(false)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    !apenasPilaresClpCriticos
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todos ({CLP_2026_JOINVILLE.pilares.length})
                </button>
                <button
                  type="button"
                  onClick={() => setApenasPilaresClpCriticos(true)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    apenasPilaresClpCriticos
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-rose-700 hover:text-rose-900'
                  }`}
                >
                  Abaixo da 100ª ({PILARES_CLP_2026_ABAIXO_100.length})
                </button>
              </div>
            </div>

            {/* Faixa de alerta dos pilares abaixo da 100ª posição */}
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-900">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                <span>
                  {PILARES_CLP_2026_ABAIXO_100.length} pilares abaixo da 100ª posição (prioridade
                  estratégica)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PILARES_CLP_2026_ABAIXO_100.map((pilar) => (
                  <span
                    key={pilar.id}
                    className="inline-flex items-center gap-1 rounded border border-rose-200/90 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-900 tabular-nums"
                  >
                    <span>{pilar.nome}</span>
                    <strong className="font-bold text-rose-700">{pilar.colocacao}º</strong>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600">{pilar.pastaPrincipal}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    <th className="py-2.5 px-3">Pilar</th>
                    <th className="py-2.5 px-3">Importância e desempenho</th>
                    <th className="py-2.5 px-3">Dimensão</th>
                    <th className="py-2.5 px-3 text-right">Peso</th>
                    <th className="py-2.5 px-3 text-right">Ind.</th>
                    <th className="py-2.5 px-3 text-right">Nota</th>
                    <th className="py-2.5 px-3 text-right">Colocação</th>
                    <th className="py-2.5 px-3 text-right">Delta</th>
                    <th className="py-2.5 px-3">Pasta principal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(apenasPilaresClpCriticos
                    ? PILARES_CLP_2026_ABAIXO_100
                    : CLP_2026_JOINVILLE.pilares
                  ).map((pilar) => {
                    const ehSitec = pilar.pastaPrincipal.includes('SITEC');
                    const critico = pilar.abaixoPosicao100;
                    const deltaSim = clpSimulacaoDeltas[pilar.id] ?? 0;
                    const notaExibida = Math.min(100, pilar.nota + deltaSim);
                    const ipaPilar = encontrarIpaItemParaIndicador(
                      pilar.pastaPrincipal,
                      pilar.nome
                    );
                    return (
                      <tr
                        key={pilar.id}
                        className={
                          deltaSim > 0
                            ? 'bg-teal-50/55 hover:bg-teal-50/90 transition-colors'
                            : critico
                              ? 'bg-rose-50/45 hover:bg-rose-50/80 transition-colors'
                              : 'bg-white hover:bg-slate-50/80 transition-colors'
                        }
                      >
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{pilar.nome}</span>
                            {critico && (
                              <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border border-amber-300 bg-amber-50 text-amber-900 whitespace-nowrap">
                                &gt; 100ª
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {ipaPilar ? (
                            <IpaScoreBadge
                              importancia={ipaPilar.importancia}
                              desempenho={ipaPilar.desempenho}
                              quadrante={ipaPilar.quadrante}
                            />
                          ) : (
                            <IpaPendenteBadge />
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {pilar.dimensao}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                          {formatarNumeroPtBr(pilar.pesoPct, 2)}%
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-700">
                          {pilar.numIndicadores}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                          <span>{formatarNumeroPtBr(notaExibida, 2)}</span>
                          {deltaSim > 0 && (
                            <span className="ml-1 text-[11px] font-bold text-emerald-700">
                              (+{deltaSim})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded font-bold border ${
                              critico
                                ? 'bg-rose-100 border-rose-300 text-rose-800'
                                : pilar.colocacao <= 50
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : 'bg-slate-100 border-slate-200 text-slate-800'
                            }`}
                          >
                            {pilar.colocacao}º
                          </span>
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right tabular-nums font-semibold whitespace-nowrap ${
                            pilar.delta > 0
                              ? 'text-emerald-700'
                              : pilar.delta < 0
                                ? 'text-rose-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {pilar.delta > 0 ? `+${pilar.delta}` : pilar.delta}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {onOpenPasta ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {pilar.pastaPrincipal.split('/').map((parte) => {
                                const sigla = parte.trim().toUpperCase();
                                const ehSitecParte = sigla === 'SITEC';
                                return (
                                  <button
                                    key={sigla}
                                    type="button"
                                    onClick={() => onOpenPasta(sigla)}
                                    title={`Abrir página da Pasta ${sigla}`}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
                                      ehSitecParte
                                        ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                                        : 'bg-white border-slate-200 text-slate-700 hover:border-teal-600 hover:text-teal-800'
                                    }`}
                                  >
                                    <span>{sigla}</span>
                                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border ${
                                ehSitec
                                  ? 'bg-teal-50 border-teal-200 text-teal-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-700'
                              }`}
                            >
                              {pilar.pastaPrincipal}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <ComparativoIndicadoresPanel dados={COMPARATIVO_CLP_2026} />
        </div>
      ) : indicadores.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-900">
                {indice.statusLabel}
              </h2>
              <p className="text-sm text-slate-600">
                {indice.statusIntegracao === 'sem_dado_cidade'
                  ? `Sem dado oficial neste índice para ${cidadeAtiva.nome}/${cidadeAtiva.uf}. ${indice.escalaTexto}.`
                  : `Sem dado numérico para simulação. ${indice.escalaTexto}.`}
              </p>
            </div>
          </div>

          <ul className="list-disc pl-8 space-y-1 text-xs text-slate-600">
            {indice.destaques.map((destaque) => (
              <li key={destaque}>{destaque}</li>
            ))}
          </ul>

          {onNavigateIndicesTab && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigateIndicesTab('importar')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Ir para Importar CSV
              </button>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Barra de filtros dos indicadores */}
          <section
            aria-label="Filtros dos indicadores do índice"
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar indicador, fonte, Pasta ou sobreposição..."
                  className="w-full pl-9 pr-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar por Pasta responsável"
                  value={filtroPasta}
                  onChange={(e) => setFiltroPasta(e.target.value)}
                  className="px-3 py-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none"
                >
                  <option value="TODAS">Todas as Pastas ({pastasDisponiveis.length})</option>
                  {pastasDisponiveis.map((pasta) => (
                    <option key={pasta} value={pasta}>
                      {pasta}
                    </option>
                  ))}
                </select>

                {gruposDisponiveis.length > 1 && (
                  <select
                    aria-label="Filtrar por dimensão ou eixo"
                    value={filtroGrupo}
                    onChange={(e) => setFiltroGrupo(e.target.value)}
                    className="px-3 py-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none max-w-[240px]"
                  >
                    <option value="TODOS">Todas as dimensões / eixos</option>
                    {gruposDisponiveis.map((grupo) => (
                      <option key={grupo} value={grupo}>
                        {grupo}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {contagemSitec > 0 && (
                  <button
                    type="button"
                    onClick={() => setApenasSitec((v) => !v)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      apenasSitec
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-teal-50/70 text-teal-800 border-teal-200 hover:bg-teal-100/70'
                    }`}
                  >
                    SITEC ({contagemSitec})
                  </button>
                )}

                {contagemSobrepostos > 0 && (
                  <button
                    type="button"
                    onClick={() => setApenasSobrepostos((v) => !v)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      apenasSobrepostos
                        ? 'bg-indigo-700 text-white border-indigo-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    Sobrepostos ({contagemSobrepostos})
                  </button>
                )}

                {qtdAlterados > 0 && (
                  <button
                    type="button"
                    onClick={() => setApenasAlterados((v) => !v)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      apenasAlterados
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-teal-800 border-teal-300 hover:bg-teal-50'
                    }`}
                  >
                    Alterados na simulação ({qtdAlterados})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 ml-auto">
                <div
                  role="group"
                  aria-label="Modo de visualização dos indicadores"
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setModoVisualizacao('AGRUPADO')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      modoVisualizacao === 'AGRUPADO'
                        ? 'bg-white text-teal-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Agrupado por Pasta
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoVisualizacao('LISTA')}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      modoVisualizacao === 'LISTA'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                    Lista
                  </button>
                </div>

                <p className="text-xs text-slate-500 tabular-nums">
                  Exibindo <strong className="text-slate-800">{indicadoresFiltrados.length}</strong> de{' '}
                  {indicadores.length} indicadores
                  {modoVisualizacao === 'AGRUPADO'
                    ? ` · ${gruposPorPasta.length} ${gruposPorPasta.length === 1 ? 'Pasta' : 'Pastas'}`
                    : ''}
                  {contagemSimulaveis > 0 ? ` · ${contagemSimulaveis} simuláveis` : ''}
                </p>
              </div>
            </div>
          </section>

          {/* Legenda compacta dos termômetros (apenas quando há termômetros) */}
          {indice.suportaWhatIf && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-1 text-[11px] text-slate-600">
              <span className="font-medium text-slate-700">Legenda dos termômetros:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block" />
                {cidadeAtiva.nome} (Oficial)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600 ring-2 ring-teal-200 inline-block" />
                {cidadeAtiva.nome} (Meta simulada)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-0.5 h-3 bg-slate-600 inline-block" />
                Cidade do meio
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-0.5 h-3 bg-emerald-700 inline-block" />
                20% melhores (porte 500k–1M)
              </span>
            </div>
          )}

          {/* Lista de indicadores */}
          {indicadoresFiltrados.length === 0 ? (
            <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                Nenhum indicador corresponde aos filtros selecionados.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBusca('');
                  setFiltroPasta('TODAS');
                  setFiltroGrupo('TODOS');
                  setApenasSitec(false);
                  setApenasSobrepostos(false);
                  setApenasAlterados(false);
                }}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline"
              >
                Limpar filtros
              </button>
            </section>
          ) : modoVisualizacao === 'AGRUPADO' ? (
            <section
              aria-label="Indicadores do índice agrupados por Pasta"
              className="space-y-3"
            >
              {gruposPorPasta.map((grupo, idx) => {
                const expandido = isPastaExpandida(grupo.pastaChave, idx);
                const ehSitecGrupo = grupo.siglaPrincipal === 'SITEC';

                return (
                  <div
                    key={grupo.pastaChave}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    <div
                      className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        expandido ? 'bg-slate-50/80 border-b border-slate-200' : 'bg-white hover:bg-slate-50/60'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={expandido}
                        onClick={() => togglePastaExpandida(grupo.pastaChave, idx)}
                        className="flex items-start sm:items-center gap-3 text-left min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                      >
                        <span className="mt-0.5 sm:mt-0 text-slate-500 shrink-0">
                          {expandido ? (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-mono text-xs font-bold px-2 py-0.5 rounded border whitespace-nowrap shrink-0 ${
                                ehSitecGrupo
                                  ? 'border-teal-300 bg-teal-50 text-teal-900'
                                  : 'border-slate-200 bg-slate-100 text-slate-900'
                              }`}
                            >
                              {grupo.pastaChave}
                            </span>
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {grupo.pastaNome}
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-slate-200 bg-white text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                              {grupo.itens.length}{' '}
                              {grupo.itens.length === 1 ? 'indicador' : 'indicadores'}
                            </span>
                            {grupo.simuladosNoGrupo > 0 && (
                              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-teal-300 bg-teal-50 text-teal-900 tabular-nums whitespace-nowrap shrink-0">
                                {grupo.simuladosNoGrupo} simulado
                                {grupo.simuladosNoGrupo === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      {onOpenPasta && (
                        <button
                          type="button"
                          onClick={() => onOpenPasta(grupo.siglaPrincipal)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 hover:border-teal-400 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-2 focus-visible:outline-teal-700"
                        >
                          <span>Abrir Pasta</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {expandido && (
                      <div className="divide-y divide-slate-200">
                        {grupo.itens.map((ind) => (
                          <IndicadorRow
                            key={ind.id}
                            ind={ind}
                            nomeCidade={cidadeAtiva.nome}
                            valorSimulado={overrides[ind.id]}
                            onChangeSimulado={handleChangeSimulado}
                            onResetIndicador={handleResetIndicador}
                            onOpenPasta={onOpenPasta}
                            ocultarBadgePastaPrincipal
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Grupo separado para indicadores fora do controle direto da Prefeitura */}
              {itensExternosFiltrados.length > 0 && (() => {
                const chaveExt = '__COMPETENCIA_EXTERNA__';
                const expandidoExt =
                  chaveExt in pastasExpandidas
                    ? pastasExpandidas[chaveExt]
                    : temFiltroRestritivoAtivo || gruposPorPasta.length === 0;
                return (
                  <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
                    <div
                      className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        expandidoExt ? 'bg-slate-100/80 border-b border-slate-200' : 'hover:bg-slate-100/60'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={expandidoExt}
                        onClick={() =>
                          setPastasExpandidas((prev) => ({
                            ...prev,
                            [chaveExt]: !expandidoExt,
                          }))
                        }
                        className="flex items-start sm:items-center gap-3 text-left min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                      >
                        <span className="mt-0.5 sm:mt-0 text-slate-500 shrink-0">
                          {expandidoExt ? (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                        <Landmark className="w-4 h-4 text-slate-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded border border-slate-300 bg-white text-slate-800 whitespace-nowrap shrink-0">
                              EXTERNO
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              Fora do Controle Direto da Prefeitura (Atribuição Externa)
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded border border-slate-300 bg-white text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                              {itensExternosFiltrados.length}{' '}
                              {itensExternosFiltrados.length === 1 ? 'indicador' : 'indicadores'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Indicadores atribuídos ao Poder Judiciário, Legislativo/Justiça Eleitoral ou Rede Estadual/Federal.
                          </p>
                        </div>
                      </button>
                    </div>

                    {expandidoExt && (
                      <div className="divide-y divide-slate-200">
                        {itensExternosFiltrados.map((ind) => (
                          <IndicadorRow
                            key={ind.id}
                            ind={ind}
                            nomeCidade={cidadeAtiva.nome}
                            valorSimulado={overrides[ind.id]}
                            onChangeSimulado={handleChangeSimulado}
                            onResetIndicador={handleResetIndicador}
                            onOpenPasta={onOpenPasta}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </section>
          ) : (
            <section
              aria-label="Lista de indicadores do índice"
              className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden"
            >
              {indicadoresFiltrados.map((ind) => (
                <IndicadorRow
                  key={ind.id}
                  ind={ind}
                  nomeCidade={cidadeAtiva.nome}
                  valorSimulado={overrides[ind.id]}
                  onChangeSimulado={handleChangeSimulado}
                  onResetIndicador={handleResetIndicador}
                  onOpenPasta={onOpenPasta}
                />
              ))}
            </section>
          )}

          {/* Referência rápida de cor acessível (mantém uso de TOM_TEXTO_FAIXA se necessário) */}
          <p className="text-[11px] text-slate-500 px-1">
            <span className={TOM_TEXTO_FAIXA.slate}>
              Todos os valores oficiais são somente leitura. Qualquer ajuste nos sliders acima é
              temporário e existe apenas na sessão atual do navegador.
            </span>
          </p>
        </>
      )}
    </div>
  );
};
