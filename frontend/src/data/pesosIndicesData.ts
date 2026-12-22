import type { IndiceLacunaId, StatusCoberturaOperacional } from './lacunasOperacionaisData';

export type PesoRelativoNivel = 'ALTO' | 'MEDIO' | 'BAIXO';
export type FaixaSobreposicao = 'CRITICO_4' | 'ALTO_2_3' | 'PONTUAL_1';

export interface MetodologiaIndiceResumo {
  id: IndiceLacunaId;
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

export const FORMULA_ALAVANCAGEM_RESUMO = {
  titulo: 'Metodologia & Priorização de Investimento',
  formula: 'Alavancagem (0–100) = (Peso × Sobreposição entre Índices × Status) ÷ 12 × 100',
  fatores: [
    {
      rotulo: 'Peso relativo no índice',
      detalhe: 'ALTO = 3 · MÉDIO = 2 · BAIXO = 1',
    },
    {
      rotulo: 'Sobreposição entre os 4 índices',
      detalhe: '4 índices (×4) · 2–3 índices (×2 ou ×3) · 1 índice (×1)',
    },
    {
      rotulo: 'Prioridade de lacuna (Status FEPESE)',
      detalhe: 'Cegueira/Inexistente (×1,00) · Backlog FEPESE (×0,85) · Pronto (×0,55)',
    },
  ],
} as const;

export interface CalculoAlavancagemIndicador {
  pesoNivel: PesoRelativoNivel;
  pesoValor: number;
  qtdIndicesSobrepostos: number;
  indicesImpactados: string[];
  faixaSobreposicao: FaixaSobreposicao;
  tagSobreposicao: string;
  fatorStatus: number;
  scoreAlavancagem: number;
  alertaInvestimento: string | null;
}

interface RegraTemaAlavancagem {
  padrao: RegExp;
  pesoNivel: PesoRelativoNivel;
  indicesImpactados: string[];
}

const REGRAS_TEMA_ALAVANCAGEM: readonly RegraTemaAlavancagem[] = [
  // ===== 4 ÍNDICES (IPS + CSC + IEGM + IDGM) — Máxima alavancagem =====
  {
    padrao: /abastecimento de água|acesso.*água|domicílios.*água|rede de água|água potável/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /perdas? de água|perda na distribuição|perdas? hídric/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /coleta de esgoto|tratamento de esgoto|esgotamento sanit|esgoto tratado|esgoto adequado/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /resíduos sólidos|coleta de lixo|coleta seletiva|aterro|i-amb/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /mortalidade infantil|mortalidade de crianças/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /ideb|i-educ/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /atenção básica|atenção primária|csap|i-saúde/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024'],
  },

  // ===== 3 ÍNDICES — Alta sobreposição =====
  {
    padrao: /homicíd|assassinat|feminicíd/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IDGM 2024'],
  },
  {
    padrao: /mortes.*trânsito|acidente.*transporte/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IDGM 2024'],
  },
  {
    padrao: /creche|0–3 anos|0 a 3|educação infantil|pré-escola/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['CSC 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /pré-natal|dcnt|doenças crônicas não transmissíveis/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'IEGM', 'IDGM 2024'],
  },
  {
    padrao: /banda larga|internet móvel|4g|5g|serviços? digita|governo digital|cibersegurança|i-govti|conectividade|fibra/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM'],
  },
  {
    padrao: /vacinal|imunização|polio/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM'],
  },
  {
    padrao: /emissões|gases de efeito estufa|gee|desmatamento|áreas verdes|queimadas|clima|energia renovável/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM'],
  },
  {
    padrao: /transporte coletivo|mobilidade|ciclov|déficit habitacional|habitação|moradia|favela|i-cidade|alagament|inunda|ameaças naturais|desastres/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM'],
  },

  // ===== 2 ÍNDICES — Sobreposição moderada =====
  {
    padrao: /capag|receita|orçament|despesas de capital|i-fiscal|i-plan|sustentabilidade fiscal/i,
    pesoNivel: 'ALTO',
    indicesImpactados: ['CSC 2026', 'IEGM'],
  },
  {
    padrao: /emprego|empresas|renda|pib|produto per capita|abertura de empresas|inovação|economia criativa/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026'],
  },
  {
    padrao: /violência.*mulher|cadúnico|situação de rua|sem-teto|vulnerabilidade|ivcad|serviços sociais/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026'],
  },
  {
    padrao: /suicíd|obesidade|insegurança alimentar|subnutrição|leitos|médicos|enfermagem|prontuário/i,
    pesoNivel: 'MEDIO',
    indicesImpactados: ['IPS 2026', 'CSC 2026'],
  },
  {
    padrao: /abandono|matrícula|professor|alunos por turma|ensino superior|dispositivos digitais/i,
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
}): CalculoAlavancagemIndicador {
  const texto = `${params.nome} ${params.grupo}`;
  const indiceAtual = INDICE_ROTULO[params.indiceId];

  let pesoNivel: PesoRelativoNivel = params.indiceId === 'iegm-2024' || params.indiceId === 'idgm-2024' ? 'MEDIO' : 'BAIXO';
  let indicesImpactados: string[] = [indiceAtual];

  for (const regra of REGRAS_TEMA_ALAVANCAGEM) {
    if (regra.padrao.test(texto)) {
      pesoNivel = regra.pesoNivel;
      indicesImpactados = regra.indicesImpactados.includes(indiceAtual)
        ? [...regra.indicesImpactados]
        : [...regra.indicesImpactados, indiceAtual];
      break;
    }
  }

  // Limita ao máximo real de 4 índices ativos da v0.1
  if (indicesImpactados.length > 4) {
    indicesImpactados = indicesImpactados.slice(0, 4);
  }

  const qtdIndicesSobrepostos = indicesImpactados.length;
  const pesoValor = PESO_VALOR[pesoNivel];
  const fatorStatus = FATOR_STATUS_ALAVANCAGEM[params.status];
  const scoreAlavancagem = Math.min(
    100,
    Math.round(((pesoValor * qtdIndicesSobrepostos * fatorStatus) / 12) * 100)
  );

  const faixaSobreposicao: FaixaSobreposicao =
    qtdIndicesSobrepostos >= 4
      ? 'CRITICO_4'
      : qtdIndicesSobrepostos >= 2
        ? 'ALTO_2_3'
        : 'PONTUAL_1';

  const tagSobreposicao =
    qtdIndicesSobrepostos >= 4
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
    fatorStatus,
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

  const objetivo = `Elevar o desempenho de "${nome}" sob liderança da Pasta ${pastaPrincipal}, gerando alavancagem (${alavancagem.scoreAlavancagem}/100) em ${escopoIndices}.`;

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

