import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronUp,
  Compass,
  EyeOff,
  Loader2,
  Send,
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
import {
  OUVIDORIA_2025_RESUMO,
  getResumoOuvidoriaPorPasta,
} from '../../data/ouvidoria2025Data';
import {
  enviarPerguntaAssistente,
  type AssistantChatModo,
} from '../../services/api';

const AVATAR_IA_IMAGE_URL =
  '/assets/aistudio/rdnsantos_front_angle_light_expression_--ar_34_--edit_httpss._7ebd43fa-2a25-4c04-949f-78f3f8eace76_0_74845148.png';

export interface LowPolyAssistantProps {
  onSelectIndice?: (indiceId: IndiceHomeId) => void;
  onSelectPasta?: (pastaSigla: string) => void;
  onNavigateOuvidoria?: () => void;
  pastaSigla?: string | null;
}

interface RespostaPerguntaLivre {
  pergunta: string;
  resposta: string;
  modo: AssistantChatModo;
  fontesUsadas: string[];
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
 * Rosto temporário da IA CitInsight (retrato low-poly anexo) com fallback geométrico SVG
 * caso a imagem não carregue.
 */
const LowPolyAvatar: React.FC<{ ativo: boolean }> = ({ ativo }) => {
  const [imgErro, setImgErro] = useState(false);

  return (
    <div
      className={`relative w-16 h-20 sm:w-[76px] sm:h-[94px] shrink-0 flex items-center justify-center rounded-2xl overflow-hidden border transition-all duration-300 ${
        ativo
          ? 'border-teal-500 ring-2 ring-teal-500/20 shadow-sm'
          : 'border-slate-200/90 shadow-2xs'
      } ${imgErro ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950' : 'bg-[#f4f5f0]'}`}
    >
      {!imgErro ? (
        <img
          src={AVATAR_IA_IMAGE_URL}
          alt="Assistente Executiva CitInsight"
          referrerPolicy="no-referrer"
          onError={() => setImgErro(true)}
          className="w-full h-full object-cover object-top select-none"
        />
      ) : (
        <svg
          viewBox="0 0 88 88"
          className="relative w-14 h-14 animate-lowpoly-breathe"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <polygon points="44,8 25,22 44,26" fill="#22d3ee" />
          <polygon points="44,8 63,22 44,26" fill="#06b6d4" />
          <polygon points="25,22 44,26 30,36" fill="#0f766e" />
          <polygon points="63,22 44,26 58,36" fill="#14b8a6" />
          <polygon points="44,26 30,36 44,44" fill="#0d9488" />
          <polygon points="44,26 58,36 44,44" fill="#10b981" />
          <polygon points="44,44 32,58 44,64" fill="#14b8a6" />
          <polygon points="44,44 56,58 44,64" fill="#06b6d4" />
          <polygon points="32,58 44,64 44,78" fill="#0f766e" />
          <polygon points="56,58 44,64 44,78" fill="#0e7490" />
        </svg>
      )}
    </div>
  );
};

const CHIPS_PRINCIPAIS: Array<{
  id: TopicoAssistenteId;
  label: string;
  icone: React.FC<{ className?: string }>;
}> = [
  { id: 'resumo_dia', label: 'Como está a cidade hoje?', icone: Sparkles },
  { id: 'cegueira_fepese', label: 'O que precisa de atenção?', icone: EyeOff },
  { id: 'onde_focar', label: 'Por onde começar?', icone: Target },
];

export const LowPolyAssistant: React.FC<LowPolyAssistantProps> = ({
  onSelectIndice,
  onSelectPasta,
  onNavigateOuvidoria,
  pastaSigla = null,
}) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const [topicoAtivo, setTopicoAtivo] = useState<TopicoAssistenteId | null>(null);
  const [perguntaInput, setPerguntaInput] = useState('');
  const [enviandoPergunta, setEnviandoPergunta] = useState(false);
  const [respostaLivre, setRespostaLivre] = useState<RespostaPerguntaLivre | null>(null);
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
              valor: `${dadosReais.iegm?.scoreTextoOficial ?? '—'} · Média de SC (TCE-SC) — sem nota individual da cidade`,
              destaque: 'aviso',
            },
            {
              label: 'Metas e Projetos ativos (Joinville)',
              valor: `${dadosReais.totalOkrs} metas salvas · ${dadosReais.okrsVinculadosCongress} vinculadas ao Congress (${dadosReais.totalOkrs - dadosReais.okrsVinculadosCongress} sem vínculo)`,
              destaque: 'neutro',
            },
          ]
        : [
            {
              label: `Rankings com dado oficial (${cidadeAtiva.nome}/${cidadeAtiva.uf})`,
              valor: `${dadosReais.comDadoCidade.length} de ${indicesCidade.length} rankings com registro oficial carregado`,
              destaque: 'neutro',
            },
            {
              label: 'IPS Brasil 2026',
              valor: `${dadosReais.ips?.scoreTextoOficial ?? 'Sem dado oficial'} · ${dadosReais.ips?.posicaoResumo ?? 'sem dado'}`,
              destaque: dadosReais.ips?.scoreOficial !== null ? 'positivo' : 'aviso',
            },
            {
              label: 'CSC 2026 (Top 100)',
              valor: dadosReais.csc?.scoreTextoOficial ?? 'Sem dado oficial neste ranking',
              destaque: dadosReais.csc?.statusIntegracao === 'sem_dado_cidade' ? 'aviso' : 'positivo',
            },
            {
              label: 'Referência Joinville (CLP 2025 & Metas)',
              valor: `Joinville #${CLP_2025_JOINVILLE.geral.colocacao} no CLP (${dadosReais.totalPilaresCriticosClp} alertas > 100ª) · ${dadosReais.totalOkrs} metas no modelo-referência`,
              destaque: 'neutro',
            },
          ];

      return {
        titulo: ehJoinville
          ? 'Como está Joinville/SC hoje (IBGE 4209102)'
          : `Como está ${cidadeAtiva.nome}/${cidadeAtiva.uf} hoje`,
        subtitulo:
          'Dados oficiais dos 5 rankings integrados, alertas abaixo da 100ª posição e carteira de metas.',
        linhas,
        notaTransparencia: `IGMA e REM-F seguem aguardando base oficial (valor técnico: null). O IEGM 2024 mostra a Média de SC (TCE-SC), sem nota municipal individual.${avisoMultiCidade}`,
        atalhos: atalhosBase,
      };
    }

    if (topicoAtivo === 'cegueira_fepese') {
      const samaCob = dadosReais.sama?.coberturaFepese;
      const atalhosAtencao = [
        ...(onNavigateOuvidoria
          ? [
              {
                label: 'Ver Ouvidoria 2025',
                acao: onNavigateOuvidoria,
                primario: true,
              },
            ]
          : []),
        ...atalhosBase.map((a) => ({
          ...a,
          primario: onNavigateOuvidoria ? false : a.primario,
        })),
      ];
      return {
        titulo: 'O que precisa de atenção — Ouvidoria 2025 e itens sem painel',
        subtitulo:
          'Pressão cidadã no relatório da Ouvidoria 2025, lacunas do Joinville 360 (FEPESE) e rankings pendentes.',
        linhas: [
          {
            label: 'Ouvidoria 2025 (Voz do Cidadão)',
            valor: `SEINFRA, SAMA e SES concentram 65,9% das ${OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} manifestações da Ouvidoria 2025 (${OUVIDORIA_2025_RESUMO.top3PastasConcentracao.totalProcessos.toLocaleString('pt-BR')} processos no 1º despacho)`,
            destaque: 'critico',
          },
          {
            label: 'Painéis de acompanhamento nas 25 Pastas',
            valor: `${PANORAMA_FEPESE_REAL.pastasForaEscopo} de ${PANORAMA_FEPESE_REAL.totalPastas} Pastas fora do escopo inicial · ${PANORAMA_FEPESE_REAL.prontas}/${PANORAMA_FEPESE_REAL.totalPerguntas} perguntas prontas (${formatarNumeroPtBr(PANORAMA_FEPESE_REAL.prontasPct, 1)}%) e ${PANORAMA_FEPESE_REAL.backlog} em fila (${formatarNumeroPtBr(PANORAMA_FEPESE_REAL.backlogPct, 1)}%)`,
            destaque: 'critico',
          },
          {
            label: 'Pasta SAMA (Referência)',
            valor: samaCob
              ? `${samaCob.semDado} / ${samaCob.totalIndicadores} indicadores sem painel de acompanhamento · i-Amb (IEGM) sem recorte municipal (Média de SC / TCE-SC)`
              : 'Sem dados calibrados',
            destaque: 'aviso',
          },
          {
            label: 'Pastas com 0 perguntas no relatório FEPESE e pendentes',
            valor: `${CEGUEIRA_OPERACIONAL_FEPESE.slice(0, 2)
              .map((item) => `${item.pastas} (${item.statusTag})`)
              .join(' · ')} · ${
              dadosReais.pendentes.length > 0
                ? `${dadosReais.pendentes.map((p) => p.sigla).join(' e ')} aguardando base oficial (null)`
                : 'Sem índices pendentes'
            }`,
            destaque: 'neutro',
          },
        ],
        notaTransparencia: `Lacunas permanecem explicitamente como null até entrega de painel operacional; relatório da Ouvidoria 2025 sem recorte por bairro (recortePorBairro: null).${avisoMultiCidade}`,
        atalhos: atalhosAtencao,
      };
    }

    if (topicoAtivo === 'onde_focar') {
      const topPilaresCriticos = [...PILARES_CLP_2025_ABAIXO_100].sort(
        (a, b) => b.colocacao - a.colocacao
      );
      const q1Sama = dadosReais.sama?.matrizIpa.filter((m) => m.quadrante === 'Q1') ?? [];

      return {
        titulo: 'Por onde começar — Prioridades de maior impacto',
        subtitulo:
          'Pilares do CLP 2025 abaixo da 100ª posição e indicadores prioritários (Alta Importância · Baixo Desempenho).',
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
            label: 'Foco imediato na Pasta SAMA',
            valor:
              q1Sama.length > 0
                ? q1Sama.map((q) => q.indicador).join(' · ')
                : 'Sem itens prioritários calibrados',
            destaque: 'neutro',
          },
        ],
        notaTransparencia: `Critério objetivo: 6 pilares do CLP 2025 com colocação > 100ª e priorização da Pasta SAMA (percepção cidadã pendente de calibração com Ouvidoria 156).${avisoMultiCidade}`,
        atalhos: atalhosBase,
      };
    }

    // escopo_iegm
    return {
      titulo: 'Como funciona a nota do IEGM 2024 (TCE-SC)',
      subtitulo: 'Transparência sobre a Média de SC (TCE-SC) disponível na base oficial.',
      linhas: [
        {
          label: 'Agregado publicado na base atual',
          valor: `${dadosReais.iegm?.scoreTextoOficial ?? '0,47 · Faixa C'} (Média de SC — TCE-SC)`,
          destaque: 'aviso',
        },
        {
          label: 'Recorte disponível',
          valor: 'Média de SC (TCE-SC) — sem nota individual de Joinville na base atual (null)',
          destaque: 'critico',
        },
        {
          label: 'Impacto na Pasta SAMA (i-Amb)',
          valor: 'i-Amb mantido sem dado municipal (null) até importação do boletim individual do TCE-SC',
          destaque: 'neutro',
        },
      ],
      notaTransparencia: `O CitInsight não substitui a Média de SC (TCE-SC) por nota municipal estimada.${avisoMultiCidade}`,
      atalhos: atalhosBase,
    };
  }, [topicoAtivo, ehJoinville, cidadeAtiva, dadosReais, indicesCidade.length, onSelectIndice, onSelectPasta, onNavigateOuvidoria]);

  const gerarFallbackLocal = (pergunta: string): RespostaPerguntaLivre => {
    const norm = pergunta
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (!ehJoinville) {
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Para ${cidadeAtiva.nome}/${cidadeAtiva.uf}, o CitInsight exibe ${dadosReais.comDadoCidade.length} de ${indicesCidade.length} rankings com dados oficiais carregados. O diagnóstico detalhado de 25 Pastas, cobertura FEPESE e Ouvidoria 2025 pertence ao modelo-referência de Joinville/SC (IBGE 4209102); demais dados municipais permanecem como null.`,
        fontesUsadas: ['Catálogo Multi-Cidade CitInsight (dados oficiais)'],
      };
    }

    const siglaDetectada =
      pastaSigla?.trim().toUpperCase() ||
      Object.keys(CONSULTORES_POR_PASTA).find((sigla) =>
        new RegExp(`\\b${sigla.toLowerCase()}\\b`).test(norm)
      ) ||
      null;

    if (siglaDetectada && CONSULTORES_POR_PASTA[siglaDetectada]) {
      const consultor = CONSULTORES_POR_PASTA[siglaDetectada];
      const ouvPasta = getResumoOuvidoriaPorPasta(siglaDetectada);
      const linhasDiag = consultor.diagnostico
        .slice(0, 3)
        .map((d) => `• ${d.label}: ${d.valor !== null ? d.valor : 'sem dado municipal (null)'}`);
      const linhaOuv =
        ouvPasta.volumePrimeiroDespacho !== null
          ? `• Ouvidoria 2025: ${ouvPasta.volumePrimeiroDespacho.toLocaleString('pt-BR')} processos (${formatarNumeroPtBr(ouvPasta.percentualTotal, 2)}% · sem recorte por bairro: null).`
          : '• Ouvidoria 2025: sem registro nominal separado no consolidado (null).';
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: [
          `Resumo oficial da Pasta ${consultor.pastaSigla} (${consultor.pastaNome}):`,
          ...linhasDiag,
          linhaOuv,
        ].join('\n'),
        fontesUsadas: [`Consultor IPA ${consultor.pastaSigla}`, 'Ouvidoria 2025 (Joinville)'],
      };
    }

    if (
      norm.includes('ouvidoria') ||
      norm.includes('reclamac') ||
      norm.includes('denuncia') ||
      norm.includes('bairro') ||
      norm.includes('lampada') ||
      norm.includes('asfalto')
    ) {
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `A Ouvidoria 2025 de Joinville registrou ${OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} processos (${formatarNumeroPtBr(OUVIDORIA_2025_RESUMO.respondidosPct, 2)}% respondidos), sendo 31.113 reclamações e 12.495 denúncias.\nSEINFRA, SAMA e SES concentram 65,9% (${OUVIDORIA_2025_RESUMO.top3PastasConcentracao.totalProcessos.toLocaleString('pt-BR')} processos) no 1º despacho. O relatório anual não traz recorte por bairro (recortePorBairro: null).`,
        fontesUsadas: ['Ouvidoria 2025 (Joinville)'],
      };
    }

    if (norm.includes('iegm') || norm.includes('tce')) {
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `No IEGM 2024, a base oficial traz apenas a Média de SC (TCE-SC): ${dadosReais.iegm?.scoreTextoOficial ?? '0,47 · Faixa C'}. Não há nota municipal individual de Joinville disponível na base atual (null).`,
        fontesUsadas: ['IEGM 2024 (Média de SC · TCE-SC)'],
      };
    }

    if (
      norm.includes('focar') ||
      norm.includes('priorid') ||
      norm.includes('clp') ||
      norm.includes('pilar') ||
      norm.includes('comecar')
    ) {
      const pilares = [...PILARES_CLP_2025_ABAIXO_100]
        .sort((a, b) => b.colocacao - a.colocacao)
        .map((p) => `• ${p.nome} (${p.colocacao}º · Pasta ${p.pastaPrincipal})`)
        .join('\n');
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Prioridades objetivas no CLP 2025 (${CLP_2025_JOINVILLE.geral.colocacao}º geral · ${dadosReais.totalPilaresCriticosClp} pilares abaixo da 100ª posição):\n${pilares}`,
        fontesUsadas: ['CLP 2025 (6ª Edição)'],
      };
    }

    return {
      pergunta,
      modo: 'FALLBACK_DETERMINISTICO',
      resposta: [
        `Joinville/SC (IBGE 4209102): IPS 2026 em #35 BR (${dadosReais.ips?.scoreTextoOficial ?? '69,93 pts'}), CSC 2026 em #${CSC_2026_JOINVILLE.posicaoTop100} (Δ +${CSC_2026_JOINVILLE.deltaPosicao}) e CLP 2025 em #${CLP_2025_JOINVILLE.geral.colocacao} (${dadosReais.totalPilaresCriticosClp} pilares > 100ª).`,
        `Na Ouvidoria 2025 foram ${OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} processos (SEINFRA, SAMA e SES concentram 65,9%; recortePorBairro: null) e há ${dadosReais.totalOkrs} metas ativas. IGMA, REM-F e nota municipal do IEGM seguem indisponíveis (null).`,
      ].join('\n'),
      fontesUsadas: ['IPS Brasil 2026', 'CSC 2026', 'CLP 2025', 'Ouvidoria 2025 (Joinville)'],
    };
  };

  const handleEnviarPergunta = async (event: React.FormEvent) => {
    event.preventDefault();
    const textoLimpo = perguntaInput.trim();
    if (textoLimpo.length < 2 || enviandoPergunta) return;

    setTopicoAtivo(null);
    setEnviandoPergunta(true);

    try {
      const resp = await enviarPerguntaAssistente({
        cidade_ibge: cidadeAtiva.codigoIbge || '4209102',
        pasta_sigla: pastaSigla ?? null,
        pergunta: textoLimpo,
      });
      setRespostaLivre({
        pergunta: textoLimpo,
        resposta: resp.resposta,
        modo: resp.modo,
        fontesUsadas: resp.fontes_usadas,
      });
      setPerguntaInput('');
    } catch {
      setRespostaLivre(gerarFallbackLocal(textoLimpo));
      setPerguntaInput('');
    } finally {
      setEnviandoPergunta(false);
    }
  };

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

  const modoHeaderLlm = respostaLivre?.modo === 'LLM';

  return (
    <section
      aria-label="Assistente Executivo CitInsight"
      className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden"
    >
      {/* Hero horizontal compacto */}
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
          <LowPolyAvatar ativo={topicoAtivo !== null || respostaLivre !== null || enviandoPergunta} />

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-tight">
                Assistente Executivo CitInsight
              </h2>
              <span
                className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${
                  modoHeaderLlm
                    ? 'border-cyan-200 bg-cyan-50 text-cyan-900'
                    : 'border-teal-200 bg-teal-50 text-teal-800'
                }`}
              >
                {modoHeaderLlm ? 'Consultor IA' : 'Dados oficiais'}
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
                    onClick={() => {
                      setRespostaLivre(null);
                      setTopicoAtivo((atual) => (atual === chip.id ? null : chip.id));
                    }}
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

            {/* Campo discreto de pergunta livre (Fase 2.1 com fallback automático) */}
            <form
              onSubmit={(e) => void handleEnviarPergunta(e)}
              className="pt-1.5 flex items-center gap-2 max-w-2xl"
            >
              <input
                type="text"
                value={perguntaInput}
                onChange={(e) => setPerguntaInput(e.target.value)}
                maxLength={500}
                disabled={enviandoPergunta}
                aria-label="Pergunte sobre a cidade ou esta Pasta"
                placeholder="Pergunte sobre a cidade ou esta Pasta..."
                className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600 transition-colors"
              />
              <button
                type="submit"
                disabled={enviandoPergunta || perguntaInput.trim().length < 2}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                {enviandoPergunta ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Consultando...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enviar</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Painel de resposta da pergunta livre */}
      {respostaLivre && (
        <div className="border-t border-slate-200 bg-slate-50/70 px-4 sm:px-5 py-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${
                    respostaLivre.modo === 'LLM'
                      ? 'border-cyan-200 bg-cyan-50 text-cyan-900'
                      : 'border-teal-200 bg-teal-50 text-teal-800'
                  }`}
                >
                  {respostaLivre.modo === 'LLM' ? 'Consultor IA' : 'Dados oficiais'}
                </span>
                <p className="text-xs font-medium text-slate-500 truncate">
                  Pergunta: <span className="text-slate-800">{respostaLivre.pergunta}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRespostaLivre(null)}
              aria-label="Recolher resposta"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              Recolher
            </button>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-lg px-4 py-3 space-y-1.5 text-xs text-slate-800 leading-relaxed">
            {respostaLivre.resposta
              .split('\n')
              .filter((linha) => linha.trim().length > 0)
              .map((linha, idx) => (
                <p key={idx}>{linha}</p>
              ))}
          </div>

          {respostaLivre.fontesUsadas.length > 0 && (
            <p className="text-[11px] text-slate-500">
              <strong className="font-medium text-slate-600">Fontes consultadas:</strong>{' '}
              {respostaLivre.fontesUsadas.join(' · ')}
            </p>
          )}
        </div>
      )}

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
