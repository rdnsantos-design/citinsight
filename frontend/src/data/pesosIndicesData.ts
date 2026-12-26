import type { IndiceLacunaId, StatusCoberturaOperacional } from './lacunasOperacionaisData';
import { PILARES_CLP_2025_ABAIXO_100 } from './clp2025Data';

export type PesoRelativoNivel = 'ALTO' | 'MEDIO' | 'BAIXO';
export type FaixaSobreposicao = 'OURO_5' | 'CRITICO_4' | 'ALTO_2_3' | 'PONTUAL_1';

export interface MetodologiaIndiceResumo {
  id: IndiceLacunaId | 'clp-2025';
  nome: string;
  organizacao: string;
  estrutura: string;
  metodoCalculo: string;
  escala: string;
  totalIndicadores: number;
}

export const METODOLOGIA_INDICES_V01: readonly MetodologiaIndiceResumo[] = [
  {
    id: 'ips-2026',
    nome: 'IPS 2026',
    organizacao: 'IPS Brasil / Imazon',
    estrutura: '3 dimensões → 12 componentes → 57 indicadores',
    metodoCalculo: 'Média aritmética simples entre componentes e dimensões',
    escala: '0–100',
    totalIndicadores: 57,
  },
  {
    id: 'csc-2026',
    nome: 'CSC 2026',
    organizacao: 'Urban Systems / Connected Smart Cities',
    estrutura: '13 eixos temáticos → 75 indicadores',
    metodoCalculo: 'Soma ponderada por relevância setorial nos 13 eixos',
    escala: 'Pontuação ponderada',
    totalIndicadores: 75,
  },
  {
    id: 'iegm-2024',
    nome: 'IEGM',
    organizacao: 'TCE-SC',
    estrutura: '7 dimensões (i-Educ, i-Saúde, i-Plan, i-Fiscal, i-Amb, i-Cidade, i-GovTI)',
    metodoCalculo: 'Média ponderada por questionários de efetividade da gestão',
    escala: 'Faixas A a C',
    totalIndicadores: 7,
  },
  {
    id: 'idgm-2024',
    nome: 'IDGM 2024',
    organizacao: 'Macroplan',
    estrutura: '4 áreas (Educação, Saúde, Segurança, Saneamento e Sustentabilidade) → 15 indicadores',
    metodoCalculo: 'Metodologia AHP (Analytic Hierarchy Process) com pesos hierárquicos',
    escala: '0–1',
    totalIndicadores: 15,
  },
  {
    id: 'clp-2025',
    nome: 'CLP 2025 (6ª Ed.)',
    organizacao: 'CLP — Centro de Liderança Pública',
    estrutura: '3 dimensões → 13 pilares → 65 indicadores (418 municípios)',
    metodoCalculo: 'Média ponderada pelos pesos oficiais dos 13 pilares (100%)',
    escala: '0–100',
    totalIndicadores: 65,
  },
];

export const PESO_VALOR: Record<PesoRelativoNivel, number> = {
  ALTO: 3,
  MEDIO: 2,
  BAIXO: 1,
};

export const FATOR_STATUS_ALAVANCAGEM: Record<StatusCoberturaOperacional, number> = {
  INEXISTENTE: 1.0,
  BACKLOG_FEPESE: 0.85,
  PRONTO: 0.55,
};

export const BONUS_ALERTA_CLP_PONTOS = 10;

export const FORMULA_ALAVANCAGEM_RESUMO = {
  titulo: 'Metodologia & Priorização de Investimento',
  formula: 'Alavancagem (5 índices) = Peso × Sobreposição × Status + Alerta CLP (>100º)',
  fatores: [
    {
      rotulo: 'Peso relativo no índice',
      detalhe: 'ALTO = 3 · MÉDIO = 2 · BAIXO = 1',
    },
    {
      rotulo: 'Sobreposição nos 5 índices',
      detalhe: 'Ouro · 5 índices (×5) · Crítico · 4 índices (×4) · Alto · 2–3 índices · Pontual · 1 índice',
    },
    {
      rotulo: 'Status FEPESE + Alerta CLP (>100º)',
      detalhe: 'Cegueira (×1,00) · Backlog (×0,85) · Pronto (×0,55) · +10 pts (teto 100) nos 6 pilares > 100º',
    },
  ],
} as const;

