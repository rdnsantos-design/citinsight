import {
  CEGUEIRA_OPERACIONAL_FEPESE,
  PANORAMA_FEPESE_REAL,
  type ItemCegueiraOperacional,
  type PastaEscopoFepese,
} from './lacunasOperacionaisData';

export const SELO_REFERENCIA_CONSULTOR = 'Referência de gestão (modelo Joinville)';

export interface TemplateOkrPasta {
  objetivo: string;
  krs: readonly [string, string];
  indicesFoco: readonly string[];
  selo: string;
}

export interface BoaPraticaPasta {
  titulo: string;
  descricao: string;
  selo: string;
}

export interface ConsultorPastaPerfil {
  sigla: string;
  focoLacunas: string;
  okr: TemplateOkrPasta;
  boasPraticas: readonly BoaPraticaPasta[];
  selo: string;
}

export interface StatusFepeseDaPasta {
  sigla: string;
  contemplada: boolean;
  dadosFepese: PastaEscopoFepese | null;
  cegueiraRelacionada: ItemCegueiraOperacional | null;
  resumoCurto: string;
}

export const CONSULTOR_PASTAS_CATALOGO: Readonly<Record<string, ConsultorPastaPerfil>> = {
  SITEC: {
    sigla: 'SITEC',
    focoLacunas: 'Conectividade, serviços digitais, cibersegurança e i-GovTI (IEGM)',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Ampliar a maturidade de governança de TI, conectividade urbana e digitalização ponta a ponta dos serviços municipais',
      krs: [
        'Elevar a governança de TI (i-GovTI / IEGM) com inventário de sistemas, plano diretor de TIC e controles formais de cibersegurança auditados',
        'Aumentar a cobertura de serviços públicos 100% digitais e monitorar bimestralmente zonas brancas 4G/5G e banda larga escolar junto às operadoras',
      ],
      indicesFoco: ['IPS 2026', 'CSC 2026', 'IEGM (i-GovTI)'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Painel próprio de conectividade e serviços digitais',
        descricao:
          'Criar monitoramento trimestral de cobertura 4G/5G (Anatel), escolas conectadas e taxa de digitalização de protocolos, suprindo a ausência da SITEC no escopo FEPESE.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Programa mínimo de cibersegurança e continuidade (i-GovTI)',
        descricao:
          'Formalizar política de segurança da informação, rotina de backups testados e gestão de incidentes para subir de faixa no i-GovTI.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  CAJ: {
    sigla: 'CAJ',
    focoLacunas: 'Abastecimento de água, perdas hídricas, coleta/tratamento de esgoto e i-Amb',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Acelerar a universalização do esgotamento sanitário e reduzir perdas hídricas na distribuição para fechar o principal gap estrutural dos rankings',
      krs: [
        'Ampliar ligações efetivas à rede de esgoto e o volume de esgoto tratado reportados ao SINISA com acompanhamento mensal por bacia',
        'Reduzir o índice de perdas na distribuição de água por meio de setorização, controle de pressão e troca programada de ramais',
      ],
      indicesFoco: ['IPS 2026', 'CSC 2026', 'IEGM (i-Amb)', 'IDGM 2024'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Governança mensal SINISA integrada CAJ + SEINFRA + SAMA',
        descricao:
          'Estabelecer sala de situação própria (fora da FEPESE) para destravar ligações prediais em redes já implantadas e licenciamento de estações.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Auditoria preventiva de dados enviados ao SINISA',
        descricao:
          'Validar consistência de indicadores de água, perdas e esgoto antes do fechamento anual para evitar subnotificação no IPS e no CSC.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SAMA: {
    sigla: 'SAMA',
    focoLacunas: 'Resíduos sólidos, reciclagem, emissões GEE, áreas verdes e i-Amb (IEGM)',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Estruturar a gestão de resíduos sólidos, reciclagem urbana e monitoramento climático com dados auditáveis para i-Amb e CSC',
      krs: [
        'Aumentar o percentual de resíduos sólidos e plásticos reciclados com rastreabilidade de cooperativas e reporte qualificado ao SINISA',
        'Implantar inventário municipal periódico de emissões GEE e monitoramento de áreas verdes/proteção natural integrados ao licenciamento ambiental',
      ],
      indicesFoco: ['IPS 2026', 'CSC 2026', 'IEGM (i-Amb)'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Rotina própria de indicadores ambientais (0 perguntas na FEPESE)',
        descricao:
          'Consolidar painel interno de coleta seletiva, reciclagem e licenciamento sanitário com metas trimestrais alinhadas aos critérios do i-Amb.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'SLA dedicado para licenciamento de obras de saneamento',
        descricao:
          'Priorizar análise de licenças vinculadas à expansão de esgoto e drenagem em conjunto com CAJ e SEINFRA.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SEPUR: {
    sigla: 'SEPUR',
    focoLacunas: 'Mobilidade urbana, transporte coletivo, planejamento territorial e i-Cidade',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Fortalecer o planejamento urbano integrado com foco em mobilidade ativa, transporte coletivo e resiliência urbana (i-Cidade)',
      krs: [
        'Instituir acompanhamento semestral da rede cicloviária, áreas permeáveis e corredores de transporte coletivo vinculados ao Plano Diretor',
        'Integrar mapeamento de áreas de risco e drenagem urbana aos instrumentos exigidos no i-Cidade (IEGM) e na ISO 37123 (CSC)',
      ],
      indicesFoco: ['CSC 2026', 'IEGM (i-Cidade)', 'IDGM 2024'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Cadastro georreferenciado de mobilidade ativa e áreas permeáveis',
        descricao:
          'Manter base aberta e atualizada de ciclovias, transporte coletivo e drenagem para reduzir a cegueira operacional da área urbana.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Alinhamento do Plano Diretor aos indicadores ISO 37120/37123',
        descricao:
          'Vincular revisões urbanísticas e aprovações de loteamentos a metas objetivas de permeabilidade e infraestrutura urbana.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SEHAB: {
    sigla: 'SEHAB',
    focoLacunas: 'Déficit habitacional detalhado, moradia adequada e regularização fundiária',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Reduzir o déficit habitacional e a precariedade domiciliar com diagnóstico nominal de famílias e regularização fundiária acelerada',
      krs: [
        'Consolidar cadastro unificado de demanda habitacional e áreas irregulares cruzado com o CadÚnico (suprindo ausência na FEPESE)',
        'Ampliar entregas de regularização fundiária (REURB) e melhorias habitacionais em setores prioritários com déficit de infraestrutura',
      ],
      indicesFoco: ['IPS 2026 (Moradia)', 'CSC 2026'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Integração SEHAB + SAS + CAJ para áreas vulneráveis',
        descricao:
          'Cruzar fila habitacional, população em situação de rua (CadÚnico) e acesso a água/esgoto para intervenções territorializadas.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Monitoramento contínuo de regularização fundiária (REURB)',
        descricao:
          'Acompanhar tempo médio de titulação e número de famílias regularizadas com transparência de etapas.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SEINFRA: {
    sigla: 'SEINFRA',
    focoLacunas: 'Obras de saneamento, drenagem pluvial, mobilidade e i-Cidade (IEGM)',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Garantir execução previsível das obras de drenagem, mobilidade e saneamento com controle de prazo e impacto em áreas inundáveis',
      krs: [
        'Reduzir o atraso no cronograma físico-financeiro das obras prioritárias de drenagem pluvial e apoio à rede de esgoto',
        'Elevar a execução qualificada de investimentos urbanos e o desempenho de gestão de obras públicas (CSC / Selo Caixa)',
      ],
      indicesFoco: ['CSC 2026', 'IEGM (i-Cidade)', 'IPS 2026'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Painel executivo de obras críticas de drenagem e saneamento',
        descricao:
          'Monitorar marcos de licitação, medição e entrega por obra crítica, evitando gargalos em propriedades sujeitas a alagamento.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Sincronização de pavimentação com expansão de rede da CAJ',
        descricao:
          'Planejar frentes de obra integradas para reduzir retrabalho viário e acelerar ligações sanitárias.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SES: {
    sigla: 'SES',
    focoLacunas: 'Mortalidade infantil, pré-natal (7+ consultas) e mortalidade prematura por DCNT',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Reduzir desfechos evitáveis na rede de saúde com busca ativa no pré-natal, acompanhamento infantil e controle territorial de DCNT',
      krs: [
        'Aumentar a proporção de gestantes com 7 ou mais consultas de pré-natal e reduzir internações/mortalidade por condições sensíveis à atenção primária (CSAP)',
        'Ampliar o acompanhamento contínuo de hipertensão e diabetes nas UBSFs para reduzir mortalidade prematura por DCNT (30–69 anos)',
      ],
      indicesFoco: ['IPS 2026', 'CSC 2026', 'IEGM (i-Saúde)', 'IDGM 2024'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Painel de resultado clínico além do volume operacional FEPESE',
        descricao:
          'Complementar as 34 perguntas da FEPESE com acompanhamento mensal de mortalidade infantil, pré-natal 7+ consultas e DCNT por distrito sanitário.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Busca ativa nominal de gestantes e faltosos em UBSFs',
        descricao:
          'Usar alertas do prontuário eletrônico para acionar agentes comunitários em gestantes sem retorno e pacientes crônicos descompensados.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SED: {
    sigla: 'SED',
    focoLacunas: 'Creche / fila 0–3 anos, IDEB Anos Finais e ampliação do tempo integral',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Sustentar a excelência no IDEB enquanto amplia vagas em creche (0–3 anos) e matrículas em tempo integral na rede municipal',
      krs: [
        'Reduzir a fila de espera de educação infantil (0–3 anos) com expansão planejada de vagas por região de maior demanda',
        'Manter liderança no IDEB Anos Iniciais e Finais ampliando a cobertura de tempo integral e conectividade pedagógica nas escolas',
      ],
      indicesFoco: ['IPS 2026', 'CSC 2026', 'IEGM (i-Educ)', 'IDGM 2024'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Priorização das 42 perguntas em backlog da SED na FEPESE',
        descricao:
          'Antecipar entrega dos painéis de frequência escolar, alfabetização e demanda por creche para decisão semanal por unidade.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Avaliação diagnóstica bimestral com intervenção pedagógica focal',
        descricao:
          'Atuar sobre distorção idade-série e defasagem em matemática/português antes das provas do SAEB.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
  SEFAZ: {
    sigla: 'SEFAZ',
    focoLacunas: 'Receita própria, execução orçamentária, investimentos e i-Fiscal (IEGM)',
    selo: SELO_REFERENCIA_CONSULTOR,
    okr: {
      objetivo:
        'Fortalecer a autonomia fiscal, a previsibilidade da execução orçamentária e a manutenção de excelência em CAPAG e i-Fiscal',
      krs: [
        'Incrementar eficiência da arrecadação própria (ISS, IPTU e dívida ativa) com acompanhamento mensal de inadimplência e cobrança digital',
        'Elevar a qualidade da execução orçamentária e da taxa de despesas de capital preservando nota máxima CAPAG e aderência ao i-Fiscal (IEGM)',
      ],
      indicesFoco: ['CSC 2026', 'IEGM (i-Fiscal)', 'IDGM 2024'],
      selo: SELO_REFERENCIA_CONSULTOR,
    },
    boasPraticas: [
      {
        titulo: 'Destravar as 5 perguntas já no banco e priorizar backlog FEPESE (53)',
        descricao:
          'Publicar os 5 indicadores fazendários já disponíveis no banco para acelerar o acompanhamento executivo de receita e execução orçamentária.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
      {
        titulo: 'Revisão trimestral de aderência RREO/Siconfi e indicadores CAPAG',
        descricao:
          'Monitorar liquidez, endividamento e poupança corrente antes do encerramento de cada bimestre fiscal.',
        selo: SELO_REFERENCIA_CONSULTOR,
      },
    ],
  },
};

export function getConsultorPasta(sigla: string): ConsultorPastaPerfil | null {
  const normalizada = sigla.trim().toUpperCase();
  return CONSULTOR_PASTAS_CATALOGO[normalizada] ?? null;
}

export function getStatusFepesePasta(sigla: string): StatusFepeseDaPasta {
  const normalizada = sigla.trim().toUpperCase();
  const dadosFepese =
    PANORAMA_FEPESE_REAL.porPasta.find((p) => p.sigla.toUpperCase() === normalizada) ?? null;

  const cegueiraRelacionada =
    CEGUEIRA_OPERACIONAL_FEPESE.find((item) =>
      item.pastas
        .split('/')
        .map((s) => s.trim().toUpperCase())
        .includes(normalizada)
    ) ?? null;

  if (dadosFepese) {
    return {
      sigla: normalizada,
      contemplada: true,
      dadosFepese,
      cegueiraRelacionada,
      resumoCurto: `Contemplada no escopo FEPESE: ${dadosFepese.total} perguntas (${dadosFepese.prontas} prontas · ${dadosFepese.banco} no banco · ${dadosFepese.backlog} em backlog)`,
    };
  }

  return {
    sigla: normalizada,
    contemplada: false,
    dadosFepese: null,
    cegueiraRelacionada,
    resumoCurto: `Fora do escopo FEPESE (entre as ${PANORAMA_FEPESE_REAL.pastasForaEscopo} Pastas sem perguntas no Joinville 360)`,
  };
}
