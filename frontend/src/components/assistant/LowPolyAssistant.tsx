import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronUp,
  Compass,
  EyeOff,
  Sparkles,
  Target,
} from 'lucide-react';
import { useCidadeAtiva } from '../../context/CidadeContext';
import {
  formatarNumeroPtBr,
  getIndicesCatalogoParaCidade,
  type IndiceHomeId,
} from '../../data/indicesCatalogoHome';
import {
  CLP_2025_JOINVILLE,
  PILARES_CLP_2025_ABAIXO_100,
} from '../../data/clp2025Data';
import { CSC_2026_JOINVILLE } from '../../data/csc2026Data';
import {
  CEGUEIRA_OPERACIONAL_FEPESE,
  PANORAMA_FEPESE_REAL,
} from '../../data/lacunasOperacionaisData';
import { CONSULTORES_POR_PASTA } from '../../data/consultores';
import {
  OKRS_UPDATED_EVENT,
  carregarOkrsLocais,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';

export interface LowPolyAssistantProps {
  onSelectIndice?: (indiceId: IndiceHomeId) => void;
  onSelectPasta?: (pastaSigla: string) => void;
}

type TopicoAssistenteId = 'resumo_dia' | 'cegueira_fepese' | 'onde_focar' | 'escopo_iegm';

interface LinhaResposta {
  label: string;
  valor: string;
  destaque?: 'critico' | 'positivo' | 'neutro' | 'aviso';
}

interface RespostaEstruturada {
  titulo: string;
  subtitulo: string;
  linhas: LinhaResposta[];
  notaTransparencia: string;
  atalhos: Array<{
    label: string;
    acao: () => void;
    primario?: boolean;
  }>;
}

/**
 * Avatar geométrico facetado (low poly) em SVG puro nas cores do CitInsight:
 * azul-ardósia (#0f172a / #1e293b / #334155), verde-petróleo/esmeralda (#0f766e / #14b8a6 / #10b981)
 * e ciano (#06b6d4 / #22d3ee / #67e8f9).
 */
const LowPolyAvatarSvg: React.FC<{ ativo: boolean }> = ({ ativo }) => (
  <div
    className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 flex items-center justify-center rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950 border border-slate-700/80 shadow-xs overflow-hidden"
    aria-hidden="true"
  >
    {/* Aura suave de fundo */}
    <div
      className={`absolute inset-1 rounded-xl bg-radial from-cyan-400/20 via-teal-500/10 to-transparent transition-opacity duration-500 ${
        ativo ? 'opacity-100' : 'opacity-70'
      }`}
    />
    <svg
      viewBox="0 0 88 88"
      className="relative w-14 h-14 sm:w-16 sm:h-16 animate-lowpoly-breathe"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Coroa superior — facetas ciano e teal */}
      <polygon points="44,8 25,22 44,26" fill="#22d3ee" />
      <polygon points="44,8 63,22 44,26" fill="#06b6d4" />
      <polygon points="25,22 14,38 30,36" fill="#1e293b" />
      <polygon points="63,22 74,38 58,36" fill="#0f172a" />

      {/* Testa / núcleo prismático */}
      <polygon points="25,22 44,26 30,36" fill="#0f766e" />
      <polygon points="63,22 44,26 58,36" fill="#14b8a6" />
      <polygon points="44,26 30,36 44,44" fill="#0d9488" />
      <polygon points="44,26 58,36 44,44" fill="#10b981" />

      {/* Facetas laterais (face esquerda e direita) */}
      <polygon points="14,38 30,36 22,56" fill="#334155" />
      <polygon points="74,38 58,36 66,56" fill="#1e293b" />
      <polygon points="30,36 44,44 32,58" fill="#0f172a" />
      <polygon points="58,36 44,44 56,58" fill="#1e293b" />

      {/* Olhos / sensores luminosos geométricos */}
      <polygon points="31,42 38,44 34,47" fill="#67e8f9" />
      <polygon points="57,42 50,44 54,47" fill="#67e8f9" />

      {/* Facetas inferiores / queixo cristalino */}
      <polygon points="30,36 22,56 32,58" fill="#0f766e" />
      <polygon points="58,36 66,56 56,58" fill="#0d9488" />
      <polygon points="44,44 32,58 44,64" fill="#14b8a6" />
      <polygon points="44,44 56,58 44,64" fill="#06b6d4" />

      {/* Base do cristal */}
      <polygon points="22,56 32,58 44,78" fill="#1e293b" />
      <polygon points="66,56 56,58 44,78" fill="#0f172a" />
      <polygon points="32,58 44,64 44,78" fill="#0f766e" />
      <polygon points="56,58 44,64 44,78" fill="#0e7490" />

      {/* Arestas sutis de lapidação */}
      <polyline
        points="44,8 25,22 14,38 22,56 44,78 66,56 74,38 63,22 44,8"
        stroke="#67e8f9"
        strokeOpacity="0.45"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <line x1="44" y1="8" x2="44" y2="78" stroke="#a5f3fc" strokeOpacity="0.22" strokeWidth="0.7" />
    </svg>
  </div>
);