export interface AlertaClpDetalhe {
  pilarId: string;
  pilarNome: string;
  colocacao: number;
  bonusPontos: number;
}

export interface CalculoAlavancagemIndicador {
  pesoNivel: PesoRelativoNivel;
  pesoValor: number;
  qtdIndicesSobrepostos: number;
  indicesImpactados: string[];
  faixaSobreposicao: FaixaSobreposicao;
  tagSobreposicao: string;
  indicadorOuro: boolean;
  fatorStatus: number;
  bonusClp: number;
  alertaClp: AlertaClpDetalhe | null;
  scoreAlavancagem: number;
  alertaInvestimento: string | null;
}

interface RegraTemaAlavancagem {
  padrao: RegExp;
  pesoNivel: PesoRelativoNivel;
  indicesImpactados: string[];
  indicadorOuro?: boolean;
  pilarClpCriticoId?: string;
}

const MAPA_PILARES_CLP_CRITICOS = new Map(
  PILARES_CLP_2025_ABAIXO_100.map((p) => [p.id, p] as const)
);

const REGRAS_TEMA_ALAVANCAGEM: readonly RegraTemaAlavancagem[] = [
  // ===== INDICADORES OURO (5 ÍNDICES: IPS + CSC + IEGM + IDGM + CLP) =====
  {
    padrao: /abastecimento de água|acesso.*água|domicílios.*água|rede de água|água potável/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
    pilarClpCriticoId: 'saneamento',
  },
  {
    padrao: /perdas? de água|perda na distribuição|perdas? hídric/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
    pilarClpCriticoId: 'saneamento',
  },
  {
    padrao: /coleta de esgoto|tratamento de esgoto|esgotamento sanit|esgoto tratado|esgoto adequado/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
    pilarClpCriticoId: 'saneamento',
  },
  {
    padrao: /resíduos sólidos|coleta de lixo|coleta seletiva|aterro|i-amb/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
    pilarClpCriticoId: 'saneamento',
  },
  {
    padrao: /mortalidade infantil|mortalidade de crianças/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
  },
  {
    padrao: /atenção básica|atenção primária|csap|i-saúde/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
    pilarClpCriticoId: 'acesso-saude',
  },
  {
    padrao: /ideb|i-educ/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
  },

  // ===== INDICADORES OURO / CRÍTICO (4 ÍNDICES — INCLUINDO CLP 2025) =====
  {
    padrao: /homicíd|assassinat|feminicíd/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
  },
  {
    padrao: /mortes.*trânsito|acidente.*transporte/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IDGM 2024', 'CLP 2025'],
    indicadorOuro: true,
  },
  {
    padrao: /banda larga|internet móvel|4g|5g|serviços? digita|governo digital|cibersegurança|i-govti|conectividade|fibra|telecom/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'CLP 2025'],
    pilarClpCriticoId: 'telecomunicacoes',
  },
  {
    padrao: /creche|0–3 anos|0 a 3|educação infantil|pré-escola/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    pilarClpCriticoId: 'acesso-educacao',
  },
  {
    padrao: /pré-natal|dcnt|doenças crônicas não transmissíveis/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    pilarClpCriticoId: 'acesso-saude',
  },
  {
    padrao: /vacinal|imunização|polio/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'CLP 2025'],
    pilarClpCriticoId: 'acesso-saude',
  },
  {
    padrao: /emissões|gases de efeito estufa|gee|desmatamento|áreas verdes|queimadas|clima|energia renovável/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'CLP 2025'],
  },

  // ===== 2–3 ÍNDICES — ALTA SOBREPOSIÇÃO =====
  {
    padrao: /capag|receita|orçament|despesas de capital|i-fiscal|i-plan|sustentabilidade fiscal/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['CSC 2026', 'IEGM', 'CLP 2025'],
    pilarClpCriticoId: 'sustentabilidade-fiscal',
  },
  {
    padrao: /ensino superior|empregados.*superior|qualificação|capital humano|pós-gradua/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'CLP 2025'],
    pilarClpCriticoId: 'capital-humano',
  },
  {
    padrao: /abandono|matrícula|idade escolar|dispositivos digitais|escolas.*banda larga/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'CLP 2025'],
    pilarClpCriticoId: 'acesso-educacao',
  },
  {
    padrao: /leitos|médicos|enfermagem|prontuário/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'CLP 2025'],
    pilarClpCriticoId: 'acesso-saude',
  },
  {
    padrao: /transporte coletivo|mobilidade|ciclov|déficit habitacional|habitação|moradia|favela|i-cidade|alagament|inunda|ameaças naturais|desastres/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM'],
  },
  {
    padrao: /emprego|empresas|renda|pib|produto per capita|abertura de empresas|inovação|economia criativa/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'CLP 2025'],
  },
  {
    padrao: /violência.*mulher|cadúnico|situação de rua|sem-teto|vulnerabilidade|ivcad|serviços sociais/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026'],
  },
  {
    padrao: /suicíd|obesidade|insegurança alimentar|subnutrição|professor|alunos por turma/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026'],
  },
];

