import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  IEGM_CIDADES_DO_PORTE,
  IEGM_JOINVILLE_2023,
  IEGM_JOINVILLE_2024,
  textoDimensaoJoinville,
  textoNotaIegm,
} from '../../data/iegmMunicipal';
import { CodigoConsultor } from './CodigoConsultor';
import { TextoResposta } from './TextoResposta';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  EyeOff,
  Loader2,
  MessageSquareText,
  Send,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useCidadeAtiva } from '../../context/CidadeContext';
import {
  formatarNumeroPtBr,
  getIndicesCatalogoParaCidade,
  type IndiceHomeId,
} from '../../data/indicesCatalogoHome';
import {
  CLP_2026_JOINVILLE,
  PILARES_CLP_2026_ABAIXO_100,
  formatarDeltaClp,
} from '../../data/clp2026Data';
import { CSC_2026_JOINVILLE } from '../../data/csc2026Data';
import {
  CEGUEIRA_OPERACIONAL_FEPESE,
  PANORAMA_FEPESE_REAL,
} from '../../data/lacunasOperacionaisData';
import { CONSULTORES_POR_PASTA } from '../../data/consultores';
import {
  OKRS_UPDATED_EVENT,
  calcularProgressoOkr,
  carregarOkrs,
  getPastaPorSigla,
  lerEstadoMetas,
  type KeyResultSalvo,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import {
  OUVIDORIA_2025_RESUMO,
  getResumoOuvidoriaPorPasta,
} from '../../data/ouvidoria2025Data';
import {
  ErroAssistente,
  enviarPerguntaAssistente,
  guardarCodigoAssistente,
  type AssistantChatModo,
  type AssistantCitacao,
  type AssistantComparativoContexto,
  type AssistantOkrContextoItem,
  type AssistantPrioridadeContextoItem,
  type ApiPrefeitaSemaforoPasta,
} from '../../services/api';
import {
  CIDADES_OFICIAIS_CATALOGO,
  JOINVILLE_PADRAO,
  type CidadeReferencia,
} from '../../data/cidadesCatalogo';
import {
  RANKING_PRIORIDADE_INDICADORES,
  ROTULO_FAIXA_PRIORIDADE,
  TOP_5_PRIORIDADES_CIDADE,
  formatarScorePrioridade,
} from '../../utils/prioridadeScore';
import { descreverCobranca, useCobrancas } from '../../data/cobrancasStore';
import { ROTULO_SEMAFORO_CURTO } from '../../utils/leituraPasta';
import { comUnidade, formatarPrazo, prazoVencido } from '../metas/CamposMeta';

const AVATAR_IA_IMAGE_URL =
  '/assets/aistudio/rdnsantos_front_angle_light_expression_--ar_34_--edit_httpss._7ebd43fa-2a25-4c04-949f-78f3f8eace76_0_74845148.png';

const PASTAS_COM_PLAYBOOK_DOCUMENTAL = new Set(['SAMA', 'SED', 'SEINFRA', 'SES', 'SITEC']);

export interface LowPolyAssistantProps {
  onSelectIndice?: (indiceId: IndiceHomeId) => void;
  onSelectPasta?: (pastaSigla: string) => void;
  onNavigateOuvidoria?: () => void;
  pastaSigla?: string | null;
  /** Mesma leitura mostrada na tela, para a IA explicar a cor pelo motivo certo. */
  semaforo?: ApiPrefeitaSemaforoPasta[];
}

function descreverResultado(kr: KeyResultSalvo): string {
  const valor = (n: number) => comUnidade(n, kr.unidadeAlvo);
  const partes = [kr.descricao.slice(0, 160)];
  if (typeof kr.valorInicial === 'number') partes.push(`ponto de partida ${valor(kr.valorInicial)}`);
  if (typeof kr.valorAlvo === 'number') partes.push(`alvo ${valor(kr.valorAlvo)}`);
  partes.push(
    typeof kr.valorAtual === 'number'
      ? `última medição ${valor(kr.valorAtual)}${kr.medidoEm ? ` em ${formatarPrazo(kr.medidoEm)}` : ''}`
      : 'ainda sem medição'
  );
  if (kr.progressoPct !== null) partes.push(`avanço ${kr.progressoPct}%`);
  return partes.join(', ');
}

interface MensagemSessaoAssistente {
  id: string;
  pergunta: string;
  resposta: string;
  modo: AssistantChatModo;
  fontesUsadas: string[];
  citacoes?: AssistantCitacao[];
  horario: string;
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

function formatarHorarioAtual(): string {
  try {
    return new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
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

const CHIPS_PREFEITA: Array<{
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
  semaforo,
}) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const siglaPastaNorm = pastaSigla ? pastaSigla.trim().toUpperCase() : null;
  const modoEspecialista = Boolean(siglaPastaNorm);

  const { cobrancas } = useCobrancas();
  const [topicoAtivo, setTopicoAtivo] = useState<TopicoAssistenteId | null>(null);
  const [perguntaInput, setPerguntaInput] = useState('');
  const [enviandoPergunta, setEnviandoPergunta] = useState(false);
  const [historicoConversa, setHistoricoConversa] = useState<MensagemSessaoAssistente[]>([]);
  const [conversaExpandida, setConversaExpandida] = useState(true);
  const [pedidoCodigo, setPedidoCodigo] = useState<{
    pergunta: string;
    recusado: boolean;
  } | null>(null);
  const [okrs, setOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrs());
  const fimConversaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => setOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Ao trocar de Pasta ou alternar entre Prefeita e Pasta, inicia a sessão contextual limpa
  useEffect(() => {
    setHistoricoConversa([]);
    setTopicoAtivo(null);
    setPerguntaInput('');
    setPedidoCodigo(null);
    setConversaExpandida(true);
  }, [siglaPastaNorm]);

  useEffect(() => {
    if (conversaExpandida && historicoConversa.length > 0 && fimConversaRef.current) {
      fimConversaRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [historicoConversa.length, conversaExpandida]);

  const indicesCidade = useMemo(
    () => getIndicesCatalogoParaCidade(cidadeAtiva),
    [cidadeAtiva]
  );

  const contextoPastaAtual = useMemo(() => {
    if (!siglaPastaNorm) return null;
    const pastaInfo = getPastaPorSigla(siglaPastaNorm);
    const consultor = CONSULTORES_POR_PASTA[siglaPastaNorm] ?? null;
    const ouvidoria = getResumoOuvidoriaPorPasta(siglaPastaNorm);
    const okrsPasta = okrs.filter((o) => o.pastaSigla.toUpperCase() === siglaPastaNorm);
    const temPlaybook = PASTAS_COM_PLAYBOOK_DOCUMENTAL.has(siglaPastaNorm);
    return {
      sigla: siglaPastaNorm,
      nome: pastaInfo.nome,
      consultor,
      ouvidoria,
      okrsPasta,
      temPlaybook,
    };
  }, [siglaPastaNorm, okrs]);

  const prioridadesContexto = useMemo<AssistantPrioridadeContextoItem[]>(() => {
    if (!ehJoinville) return [];

    const origem = siglaPastaNorm
      ? RANKING_PRIORIDADE_INDICADORES.filter(
          (item) => item.pastaSigla.toUpperCase() === siglaPastaNorm
        ).slice(0, 5)
      : TOP_5_PRIORIDADES_CIDADE;

    return origem.map((item) => ({
      indicador: item.indicador,
      pasta: item.pastaTitularRaw,
      score_final: item.scoreFinal,
      faixa: ROTULO_FAIXA_PRIORIDADE[item.faixaPrioridade],
      pesos_aplicados: item.ouvidoriaNull ? '60/40 · ouvidoria null' : '45/30/25',
      posicao_oficial: item.posicaoOficial,
    }));
  }, [ehJoinville, siglaPastaNorm]);

  const okrsContexto = useMemo<AssistantOkrContextoItem[]>(() => {
    if (!ehJoinville) return [];
    const filtrados = siglaPastaNorm
      ? okrs.filter((o) => o.pastaSigla.toUpperCase() === siglaPastaNorm)
      : okrs;

    const vencidasPrimeiro = [...filtrados].sort(
      (a, b) => Number(prazoVencido(b)) - Number(prazoVencido(a))
    );

    return vencidasPrimeiro.slice(0, 12).map((okr) => ({
      titulo: okr.objetivo.slice(0, 260),
      prazo: okr.prazo || null,
      vencida: prazoVencido(okr),
      responsavel: okr.responsavel?.slice(0, 120) || null,
      avanco_pct: calcularProgressoOkr(okr),
      resultados: okr.krs.slice(0, 6).map(descreverResultado),
      pasta: okr.pastaSigla,
      status: okr.status,
      congress_id:
        okr.congressLink && okr.congressLink.congressProjetoId
          ? okr.congressLink.congressProjetoId
          : null,
    }));
  }, [ehJoinville, okrs, siglaPastaNorm]);

  const comparativoContexto = useMemo<AssistantComparativoContexto>(() => {
    const round1 = (v: number) => Math.round(v * 10) / 10;
    const mediaDois = (a?: number, b?: number): number | null => {
      const vals = [a, b].filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      if (vals.length === 0) return null;
      return round1(vals.reduce((acc, v) => acc + v, 0) / vals.length);
    };
    const comp = (c: CidadeReferencia, key: string): number | null => {
      const v = c.ips2026?.componentes?.[key];
      return typeof v === 'number' && Number.isFinite(v) ? round1(v) : null;
    };

    const paresPorte = CIDADES_OFICIAIS_CATALOGO.filter(
      (c) => !c.ehJoinville && c.ips2026?.posicaoPorte500k1m !== null && c.ips2026 !== null
    );
    const refLabel = ehJoinville
      ? `Média porte 500k–1M (${paresPorte.length} cidades)`
      : 'Joinville/SC';

    const mediaPorteDe = (fn: (c: CidadeReferencia) => number | null): number | null => {
      const vals = paresPorte
        .map(fn)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      if (vals.length === 0) return null;
      return round1(vals.reduce((acc, v) => acc + v, 0) / vals.length);
    };

    const valorRef = (fn: (c: CidadeReferencia) => number | null): number | null =>
      ehJoinville ? mediaPorteDe(fn) : fn(JOINVILLE_PADRAO);

    const extrairIps = (c: CidadeReferencia) =>
      c.ips2026 && Number.isFinite(c.ips2026.ipsScore) ? round1(c.ips2026.ipsScore) : null;
    const extrairSaude = (c: CidadeReferencia) =>
      mediaDois(c.ips2026?.componentes?.nutricao, c.ips2026?.componentes?.saude_bem_estar);
    const extrairEducacao = (c: CidadeReferencia) => comp(c, 'conhecimento_basico');
    const extrairSama = (c: CidadeReferencia) =>
      mediaDois(c.ips2026?.componentes?.meio_ambiente, c.ips2026?.componentes?.agua_saneamento);
    const extrairClp = (c: CidadeReferencia) =>
      c.ehJoinville ? round1(CLP_2026_JOINVILLE.geral.nota) : null;
    const extrairCsc = (c: CidadeReferencia) => {
      const nota = c.csc2026?.nota2026;
      return typeof nota === 'number' && Number.isFinite(nota) ? round1(nota) : null;
    };

    return {
      cidade_referencia: `${cidadeAtiva.nome}/${cidadeAtiva.uf}`,
      escopo_comparacao: refLabel,
      eixos: [
        {
          eixo: 'Qualidade de Vida (IPS 2026)',
          valor_cidade: extrairIps(cidadeAtiva),
          valor_referencia: valorRef(extrairIps),
          referencia_label: refLabel,
        },
        {
          eixo: 'Saúde (SES)',
          valor_cidade: extrairSaude(cidadeAtiva),
          valor_referencia: valorRef(extrairSaude),
          referencia_label: refLabel,
        },
        {
          eixo: 'Educação (SED)',
          valor_cidade: extrairEducacao(cidadeAtiva),
          valor_referencia: valorRef(extrairEducacao),
          referencia_label: refLabel,
        },
        {
          eixo: 'Meio Ambiente & Saneamento (SAMA)',
          valor_cidade: extrairSama(cidadeAtiva),
          valor_referencia: valorRef(extrairSama),
          referencia_label: refLabel,
        },
        {
          eixo: 'Competitividade (CLP 2026)',
          valor_cidade: extrairClp(cidadeAtiva),
          valor_referencia: valorRef(extrairClp),
          referencia_label: refLabel,
        },
        {
          eixo: 'Cidade Inteligente (CSC 2026)',
          valor_cidade: extrairCsc(cidadeAtiva),
          valor_referencia: valorRef(extrairCsc),
          referencia_label: refLabel,
        },
      ],
    };
  }, [cidadeAtiva, ehJoinville]);

  const chipsEspecialistaPasta = useMemo(() => {
    if (!siglaPastaNorm) return [];
    return [
      {
        id: 'diagnostico_pasta',
        label: `Diagnóstico da Pasta ${siglaPastaNorm}`,
        pergunta: `Qual o diagnóstico oficial da Pasta ${siglaPastaNorm} (rankings, Ouvidoria 2025 e painéis)?`,
        icone: Sparkles,
      },
      {
        id: 'playbook_pasta',
        label: 'Prioridades e Playbook IPA',
        pergunta: `Quais são as prioridades IPA, benchmarking e ações recomendadas do playbook da Pasta ${siglaPastaNorm}?`,
        icone: BookOpen,
      },
      {
        id: 'ouvidoria_okrs_pasta',
        label: 'Ouvidoria 2025 e Metas',
        pergunta: `Como a Ouvidoria 2025 impacta a Pasta ${siglaPastaNorm} e quais metas ou OKRs devemos priorizar?`,
        icone: MessageSquareText,
      },
    ];
  }, [siglaPastaNorm]);

  const dadosReais = useMemo(() => {
    const ips = indicesCidade.find((i) => i.id === 'ips-2026');
    const csc = indicesCidade.find((i) => i.id === 'csc-2026');
    const iegm = indicesCidade.find((i) => i.id === 'iegm-2024');
    const idgm = indicesCidade.find((i) => i.id === 'idgm-2024');
    const clp = indicesCidade.find((i) => i.id === 'clp-2026');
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
      // Antes da primeira leitura do servidor, o total é desconhecido, e não zero.
      textoOkrsAtivos: lerEstadoMetas().conhecidas
        ? `${okrs.length} OKRs ativos`
        : 'OKRs ainda não carregados',
      textoCongress: lerEstadoMetas().conhecidas
        ? `${okrs.length} metas salvas · ${okrsVinculadosCongress} vinculadas ao Congress (${okrs.length - okrsVinculadosCongress} sem vínculo)`
        : 'metas ainda não carregadas',
      totalPilaresCriticosClp: PILARES_CLP_2026_ABAIXO_100.length,
    };
  }, [indicesCidade, okrs]);

  const respostaAtiva: RespostaEstruturada | null = useMemo(() => {
    if (!topicoAtivo || modoEspecialista) return null;

    const atalhosBase = [
      ...(onSelectIndice
        ? [
            {
              label: 'Abrir CLP 2026',
              acao: () => onSelectIndice('clp-2026'),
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
              valor: `${CSC_2026_JOINVILLE.posicaoTop100}º lugar · nota ${formatarNumeroPtBr(CSC_2026_JOINVILLE.nota2026, 2)} (Δ +${CSC_2026_JOINVILLE.deltaPosicao} vs ${CSC_2026_JOINVILLE.posicao2024}º em 2024)`,
              destaque: 'positivo',
            },
            {
              label: 'CLP 2026 (7ª Edição)',
              valor: `${CLP_2026_JOINVILLE.geral.colocacao}º geral · Nota ${formatarNumeroPtBr(CLP_2026_JOINVILLE.geral.nota, 2)} (Δ ${formatarDeltaClp(CLP_2026_JOINVILLE.geral.delta)}) · ${dadosReais.totalPilaresCriticosClp} pilares > 100ª`,
              destaque: 'critico',
            },
            {
              label: 'IEGM 2024 (TCE-SC)',
              valor: `${dadosReais.iegm?.scoreTextoOficial ?? '—'} · ${IEGM_JOINVILLE_2024.IEGM.sc.posicao}º de ${IEGM_JOINVILLE_2024.IEGM.sc.total} em Santa Catarina`,
              destaque: 'neutro',
            },
            {
              label: 'Metas e Projetos ativos (Joinville)',
              valor: dadosReais.textoCongress,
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
              label: 'Referência Joinville (CLP 2026 & Metas)',
              valor: `Joinville #${CLP_2026_JOINVILLE.geral.colocacao} no CLP (${dadosReais.totalPilaresCriticosClp} alertas > 100ª) · ${dadosReais.textoOkrsAtivos} no modelo-referência`,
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
        notaTransparencia: `IGMA e REM-F seguem aguardando base oficial (valor técnico: null).${avisoMultiCidade}`,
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
              ? `${samaCob.semDado} / ${samaCob.totalIndicadores} indicadores sem painel de acompanhamento · i-Amb (IEGM): ${textoDimensaoJoinville('i-Amb')}`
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
      const topPilaresCriticos = [...PILARES_CLP_2026_ABAIXO_100].sort(
        (a, b) => b.colocacao - a.colocacao
      );
      const q1Sama = dadosReais.sama?.matrizIpa.filter((m) => m.quadrante === 'Q1') ?? [];

      return {
        titulo: 'Por onde começar — Prioridades de maior impacto',
        subtitulo:
          'Pilares do CLP 2026 abaixo da 100ª posição e indicadores prioritários (Alta Importância · Baixo Desempenho).',
        linhas: [
          ...topPilaresCriticos.slice(0, 4).map((pilar) => ({
            label: `CLP 2026 · ${pilar.nome} (${pilar.pastaPrincipal})`,
            valor: `${pilar.colocacao}º lugar · Nota ${formatarNumeroPtBr(pilar.nota, 2)} (peso ${formatarNumeroPtBr(pilar.pesoPct, 2)}% · Δ ${pilar.delta > 0 ? `+${pilar.delta}` : pilar.delta})`,
            destaque: 'critico' as const,
          })),
          ...(topPilaresCriticos.length > 4
            ? [
                {
                  label: 'Demais pilares > 100ª no CLP 2026',
                  valor: topPilaresCriticos
                    .slice(4)
                    .map((p) => `${p.nome} (${p.colocacao}º · ${p.pastaPrincipal})`)
                    .join(' · '),
                  destaque: 'aviso' as const,
                },
              ]
            : []),
          {
            label: 'Foco imediato na Pasta SAMA',
            valor:
              q1Sama.length > 0
                ? q1Sama.map((q) => q.indicador).join(' · ')
                : 'Sem itens prioritários calibrados',
            destaque: 'neutro',
          },
        ],
        notaTransparencia: `Critério objetivo: ${topPilaresCriticos.length} pilares do CLP 2026 com colocação > 100ª e priorização da Pasta SAMA (percepção cidadã pendente de calibração com Ouvidoria 156).${avisoMultiCidade}`,
        atalhos: atalhosBase,
      };
    }

    // escopo_iegm
    return {
      titulo: 'Como funciona a nota do IEGM 2024 (TCE-SC)',
      subtitulo: 'Nota de Joinville nos dados abertos do IEGM, publicados pelos tribunais de contas.',
      linhas: [
        {
          label: 'Nota geral de Joinville',
          valor: `${textoDimensaoJoinville('IEGM')} (em 2023: ${textoNotaIegm(IEGM_JOINVILLE_2023.IEGM)})`,
          destaque: 'neutro',
        },
        {
          label: 'Entre cidades de 500 mil a 1 milhão de habitantes',
          valor: `${IEGM_JOINVILLE_2024.IEGM.porte.posicao}º entre as ${IEGM_JOINVILLE_2024.IEGM.porte.total} que têm dado de 2024 (de ${IEGM_CIDADES_DO_PORTE})`,
          destaque: 'neutro',
        },
        {
          label: 'Pontos de atenção',
          valor: `Saúde: ${textoDimensaoJoinville('i-Saúde')} · Tecnologia: ${textoDimensaoJoinville('i-GovTI')}`,
          destaque: 'aviso',
        },
      ],
      notaTransparencia: `O arquivo oficial de 2025 para Santa Catarina ainda está vazio; 2024 é o dado mais recente.${avisoMultiCidade}`,
      atalhos: atalhosBase,
    };
  }, [
    topicoAtivo,
    modoEspecialista,
    ehJoinville,
    cidadeAtiva,
    dadosReais,
    indicesCidade.length,
    onSelectIndice,
    onSelectPasta,
    onNavigateOuvidoria,
  ]);

  const gerarFallbackLocal = (pergunta: string): Omit<MensagemSessaoAssistente, 'id' | 'horario'> => {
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

    const siglaAlvo =
      siglaPastaNorm ||
      Object.keys(CONSULTORES_POR_PASTA).find((sigla) =>
        new RegExp(`\\b${sigla.toLowerCase()}\\b`).test(norm)
      ) ||
      null;

    if (siglaAlvo) {
      const consultor = CONSULTORES_POR_PASTA[siglaAlvo] ?? null;
      const ouvPasta = getResumoOuvidoriaPorPasta(siglaAlvo);
      const okrsPasta = okrs.filter((o) => o.pastaSigla.toUpperCase() === siglaAlvo);
      const docConhecimento = PASTAS_COM_PLAYBOOK_DOCUMENTAL.has(siglaAlvo)
        ? `docs/knowledge/${siglaAlvo.toLowerCase()}.md`
        : null;

      if (consultor) {
        const fontes = [
          `Consultor IPA ${consultor.pastaSigla}`,
          'Ouvidoria 2025 (Joinville)',
          ...(docConhecimento ? [docConhecimento] : []),
        ];

        if (norm.includes('playbook') || norm.includes('benchmark') || norm.includes('ipa') || norm.includes('priorid') || norm.includes('score')) {
          const topPasta = RANKING_PRIORIDADE_INDICADORES.filter(
            (item) => item.pastaSigla.toUpperCase() === consultor.pastaSigla
          ).slice(0, 3);
          const linhasScore = topPasta.map(
            (item, idx) =>
              `${idx + 1}. ${item.indicador} — Score ${formatarScorePrioridade(item.scoreFinal)} (${ROTULO_FAIXA_PRIORIDADE[item.faixaPrioridade]} · ${item.ouvidoriaNull ? '60/40 · ouvidoria null' : '45/30/25'})`
          );
          const eixos = consultor.playbook
            .slice(0, 2)
            .map((e) => `• ${e.titulo} (${e.prazoSugerido ?? 'contínuo'}): ${e.acoes[0]}`);
          const refs = consultor.benchmarking
            .map((b) => `${b.cidade}/${b.uf}`)
            .join(', ');
          return {
            pergunta,
            modo: 'FALLBACK_DETERMINISTICO',
            resposta: [
              `Especialista da Pasta ${consultor.pastaSigla} · Prioridades IPA (45% Performance / 30% IPA / 25% Ouvidoria; ou 60/40 quando Ouvidoria = null):`,
              ...linhasScore,
              ...eixos,
              `• Benchmarking de referência: ${refs} (resultados numéricos pendentes de pesquisa mantidos como null).`,
            ].join('\n'),
            fontesUsadas: [...fontes, 'Score de Prioridade IPA (45/30/25)'],
          };
        }

        if (norm.includes('ouvidoria') || norm.includes('meta') || norm.includes('okr')) {
          const linhaOuv =
            ouvPasta.volumePrimeiroDespacho !== null
              ? `• Ouvidoria 2025: ${ouvPasta.volumePrimeiroDespacho.toLocaleString('pt-BR')} processos (${formatarNumeroPtBr(ouvPasta.percentualTotal, 2)}% · ${ouvPasta.posicaoRankingPastas}º lugar entre as Pastas; recortePorBairro: null).`
              : '• Ouvidoria 2025: sem registro nominal separado no consolidado anual (null).';
          const okrsSugeridos = consultor.okrsSugeridos
            .slice(0, 2)
            .map((o, idx) => `• OKR sugerido ${idx + 1} (${o.quadranteOrigem}): ${o.objetivo}`);
          return {
            pergunta,
            modo: 'FALLBACK_DETERMINISTICO',
            resposta: [
              `Especialista da Pasta ${consultor.pastaSigla} · Ouvidoria 2025 e Metas:`,
              linhaOuv,
              `• Carteira local da Pasta: ${okrsPasta.length} OKR(s) salvo(s) na aba Metas e Projetos.`,
              ...okrsSugeridos,
            ].join('\n'),
            fontesUsadas: fontes,
          };
        }

        const linhasDiag = consultor.diagnostico
          .slice(0, 3)
          .map((d) => `• ${d.label}: ${d.valor !== null ? d.valor : 'sem dado municipal (null)'}`);
        const linhaOuv =
          ouvPasta.volumePrimeiroDespacho !== null
            ? `• Ouvidoria 2025: ${ouvPasta.volumePrimeiroDespacho.toLocaleString('pt-BR')} processos (${formatarNumeroPtBr(ouvPasta.percentualTotal, 2)}% · recortePorBairro: null).`
            : '• Ouvidoria 2025: sem registro nominal separado no consolidado (null).';
        return {
          pergunta,
          modo: 'FALLBACK_DETERMINISTICO',
          resposta: [
            `Especialista da Pasta ${consultor.pastaSigla} · Diagnóstico oficial:`,
            ...linhasDiag,
            linhaOuv,
          ].join('\n'),
          fontesUsadas: fontes,
        };
      }

      const linhaOuv =
        ouvPasta.volumePrimeiroDespacho !== null
          ? `Na Ouvidoria 2025, a Pasta ${siglaAlvo} registrou ${ouvPasta.volumePrimeiroDespacho.toLocaleString('pt-BR')} processos (${formatarNumeroPtBr(ouvPasta.percentualTotal, 2)}% · recortePorBairro: null).`
          : `A Pasta ${siglaAlvo} não possui registro nominal separado na Ouvidoria 2025 (null).`;
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Especialista da Pasta ${siglaAlvo}: esta Pasta ainda não possui calibração dedicada no Consultor IPA nem playbook documental em docs/knowledge (status: null). ${linhaOuv} OKRs ativos da Pasta: ${lerEstadoMetas().conhecidas ? okrsPasta.length : 'ainda não carregados'}.`,
        fontesUsadas: ['Ouvidoria 2025 (Joinville)', 'Catálogo de Pastas CitInsight'],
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
        resposta: `Orquestrador da Prefeita · Ouvidoria 2025 de Joinville: ${OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} processos (${formatarNumeroPtBr(OUVIDORIA_2025_RESUMO.respondidosPct, 2)}% respondidos), sendo 31.113 reclamações e 12.495 denúncias.\nAs Pastas SEINFRA, SAMA e SES concentram 65,9% (${OUVIDORIA_2025_RESUMO.top3PastasConcentracao.totalProcessos.toLocaleString('pt-BR')} processos) no 1º despacho. O relatório anual não traz recorte por bairro (recortePorBairro: null).`,
        fontesUsadas: ['Ouvidoria 2025 (Joinville)'],
      };
    }

    if (norm.includes('iegm') || norm.includes('tce')) {
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Orquestrador da Prefeita · No IEGM 2024, Joinville teve nota ${textoDimensaoJoinville('IEGM')}. Em 2023 era ${textoNotaIegm(IEGM_JOINVILLE_2023.IEGM)}. Saúde: ${textoDimensaoJoinville('i-Saúde')}. Tecnologia: ${textoDimensaoJoinville('i-GovTI')}.`,
        fontesUsadas: ['IEGM 2024 (TCE-SC)'],
      };
    }

    if (
      norm.includes('focar') ||
      norm.includes('priorid') ||
      norm.includes('score') ||
      norm.includes('clp') ||
      norm.includes('pilar') ||
      norm.includes('comecar')
    ) {
      const top5Linhas = TOP_5_PRIORIDADES_CIDADE.map(
        (item, idx) =>
          `${idx + 1}. [${item.pastaTitularRaw}] ${item.indicador} — Score ${formatarScorePrioridade(item.scoreFinal)} (${ROTULO_FAIXA_PRIORIDADE[item.faixaPrioridade]} · ${item.ouvidoriaNull ? '60/40 · ouvidoria null' : '45/30/25'} · ${item.posicaoOficial})`
      ).join('\n');
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Orquestrador da Prefeita · Top 5 Prioridades da Cidade (Score IPA 0–100: 45% Performance / 30% IPA / 25% Ouvidoria, ou redistribuição 60/40 quando Ouvidoria é null):\n${top5Linhas}`,
        fontesUsadas: ['Score de Prioridade IPA (45/30/25)', 'CLP 2026 (7ª Edição)', 'Ouvidoria 2025 (Joinville)'],
      };
    }

    return {
      pergunta,
      modo: 'FALLBACK_DETERMINISTICO',
      resposta: [
        `Orquestrador da Prefeita · Joinville/SC (IBGE 4209102): IPS 2026 em #35 BR (${dadosReais.ips?.scoreTextoOficial ?? '69,93 pts'}), CSC 2026 em #${CSC_2026_JOINVILLE.posicaoTop100} (Δ +${CSC_2026_JOINVILLE.deltaPosicao}) e CLP 2026 em #${CLP_2026_JOINVILLE.geral.colocacao} (${dadosReais.totalPilaresCriticosClp} pilares > 100ª).`,
        `Na Ouvidoria 2025 foram ${OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} processos (SEINFRA, SAMA e SES concentram 65,9%; recortePorBairro: null) · metas: ${dadosReais.textoOkrsAtivos}. IGMA e REM-F seguem indisponíveis (null).`,
      ].join('\n'),
      fontesUsadas: ['IPS Brasil 2026', 'CSC 2026', 'CLP 2026', 'Ouvidoria 2025 (Joinville)'],
    };
  };

  const executarPergunta = async (textoBruto: string, comCodigoNovo = false) => {
    const textoLimpo = textoBruto.trim();
    if (textoLimpo.length < 2 || enviandoPergunta) return;

    setTopicoAtivo(null);
    setConversaExpandida(true);
    setEnviandoPergunta(true);

    const idMensagem = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const horario = formatarHorarioAtual();

    try {
      const resp = await enviarPerguntaAssistente({
        cidade_ibge: cidadeAtiva.codigoIbge || '4209102',
        pasta_sigla: siglaPastaNorm,
        pergunta: textoLimpo,
        prioridades_contexto:
          prioridadesContexto.length > 0 ? prioridadesContexto : undefined,
        okrs_contexto: okrsContexto.length > 0 ? okrsContexto : undefined,
        comparativo_contexto: comparativoContexto,
        semaforo_contexto: ehJoinville
          ? semaforo
              ?.filter((pasta) => pasta.semaforo_status !== 'SEM_DADOS')
              .map((pasta) => ({
                pasta: pasta.sigla,
                cor: ROTULO_SEMAFORO_CURTO[pasta.semaforo_status],
                motivos: pasta.semaforo_motivos,
              }))
          : undefined,
        cobrancas_contexto: ehJoinville
          ? cobrancas
              .filter(
                (c) =>
                  c.situacao !== 'ENCERRADA' && (!siglaPastaNorm || c.pastaSigla === siglaPastaNorm)
              )
              .slice(0, 12)
              .map(descreverCobranca)
          : undefined,
        // O resumo sem IA não responde à pergunta, então não conta como conversa.
        historico: historicoConversa
          .filter((troca) => troca.modo === 'LLM')
          .slice(-4)
          .map(({ pergunta, resposta }) => ({ pergunta, resposta })),
      });
      setHistoricoConversa((prev) => [
        ...prev,
        {
          id: idMensagem,
          pergunta: textoLimpo,
          resposta: resp.resposta,
          modo: resp.modo,
          fontesUsadas: resp.fontes_usadas,
          citacoes: resp.citacoes,
          horario,
        },
      ]);
      setPerguntaInput('');
      setPedidoCodigo(null);
    } catch (erro) {
      if (erro instanceof ErroAssistente && erro.status === 401) {
        guardarCodigoAssistente(null);
        setPedidoCodigo({ pergunta: textoLimpo, recusado: comCodigoNovo });
        return;
      }
      setPedidoCodigo(null);
      const fallback = gerarFallbackLocal(textoLimpo);
      const motivo =
        erro instanceof ErroAssistente && erro.status === 503 && erro.message
          ? erro.message
          : 'O servidor não respondeu, por isso não consigo responder a esta pergunta em específico.';
      const avisoSemServidor = `${motivo} Veja abaixo o resumo geral ${
        siglaPastaNorm ? `da Pasta ${siglaPastaNorm}` : 'da cidade'
      }, com dados oficiais.`;
      setHistoricoConversa((prev) => [
        ...prev,
        {
          id: idMensagem,
          ...fallback,
          resposta: `${avisoSemServidor}\n${fallback.resposta}`,
          horario,
        },
      ]);
      setPerguntaInput('');
    } finally {
      setEnviandoPergunta(false);
    }
  };

  const handleEnviarPergunta = async (event: React.FormEvent) => {
    event.preventDefault();
    await executarPergunta(perguntaInput);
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

  const ultimaMensagem =
    historicoConversa.length > 0 ? historicoConversa[historicoConversa.length - 1] : null;
  const modoHeaderLlm = ultimaMensagem?.modo === 'LLM';

  return (
    <section
      aria-label={
        modoEspecialista
          ? `Assistente Especialista da Pasta ${siglaPastaNorm}`
          : 'Assistente Executivo CitInsight'
      }
      className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden"
    >
      {/* Hero horizontal compacto */}
      <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
          <LowPolyAvatar
            ativo={
              topicoAtivo !== null || historicoConversa.length > 0 || enviandoPergunta
            }
          />

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-tight">
                {modoEspecialista
                  ? `Especialista da Pasta ${siglaPastaNorm}`
                  : 'Assistente Executivo CitInsight'}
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
              {modoEspecialista ? (
                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-700 whitespace-nowrap">
                  {contextoPastaAtual?.temPlaybook
                    ? 'Playbook documental ativo'
                    : 'Base oficial da Pasta'}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-700 whitespace-nowrap">
                  Orquestrador da Prefeita
                </span>
              )}
              {!ehJoinville && (
                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-amber-200 bg-amber-50 text-amber-900 whitespace-nowrap">
                  Governança em modelo-referência (Joinville)
                </span>
              )}
            </div>

            {modoEspecialista && contextoPastaAtual ? (
              <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
                {contextoPastaAtual.ouvidoria.volumePrimeiroDespacho !== null ? (
                  <>
                    <strong className="font-semibold text-slate-900">
                      {contextoPastaAtual.ouvidoria.volumePrimeiroDespacho.toLocaleString('pt-BR')}{' '}
                      manifestações
                    </strong>{' '}
                    na Ouvidoria 2025 (
                    {formatarNumeroPtBr(contextoPastaAtual.ouvidoria.percentualTotal, 2)}%),{' '}
                  </>
                ) : (
                  <>Ouvidoria 2025 sem registro nominal separado (null), </>
                )}
                {contextoPastaAtual.consultor ? (
                  <>
                    <strong className="font-semibold text-teal-800">
                      Consultor IPA calibrado
                    </strong>{' '}
                    ({contextoPastaAtual.consultor.coberturaFepese.semDado}/
                    {contextoPastaAtual.consultor.coberturaFepese.totalIndicadores} sem painel) e{' '}
                  </>
                ) : (
                  <>Consultor IPA ainda pendente e </>
                )}
                <strong className="font-semibold text-slate-900">
                  {contextoPastaAtual.okrsPasta.length} OKR(s) ativos
                </strong>{' '}
                nesta Pasta.
              </p>
            ) : ehJoinville ? (
              <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
                Joinville/SC ocupa{' '}
                <strong className="font-semibold text-slate-900">#35 no IPS 2026</strong> (
                {dadosReais.ips?.scoreTextoOficial ?? '69,27 pts'}),{' '}
                <strong className="font-semibold text-slate-900">
                  #{CSC_2026_JOINVILLE.posicaoTop100} no CSC 2026
                </strong>{' '}
                (Δ +{CSC_2026_JOINVILLE.deltaPosicao}) e{' '}
                <strong className="font-semibold text-slate-900">
                  #{CLP_2026_JOINVILLE.geral.colocacao} no CLP 2026
                </strong>{' '}
                (Δ {formatarDeltaClp(CLP_2026_JOINVILLE.geral.delta)}), com{' '}
                <strong className="font-semibold text-rose-700">
                  {dadosReais.totalPilaresCriticosClp} pilares &gt; 100ª
                </strong>{' '}
                e{' '}
                <strong className="font-semibold text-teal-800">
                  {dadosReais.textoOkrsAtivos}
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
                diagnóstico de 25 Pastas, cobertura FEPESE e {dadosReais.textoOkrsAtivos}
                permanecem no modelo-referência de Joinville/SC (IBGE 4209102).
              </p>
            )}

            {/* Chips contextuais (Prefeita vs Especialista da Pasta) */}
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {modoEspecialista
                ? chipsEspecialistaPasta.map((chip) => {
                    const Icone = chip.icone;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        disabled={enviandoPergunta}
                        onClick={() => void executarPergunta(chip.pergunta)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900 disabled:opacity-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
                      >
                        <Icone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {chip.label}
                      </button>
                    );
                  })
                : CHIPS_PREFEITA.map((chip) => {
                    const Icone = chip.icone;
                    const selecionado = topicoAtivo === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-expanded={selecionado}
                        onClick={() => {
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

            {/* Campo de pergunta livre com histórico na sessão */}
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
                aria-label={
                  modoEspecialista
                    ? `Pergunte ao Especialista da Pasta ${siglaPastaNorm}`
                    : 'Pergunte sobre a cidade ou cruze dados entre Pastas'
                }
                placeholder={
                  modoEspecialista
                    ? `Pergunte ao Especialista da Pasta ${siglaPastaNorm}...`
                    : 'Pergunte sobre a cidade ou cruze dados entre Pastas...'
                }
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

      {pedidoCodigo && (
        <CodigoConsultor
          recusado={pedidoCodigo.recusado}
          enviando={enviandoPergunta}
          onInformar={(codigo) => {
            guardarCodigoAssistente(codigo);
            void executarPergunta(pedidoCodigo.pergunta, true);
          }}
        />
      )}

      {/* Histórico de conversa da sessão */}
      {historicoConversa.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50/70">
          <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Conversa na sessão ({historicoConversa.length})
              </span>
              {modoEspecialista && (
                <span className="font-mono text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded px-1.5 py-0.5">
                  Pasta {siglaPastaNorm}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHistoricoConversa([])}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-rose-700 bg-white border border-slate-200 hover:border-rose-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Limpar
              </button>
              <button
                type="button"
                onClick={() => setConversaExpandida((v) => !v)}
                aria-expanded={conversaExpandida}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                {conversaExpandida ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Recolher
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    Expandir
                  </>
                )}
              </button>
            </div>
          </div>

          {conversaExpandida && (
            <div className="px-4 sm:px-5 py-4 space-y-4 max-h-96 overflow-y-auto">
              {historicoConversa.map((item) => (
                <div key={item.id} className="space-y-2">
                  {/* Pergunta do gestor */}
                  <div className="flex justify-end">
                    <div className="max-w-2xl rounded-xl rounded-tr-xs bg-teal-700 text-white px-3.5 py-2 text-xs leading-relaxed shadow-2xs">
                      <p>{item.pergunta}</p>
                      {item.horario && (
                        <p className="mt-1 text-[10px] text-teal-100/80 text-right tabular-nums">
                          {item.horario}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Resposta do Assistente */}
                  <div className="max-w-3xl bg-white border border-slate-200/90 rounded-xl rounded-tl-xs px-4 py-3 space-y-2 shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap ${
                          item.modo === 'LLM'
                            ? 'border-cyan-200 bg-cyan-50 text-cyan-900'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        {item.modo === 'LLM' ? 'Consultor IA' : 'Resumo geral, sem IA'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {modoEspecialista
                          ? `Especialista · Pasta ${siglaPastaNorm}`
                          : 'Orquestrador da Prefeita'}
                      </span>
                    </div>

                    <TextoResposta texto={item.resposta} />

                    {item.fontesUsadas.length > 0 && (
                      <p className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
                        <strong className="font-medium text-slate-600">Fontes consultadas:</strong>{' '}
                        {item.fontesUsadas.join(' · ')}
                      </p>
                    )}

                    {item.citacoes && item.citacoes.length > 0 && (
                      <div className="text-[11px] text-slate-500">
                        <strong className="font-medium text-slate-600">Citadas na resposta:</strong>
                        <ol className="mt-1 space-y-1">
                          {item.citacoes.map((citacao) => (
                            <li key={citacao.numero}>
                              [{citacao.numero}]{' '}
                              <a
                                href={citacao.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-teal-800 underline underline-offset-2 hover:text-teal-950"
                              >
                                {citacao.fonte}
                              </a>
                              , {citacao.paginas}
                              {citacao.situacao === 'aguardando_revisao' && ' · aguarda revisão humana'}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div ref={fimConversaRef} />
            </div>
          )}
        </div>
      )}

      {/* Painel de conversa guiada dos chips da Visão da Prefeita */}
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