const CHIPS_PRINCIPAIS: Array<{
  id: TopicoAssistenteId;
  label: string;
  icone: React.FC<{ className?: string }>;
}> = [
  { id: 'resumo_dia', label: 'Resumo do dia', icone: Sparkles },
  { id: 'cegueira_fepese', label: 'Pendências e cegueira FEPESE', icone: EyeOff },
  { id: 'onde_focar', label: 'Onde focar primeiro', icone: Target },
];

export const LowPolyAssistant: React.FC<LowPolyAssistantProps> = ({
  onSelectIndice,
  onSelectPasta,
}) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const [topicoAtivo, setTopicoAtivo] = useState<TopicoAssistenteId | null>(null);
  const [okrs, setOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrsLocais());

  useEffect(() => {
    const sync = () => setOkrs(carregarOkrsLocais());
    window.addEventListener(OKRS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const indicesCidade = useMemo(
    () => getIndicesCatalogoParaCidade(cidadeAtiva),
    [cidadeAtiva]
  );

  const dadosReais = useMemo(() => {
    const ips = indicesCidade.find((i) => i.id === 'ips-2026');
    const csc = indicesCidade.find((i) => i.id === 'csc-2026');
    const iegm = indicesCidade.find((i) => i.id === 'iegm-2024');
    const idgm = indicesCidade.find((i) => i.id === 'idgm-2024');
    const clp = indicesCidade.find((i) => i.id === 'clp-2025');
    const pendentes = indicesCidade.filter(
      (i) => i.statusIntegracao === 'pendente' || i.statusIntegracao === 'em_integracao'
    );
    const comDadoCidade = indicesCidade.filter(
      (i) =>
        i.statusIntegracao !== 'pendente' &&
        i.statusIntegracao !== 'em_integracao' &&
        i.statusIntegracao !== 'sem_dado_cidade'
    );
    const sama = CONSULTORES_POR_PASTA.SAMA;
    const okrsVinculadosCongress = okrs.filter(
      (o) =>
        o.congressLink &&
        o.congressLink.statusSincronizacao === 'vinculado' &&
        o.congressLink.congressProjetoId !== null
    ).length;

    return {
      ips,
      csc,
      iegm,
      idgm,
      clp,
      pendentes,
      comDadoCidade,
      sama,
      totalOkrs: okrs.length,
      okrsVinculadosCongress,
      totalPilaresCriticosClp: PILARES_CLP_2025_ABAIXO_100.length,
    };
  }, [indicesCidade, okrs]);

  const respostaAtiva: RespostaEstruturada | null = useMemo(() => {
    if (!topicoAtivo) return null;

    const atalhosBase = [
      ...(onSelectIndice
        ? [
            {
              label: 'Abrir CLP 2025',
              acao: () => onSelectIndice('clp-2025'),
              primario: true,
            },
          ]
        : []),
      ...(onSelectPasta
        ? [
            {
              label: 'Abrir Pasta SAMA',
              acao: () => onSelectPasta('SAMA'),
              primario: false,
            },
          ]
        : []),
    ];

    const avisoMultiCidade = !ehJoinville
      ? ` Cidade ativa: ${cidadeAtiva.nome}/${cidadeAtiva.uf}. O diagnóstico detalhado de 25 Pastas, cobertura FEPESE e OKRs está no modelo-referência de Joinville/SC (IBGE 4209102).`
      : '';

    if (topicoAtivo === 'resumo_dia') {
      const linhas: LinhaResposta[] = ehJoinville
        ? [
            {
              label: 'IPS Brasil 2026 (Joinville)',
              valor: `${dadosReais.ips?.scoreTextoOficial ?? '—'} · ${dadosReais.ips?.posicaoResumo ?? '—'}`,
              destaque: 'positivo',
            },
            {
              label: 'CSC 2026 (Top 100 nacional)',
              valor: `${CSC_2026_JOINVILLE.posicaoTop100}º lugar · Nota ${formatarNumeroPtBr(CSC_2026_JOINVILLE.notaOficial, 3)} (Δ +${CSC_2026_JOINVILLE.deltaPosicao} vs ${CSC_2026_JOINVILLE.posicao2024}º em 2024)`,
              destaque: 'positivo',
            },
            {
              label: 'CLP 2025 (6ª Edição)',
              valor: `${CLP_2025_JOINVILLE.geral.colocacao}º geral · Nota ${formatarNumeroPtBr(CLP_2025_JOINVILLE.geral.nota, 2)} (Δ ${CLP_2025_JOINVILLE.geral.delta}) · ${dadosReais.totalPilaresCriticosClp} pilares > 100ª`,
              destaque: 'critico',
            },
            {
              label: 'IEGM 2024 (TCE-SC)',
              valor: `${dadosReais.iegm?.scoreTextoOficial ?? '—'} · Escopo UF_TRIBUNAL (SC) — dado municipal individual = null`,
              destaque: 'aviso',
            },
            {
              label: 'OKRs ativos (modelo Joinville)',
              valor: `${dadosReais.totalOkrs} OKRs salvos · ${dadosReais.okrsVinculadosCongress} vinculados ao Congress (${dadosReais.totalOkrs - dadosReais.okrsVinculadosCongress} sem vínculo / null)`,
              destaque: 'neutro',
            },
          ]
        : [
            {
              label: `Índices com dado oficial (${cidadeAtiva.nome}/${cidadeAtiva.uf})`,
              valor: `${dadosReais.comDadoCidade.length} de ${indicesCidade.length} índices com registro oficial carregado`,
              destaque: 'neutro',
            },
            {
              label: 'IPS Brasil 2026',
              valor: `${dadosReais.ips?.scoreTextoOficial ?? 'Sem dado oficial'} · ${dadosReais.ips?.posicaoResumo ?? 'null'}`,
              destaque: dadosReais.ips?.scoreOficial !== null ? 'positivo' : 'aviso',
            },
            {
              label: 'CSC 2026 (Top 100)',
              valor: dadosReais.csc?.scoreTextoOficial ?? 'Sem dado oficial neste índice',
              destaque: dadosReais.csc?.statusIntegracao === 'sem_dado_cidade' ? 'aviso' : 'positivo',
            },
            {
              label: 'Referência Joinville (CLP 2025 & OKRs)',
              valor: `Joinville #${CLP_2025_JOINVILLE.geral.colocacao} no CLP (${dadosReais.totalPilaresCriticosClp} alertas > 100ª) · ${dadosReais.totalOkrs} OKRs no modelo-referência`,
              destaque: 'neutro',
            },
          ];

      return {
        titulo: ehJoinville
          ? 'Resumo executivo do dia — Joinville/SC (IBGE 4209102)'
          : `Resumo executivo do dia — ${cidadeAtiva.nome}/${cidadeAtiva.uf}`,
        subtitulo:
          'Leitura determinística dos 5 índices integrados, alertas > 100ª posição e carteira de OKRs.',
        linhas,
        notaTransparencia: `IGMA e REM-F seguem pendentes de carga oficial (valor = null). O IEGM 2024 está em escopo UF_TRIBUNAL (média estadual SC, sem nota municipal individual).${avisoMultiCidade}`,
        atalhos: atalhosBase,
      };
    }

    if (topicoAtivo === 'cegueira_fepese') {
      const samaCob = dadosReais.sama?.coberturaFepese;
      return {
        titulo: 'Pendências oficiais e cegueira operacional FEPESE',
        subtitulo:
          'Lacunas auditadas no relatório Joinville 360 (FEPESE · 22/12/2026) e índices sem carga municipal.',
        linhas: [
          {
            label: 'Cobertura FEPESE nas 25 Pastas',
            valor: `${PANORAMA_FEPESE_REAL.pastasForaEscopo} de ${PANORAMA_FEPESE_REAL.totalPastas} Pastas fora do escopo inicial · ${PANORAMA_FEPESE_REAL.prontas}/${PANORAMA_FEPESE_REAL.totalPerguntas} perguntas prontas (${formatarNumeroPtBr(PANORAMA_FEPESE_REAL.prontasPct, 1)}%) e ${PANORAMA_FEPESE_REAL.backlog} em backlog (${formatarNumeroPtBr(PANORAMA_FEPESE_REAL.backlogPct, 1)}%)`,
            destaque: 'critico',
          },
          {
            label: 'Pasta SAMA (Consultor PoC)',
            valor: samaCob
              ? `${samaCob.semDado} / ${samaCob.totalIndicadores} indicadores sem painel operacional entregue · i-Amb (IEGM) = null (escopo UF_TRIBUNAL SC)`
              : 'Sem dados calibrados',
            destaque: 'critico',
          },
          {
            label: 'Pastas com 0 perguntas no relatório FEPESE',
            valor: CEGUEIRA_OPERACIONAL_FEPESE.slice(0, 3)
              .map((item) => `${item.pastas} (${item.statusTag})`)
              .join(' · '),
            destaque: 'aviso',
          },
          {
            label: 'Índices pendentes de carga oficial',
            valor:
              dadosReais.pendentes.length > 0
                ? `${dadosReais.pendentes.map((p) => p.nome).join(' e ')} (sem estimativa; valor = null)`
                : 'Nenhum pendente',
            destaque: 'neutro',
          },
        ],
        notaTransparencia: `Lacunas permanecem explicitamente como null até publicação ou entrega de painel operacional — nenhuma estimativa foi gerada.${avisoMultiCidade}`,
        atalhos: atalhosBase,
      };
    }

    if (topicoAtivo === 'onde_focar') {
      const topPilaresCriticos = [...PILARES_CLP_2025_ABAIXO_100].sort(
        (a, b) => b.colocacao - a.colocacao
      );
      const q1Sama = dadosReais.sama?.matrizIpa.filter((m) => m.quadrante === 'Q1') ?? [];

      return {
        titulo: 'Onde focar primeiro — Prioridades objetivas de alavancagem',
        subtitulo:
          'Pilares do CLP 2025 abaixo da 100ª posição e indicadores Q1 (Alta Importância · Baixo Desempenho).',
        linhas: [
          ...topPilaresCriticos.slice(0, 4).map((pilar) => ({
            label: `CLP 2025 · ${pilar.nome} (${pilar.pastaPrincipal})`,
            valor: `${pilar.colocacao}º lugar · Nota ${formatarNumeroPtBr(pilar.nota, 2)} (peso ${formatarNumeroPtBr(pilar.pesoPct, 2)}% · Δ ${pilar.delta > 0 ? `+${pilar.delta}` : pilar.delta})`,
            destaque: 'critico' as const,
          })),
          {
            label: 'Demais pilares > 100ª no CLP 2025',
            valor: topPilaresCriticos
              .slice(4)
              .map((p) => `${p.nome} (${p.colocacao}º · ${p.pastaPrincipal})`)
              .join(' · '),
            destaque: 'aviso',
          },
          {
            label: 'Foco imediato na Pasta SAMA (IPA Q1)',
            valor:
              q1Sama.length > 0
                ? q1Sama.map((q) => q.indicador).join(' · ')
                : 'Sem itens Q1 calibrados',
            destaque: 'neutro',
          },
        ],
        notaTransparencia: `Critério estritamente objetivo: 6 pilares do CLP 2025 com colocação > 100ª e matriz IPA auditada da Pasta SAMA (percepção cidadã pendente de calibração com Ouvidoria 156).${avisoMultiCidade}`,
        atalhos: atalhosBase,
      };
    }

    // escopo_iegm
    return {
      titulo: 'Escopo oficial do IEGM 2024 (TCE-SC)',
      subtitulo: 'Transparência metodológica sobre a granularidade estadual disponível na base.',
      linhas: [
        {
          label: 'Agregado publicado na base atual',
          valor: `${dadosReais.iegm?.scoreTextoOficial ?? '0,47 · Faixa C'} (média estadual de Santa Catarina)`,
          destaque: 'aviso',
        },
        {
          label: 'Granularidade',
          valor: 'UF_TRIBUNAL (SC) — nota municipal individual de Joinville = null',
          destaque: 'critico',
        },
        {
          label: 'Impacto na Pasta SAMA (i-Amb)',
          valor: 'i-Amb mantido como null até importação do microdado municipal do TCE-SC',
          destaque: 'neutro',
        },
      ],
      notaTransparencia: `O CitInsight não substitui a média estadual UF_TRIBUNAL (SC) por nota municipal estimada.${avisoMultiCidade}`,
      atalhos: atalhosBase,
    };
  }, [topicoAtivo, ehJoinville, cidadeAtiva, dadosReais, indicesCidade.length, onSelectIndice, onSelectPasta]);

  const corValorDestaque = (destaque?: LinhaResposta['destaque']) => {
    switch (destaque) {
      case 'critico':
        return 'text-rose-800';
      case 'positivo':
        return 'text-teal-900';
      case 'aviso':
        return 'text-amber-900';
      default:
        return 'text-slate-800';
    }
  };

  return (
    <section
      aria-label="Assistente Executivo CitInsight"
      className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden"
    >
      {/* Hero horizontal compacto */}
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
          <LowPolyAvatarSvg ativo={topicoAtivo !== null} />

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-tight">
                Assistente Executivo CitInsight
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-teal-200 bg-teal-50 text-teal-800 whitespace-nowrap">
                Leitura determinística
              </span>
              {!ehJoinville && (
                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-amber-200 bg-amber-50 text-amber-900 whitespace-nowrap">
                  Governança em modelo-referência (Joinville)
                </span>
              )}
            </div>

            {ehJoinville ? (
              <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
                Joinville/SC ocupa{' '}
                <strong className="font-semibold text-slate-900">#35 no IPS 2026</strong> (
                {dadosReais.ips?.scoreTextoOficial ?? '69,27 pts'}),{' '}
                <strong className="font-semibold text-slate-900">
                  #{CSC_2026_JOINVILLE.posicaoTop100} no CSC 2026
                </strong>{' '}
                (Δ +{CSC_2026_JOINVILLE.deltaPosicao}) e{' '}
                <strong className="font-semibold text-slate-900">
                  #{CLP_2025_JOINVILLE.geral.colocacao} no CLP 2025
                </strong>{' '}
                (Δ {CLP_2025_JOINVILLE.geral.delta}), com{' '}
                <strong className="font-semibold text-rose-700">
                  {dadosReais.totalPilaresCriticosClp} pilares &gt; 100ª
                </strong>{' '}
                e{' '}
                <strong className="font-semibold text-teal-800">
                  {dadosReais.totalOkrs} OKRs ativos
                </strong>
                .
              </p>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
                Exibindo índices oficiais disponíveis para{' '}
                <strong className="font-semibold text-slate-900">
                  {cidadeAtiva.nome}/{cidadeAtiva.uf}
                </strong>{' '}
                ({dadosReais.comDadoCidade.length} de {indicesCidade.length} com dado oficial). O
                diagnóstico de 25 Pastas, cobertura FEPESE e {dadosReais.totalOkrs} OKRs ativos
                permanecem no modelo-referência de Joinville/SC (IBGE 4209102).
              </p>
            )}

            {/* 3 chips rápidos */}
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {CHIPS_PRINCIPAIS.map((chip) => {
                const Icone = chip.icone;
                const selecionado = topicoAtivo === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-expanded={selecionado}
                    onClick={() =>
                      setTopicoAtivo((atual) => (atual === chip.id ? null : chip.id))
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      selecionado
                        ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900'
                    }`}
                  >
                    <Icone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Painel de conversa guiada (expansível sob demanda) */}
      {respostaAtiva && (
        <div className="border-t border-slate-200 bg-slate-50/70 px-4 sm:px-5 py-4 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{respostaAtiva.titulo}</h3>
              <p className="text-xs text-slate-600 mt-0.5">{respostaAtiva.subtitulo}</p>
            </div>
            <button
              type="button"
              onClick={() => setTopicoAtivo(null)}
              aria-label="Recolher resposta do assistente"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              Recolher
            </button>
          </div>

          <dl className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {respostaAtiva.linhas.map((linha) => (
              <div
                key={linha.label}
                className="bg-white border border-slate-200/90 rounded-lg px-3.5 py-2.5 space-y-0.5"
              >
                <dt className="text-[11px] font-medium text-slate-500">{linha.label}</dt>
                <dd
                  className={`text-xs font-semibold leading-snug tabular-nums ${corValorDestaque(
                    linha.destaque
                  )}`}
                >
                  {linha.valor}
                </dd>
              </div>
            ))}
          </dl>

          {/* Nota de transparência (null explícito / UF_TRIBUNAL / multi-cidade) */}
          <div className="flex items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-950 leading-relaxed">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{respostaAtiva.notaTransparencia}</span>
          </div>

          {/* Atalhos diretos + pergunta sugerida complementar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {respostaAtiva.atalhos.map((atalho) => (
                <button
                  key={atalho.label}
                  type="button"
                  onClick={atalho.acao}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    atalho.primario
                      ? 'bg-teal-700 text-white hover:bg-teal-800'
                      : 'bg-white text-teal-800 border border-teal-200 hover:bg-teal-50 hover:border-teal-400'
                  }`}
                >
                  <span>{atalho.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>

            {topicoAtivo !== 'escopo_iegm' && (
              <button
                type="button"
                onClick={() => setTopicoAtivo('escopo_iegm')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
              >
                <Compass className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                Pergunta sugerida: Como está o IEGM (TCE-SC)?
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