const INDICE_ROTULO: Record<IndiceLacunaId, string> = {
  'ips-2026': 'IPS 2026',
  'csc-2026': 'CSC 2026',
  'iegm-2024': 'IEGM',
  'idgm-2024': 'IDGM 2024',
};

export function calcularAlavancagemIndicador(params: {
  nome: string;
  grupo: string;
  indiceId: IndiceLacunaId;
  status: StatusCoberturaOperacional;
  pastaPrincipal?: string;
}): CalculoAlavancagemIndicador {
  const texto = `${params.nome} ${params.grupo}`;
  const indiceAtual = INDICE_ROTULO[params.indiceId];

  let pesoNivel: PesoRelativoNivel =
    params.indiceId === 'iegm-2024' || params.indiceId === 'idgm-2024' ? 'MEDIO' : 'BAIXO';
  let indicesImpactados: string[] = [indiceAtual];
  let indicadorOuro = false;
  let pilarClpCriticoId: string | undefined;

  for (const regra of REGRAS_TEMA_ALAVANCAGEM) {
    if (regra.padrao.test(texto)) {
      pesoNivel = regra.pesoNivel;
      indicesImpactados = regra.indicesImpactados.includes(indiceAtual)
        ? [...regra.indicesImpactados]
        : [...regra.indicesImpactados, indiceAtual];
      indicadorOuro = Boolean(regra.indicadorOuro);
      pilarClpCriticoId = regra.pilarClpCriticoId;
      break;
    }
  }

  // Fallback seguro por Pasta para os 6 pilares CLP > 100º quando tema for da mesma Pasta
  if (!pilarClpCriticoId && params.pastaPrincipal) {
    if (params.pastaPrincipal === 'SITEC') pilarClpCriticoId = 'telecomunicacoes';
    else if (params.pastaPrincipal === 'CAJ') pilarClpCriticoId = 'saneamento';
    else if (params.pastaPrincipal === 'SEFAZ') pilarClpCriticoId = 'sustentabilidade-fiscal';
  }

  if (pilarClpCriticoId && !indicesImpactados.includes('CLP 2025')) {
    indicesImpactados = [...indicesImpactados, 'CLP 2025'];
  }

  // Limita ao máximo real de 5 índices de referência (IPS, CSC, IEGM, IDGM, CLP)
  if (indicesImpactados.length > 5) {
    indicesImpactados = indicesImpactados.slice(0, 5);
  }

  const qtdIndicesSobrepostos = indicesImpactados.length;
  const pesoValor = PESO_VALOR[pesoNivel];
  const fatorStatus = FATOR_STATUS_ALAVANCAGEM[params.status];

  const pilarClp = pilarClpCriticoId ? MAPA_PILARES_CLP_CRITICOS.get(pilarClpCriticoId) : undefined;
  const alertaClp: AlertaClpDetalhe | null = pilarClp
    ? {
        pilarId: pilarClp.id,
        pilarNome: pilarClp.nome,
        colocacao: pilarClp.colocacao,
        bonusPontos: BONUS_ALERTA_CLP_PONTOS,
      }
    : null;
  const bonusClp = alertaClp ? alertaClp.bonusPontos : 0;

  const scoreBase = Math.round(((pesoValor * qtdIndicesSobrepostos * fatorStatus) / 15) * 100);
  const scoreAlavancagem = Math.min(100, scoreBase + bonusClp);

  const faixaSobreposicao: FaixaSobreposicao =
    qtdIndicesSobrepostos >= 5
      ? 'OURO_5'
      : qtdIndicesSobrepostos === 4
        ? 'CRITICO_4'
        : qtdIndicesSobrepostos >= 2
          ? 'ALTO_2_3'
          : 'PONTUAL_1';

  const tagSobreposicao =
    qtdIndicesSobrepostos >= 5
      ? 'Ouro · 5 índices'
      : qtdIndicesSobrepostos === 4
        ? 'Crítico · 4 índices'
        : qtdIndicesSobrepostos >= 2
          ? `Alto · ${qtdIndicesSobrepostos} índices`
          : 'Pontual · 1 índice';

  let alertaInvestimento: string | null = null;
  if (params.status === 'INEXISTENTE' && (qtdIndicesSobrepostos >= 2 || scoreAlavancagem >= 50)) {
    alertaInvestimento = 'Investimento cego / alto retorno';
  } else if (
    params.status === 'BACKLOG_FEPESE' &&
    (qtdIndicesSobrepostos >= 2 || scoreAlavancagem >= 45)
  ) {
    alertaInvestimento = 'Backlog FEPESE / alto retorno';
  }

  return {
    pesoNivel,
    pesoValor,
    qtdIndicesSobrepostos,
    indicesImpactados,
    faixaSobreposicao,
    tagSobreposicao,
    indicadorOuro: indicadorOuro || qtdIndicesSobrepostos >= 5,
    fatorStatus,
    bonusClp,
    alertaClp,
    scoreAlavancagem,
    alertaInvestimento,
  };
}

