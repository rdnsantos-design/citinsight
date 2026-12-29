import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  IEGM_JOINVILLE_2023,
  textoDimensaoJoinville,
  textoNotaIegm,
} from '../../data/iegmMunicipal';
import { CodigoConsultor } from './CodigoConsultor';
import { okrParaIa } from './okrParaIa';
import { TextoResposta } from './TextoResposta';
import {
  ChevronDown,
  ChevronUp,
  Trash2,
} from 'lucide-react';
import { useCidadeAtiva } from '../../context/CidadeContext';
import {
  formatarNumeroPtBr,
  getIndicesCatalogoParaCidade,
} from '../../data/indicesCatalogoHome';
import {
  CLP_2026_JOINVILLE,
  PILARES_CLP_2026_ABAIXO_100,
} from '../../data/clp2026Data';
import { CSC_2026_JOINVILLE } from '../../data/csc2026Data';
import {
  COMPARATIVO_CLP_2026,
  COMPARATIVO_CSC_2026,
  notaGeralNoIndice,
  type ComparativoIndice,
} from '../../data/comparativoIndicadores';
import { CONSULTORES_POR_PASTA } from '../../data/consultores';
import {
  OKRS_UPDATED_EVENT,
  carregarOkrs,
  lerEstadoMetas,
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
import { prazoVencido } from '../metas/CamposMeta';
import { BOTAO } from '../prefeita/estilos';

const AVATAR_IA_IMAGE_URL =
  '/assets/aistudio/rdnsantos_front_angle_light_expression_--ar_34_--edit_httpss._7ebd43fa-2a25-4c04-949f-78f3f8eace76_0_74845148.png';

const { fichas: FICHAS_POR_PASTA, documentos: PASTAS_COM_DOCUMENTO } = __BASE_DAS_PASTAS__;

export interface LowPolyAssistantProps {
  pastaSigla?: string | null;
  /** Mesma leitura mostrada na tela, para a IA explicar a cor pelo motivo certo. */
  semaforo?: ApiPrefeitaSemaforoPasta[];
  /** Pergunta já escrita no campo, para a pessoa rever e enviar. Um objeto novo repõe o texto. */
  rascunho?: { texto: string } | null;
  /** O próximo passo que a página da Pasta mostra, para a IA dizer o mesmo. */
  proximoPasso?: { titulo: string; texto: string } | null;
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

export const LowPolyAssistant: React.FC<LowPolyAssistantProps> = ({
  pastaSigla = null,
  semaforo,
  rascunho = null,
  proximoPasso = null,
}) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const siglaPastaNorm = pastaSigla ? pastaSigla.trim().toUpperCase() : null;
  const modoEspecialista = Boolean(siglaPastaNorm);

  const { cobrancas } = useCobrancas();
  const campoRef = useRef<HTMLInputElement>(null);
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
    setPerguntaInput('');
    setPedidoCodigo(null);
    setConversaExpandida(true);
  }, [siglaPastaNorm]);

  useEffect(() => {
    if (conversaExpandida && historicoConversa.length > 0 && fimConversaRef.current) {
      fimConversaRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [historicoConversa.length, conversaExpandida]);

  useEffect(() => {
    if (!rascunho) return;
    setPerguntaInput(rascunho.texto);
    campoRef.current?.scrollIntoView({ block: 'center' });
    campoRef.current?.focus({ preventScroll: true });
  }, [rascunho]);

  const indicesCidade = useMemo(
    () => getIndicesCatalogoParaCidade(cidadeAtiva),
    [cidadeAtiva]
  );

  const prioridadesContexto = useMemo<AssistantPrioridadeContextoItem[]>(() => {
    // Na página da Pasta, quem diz por onde começar é o próximo passo, e não esta nota.
    if (!ehJoinville || siglaPastaNorm) return [];

    return TOP_5_PRIORIDADES_CIDADE.map((item) => ({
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

    return vencidasPrimeiro.slice(0, 12).map(okrParaIa);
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
    // As notas gerais ficam no comparativo dos índices; o catálogo de cidades só traz a do 1º lugar do CSC.
    const extrairNotaGeral = (dados: ComparativoIndice) => (c: CidadeReferencia) => {
      const nota = notaGeralNoIndice(dados, c.nome, c.uf);
      return nota === null ? null : round1(nota);
    };
    const extrairClp = extrairNotaGeral(COMPARATIVO_CLP_2026);
    const extrairCsc = extrairNotaGeral(COMPARATIVO_CSC_2026);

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
        ? `${okrs.length} metas ativas`
        : 'metas ainda não carregadas',
      textoCongress: lerEstadoMetas().conhecidas
        ? `${okrs.length} metas salvas · ${okrsVinculadosCongress} vinculadas ao Congress (${okrs.length - okrsVinculadosCongress} sem vínculo)`
        : 'metas ainda não carregadas',
      totalPilaresCriticosClp: PILARES_CLP_2026_ABAIXO_100.length,
    };
  }, [indicesCidade, okrs]);

  const gerarFallbackLocal = (pergunta: string): Omit<MensagemSessaoAssistente, 'id' | 'horario'> => {
    const norm = pergunta
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (!ehJoinville) {
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Para ${cidadeAtiva.nome}/${cidadeAtiva.uf}, o CitInsight exibe ${dadosReais.comDadoCidade.length} de ${indicesCidade.length} rankings com dados oficiais carregados. O diagnóstico detalhado de 24 Pastas, cobertura FEPESE e Ouvidoria 2025 pertence ao modelo-referência de Joinville/SC (IBGE 4209102); demais dados municipais permanecem como null.`,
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
      const docConhecimento = PASTAS_COM_DOCUMENTO.includes(siglaAlvo)
        ? `docs/knowledge/${siglaAlvo.toLowerCase()}.md`
        : null;

      if (consultor) {
        const fontes = [
          `Consultor IPA ${consultor.pastaSigla}`,
          'Ouvidoria 2025 (Joinville)',
          ...(docConhecimento ? [docConhecimento] : []),
        ];

        if (!siglaPastaNorm && /playbook|benchmark|ipa|priorid|score/.test(norm)) {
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
      const totalFichas = FICHAS_POR_PASTA[siglaAlvo];
      const base = totalFichas
        ? `a biblioteca desta Pasta tem ${totalFichas} fichas com fonte, mas elas só respondem a perguntas com o servidor e a inteligência artificial disponíveis.`
        : 'esta Pasta ainda não possui calibração dedicada no Consultor IPA nem playbook documental em docs/knowledge (status: null).';
      return {
        pergunta,
        modo: 'FALLBACK_DETERMINISTICO',
        resposta: `Especialista da Pasta ${siglaAlvo}: ${base} ${linhaOuv} OKRs ativos da Pasta: ${lerEstadoMetas().conhecidas ? okrsPasta.length : 'ainda não carregados'}.`,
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
        `Na Ouvidoria 2025 foram ${OUVIDORIA_2025_RESUMO.totalProcessos.toLocaleString('pt-BR')} processos (SEINFRA, SAMA e SES concentram 65,9%; recortePorBairro: null) · metas: ${dadosReais.textoOkrsAtivos}. O REM-F segue indisponível (null).`,
      ].join('\n'),
      fontesUsadas: ['IPS Brasil 2026', 'CSC 2026', 'CLP 2026', 'Ouvidoria 2025 (Joinville)'],
    };
  };

  const executarPergunta = async (textoBruto: string, comCodigoNovo = false) => {
    const textoLimpo = textoBruto.trim();
    if (textoLimpo.length < 2 || enviandoPergunta) return;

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
        proximo_passo:
          ehJoinville && proximoPasso
            ? { titulo: proximoPasso.titulo, texto: proximoPasso.texto }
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
          resposta: [
            avisoSemServidor,
            ehJoinville && proximoPasso && `Próximo passo da Pasta: ${proximoPasso.titulo}.`,
            fallback.resposta,
          ]
            .filter(Boolean)
            .join('\n'),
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

  const titulo = siglaPastaNorm ? `Pergunte à IA da ${siglaPastaNorm}` : 'Pergunte à IA';

  return (
    <section
      aria-label={titulo}
      className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden"
    >
      <form
        onSubmit={(e) => void handleEnviarPergunta(e)}
        className="p-4 sm:px-5 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-3"
      >
        <img
          src={AVATAR_IA_IMAGE_URL}
          alt=""
          className="w-12 h-12 shrink-0 rounded-full object-cover object-top bg-slate-100"
        />
        <label className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-slate-900">{titulo}</span>
          <input
            type="text"
            value={perguntaInput}
            onChange={(e) => setPerguntaInput(e.target.value)}
            maxLength={500}
            disabled={enviandoPergunta}
            ref={campoRef}
            placeholder={
              siglaPastaNorm
                ? 'Por exemplo: por onde começar?'
                : 'Por exemplo: o que precisa de atenção esta semana?'
            }
            className="w-full py-1 text-base text-slate-900 placeholder:text-slate-500 bg-transparent border-b border-transparent focus:border-teal-600 focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={enviandoPergunta || perguntaInput.trim().length < 2}
          className={`${BOTAO} w-full sm:w-auto`}
        >
          {enviandoPergunta ? 'Consultando…' : 'Perguntar'}
        </button>
      </form>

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
                          : 'IA da prefeita'}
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
    </section>
  );
};