export interface RascunhoOkrIndicador {
  objetivo: string;
  kr1: string;
  kr2: string;
}

export function gerarRascunhoOkrIndicador(item: {
  nome: string;
  indiceNome: string;
  pastaPrincipal: string;
  status: StatusCoberturaOperacional;
  alavancagem: CalculoAlavancagemIndicador;
}): RascunhoOkrIndicador {
  const { nome, indiceNome, pastaPrincipal, status, alavancagem } = item;
  const escopoIndices =
    alavancagem.qtdIndicesSobrepostos > 1
      ? `${alavancagem.qtdIndicesSobrepostos} rankings oficiais (${alavancagem.indicesImpactados.join(', ')})`
      : indiceNome;

  const complementoClp = alavancagem.alertaClp
    ? ` — prioridade CLP 2025 (${alavancagem.alertaClp.pilarNome}, ${alavancagem.alertaClp.colocacao}º)`
    : '';

  const objetivo = `Elevar o desempenho de "${nome}" sob liderança da Pasta ${pastaPrincipal}, gerando alavancagem (${alavancagem.scoreAlavancagem}/100) em ${escopoIndices}${complementoClp}.`;

  let kr1: string;
  if (status === 'INEXISTENTE') {
    kr1 = `Implantar coleta estruturada e painel operacional auditável de "${nome}" na Pasta ${pastaPrincipal} (hoje em Cegueira Operacional — fora do escopo FEPESE), com série mensal ativa até o fim do semestre.`;
  } else if (status === 'BACKLOG_FEPESE') {
    kr1 = `Cobrar e homologar a entrega do painel de "${nome}" já mapeado no backlog da FEPESE (Pasta ${pastaPrincipal}), tirando o indicador da fila de modelagem no próximo ciclo.`;
  } else {
    kr1 = `Manter 100% de atualização mensal do painel FEPESE de "${nome}" na Pasta ${pastaPrincipal}, com ritual quinzenal de monitoramento de desvios operacionais.`;
  }

  const kr2 = `Reduzir em pelo menos 25% o gap de "${nome}" frente ao benchmark Top 20% (P80) da faixa populacional de referência, sustentando avanço em ${escopoIndices}.`;

  return { objetivo, kr1, kr2 };
}


