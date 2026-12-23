export type QuadranteIpa =
  | 'Q1'
  | 'Q2'
  | 'Q3'
  | 'Q4'
  | 'CEGUEIRA_SEM_DADOS';

export type FatorTresFatores = 'BASICO' | 'DESEMPENHO' | 'ENCANTAMENTO';

export type StatusSamaIndicador = 'CEGUEIRA_OPERACIONAL' | 'SEM_DADOS';

export interface IndicadorIpaSama {
  id: string;
  nome: string;
  quadranteIpa: QuadranteIpa;
  rotuloQuadrante: string;
  fator3F: FatorTresFatores;
  pesoResumo: string;
  indices: string[];
  statusOperacional: StatusSamaIndicador;
  statusDetalhe: string;
  destaqueOuro?: boolean;
  alertaClp?: string;
}

export interface BenchmarkSamaItem {
  id: string;
  cidadeUf: string;
  posicaoRanking: string;
  temaReferencia: string;
  praticaDestaque: string;
}

export interface EixoPlaybookSama {
  id: string;
  titulo: string;
  indicadorAfetado: string;
  visaoAcademica: string;
  aplicacaoPratica: string;
}

export interface OkrSamaPactuacao {
  id: string;
  codigo: string;
  titulo: string;
  indicadorVinculado: string;
  quadranteOrigem: 'Q1' | 'Q2';
  scoreAlavancagem: number;
  indicesImpactados: string[];
  alertaClpPilar?: string;
  objetivo: string;
  krs: readonly string[];
}

export const SAMA_CONSULTOR_POC = {
  pastaSigla: 'SAMA',
  pastaNome: 'Secretaria de Agricultura e Meio Ambiente',
  municipio: 'Joinville/SC',
  ibge: '4209102',
  referenciais: ['Matriz IPA (Martilla & James)', 'Teoria dos 3 Fatores (Kano/Matzler)', 'OKRs'],
  avisoCalibracao156:
    'A classificação de percepção cidadã nesta PoC utiliza a matriz estrutural inicial dos 3 Fatores (Básico, Desempenho e Encantamento), pronta para ser calibrada com os volumes reais de demandas e satisfação da Ouvidoria 156 pós-recesso.',
  diagnostico: {
    cegueiraFepese: {
      semPainel: 17,
      total: 17,
      resumo: '17 / 17 indicadores sem painel operacional entregue na FEPESE (Joinville 360)',
    },
    clpMeioAmbiente: {
      pilar: 'Meio Ambiente',
      colocacao: 45,
      nota: 74.01,
      delta: -6,
      pesoPct: 5.93,
    },
    clpSaneamento: {
      pilar: 'Saneamento',
      colocacao: 234,
      nota: 68.31,
      delta: 7,
      pesoPct: 7.63,
      alertaAbaixo100: true,
    },
    iegmIAmb: {
      dimensao: 'i-Amb',
      escopo: 'UF_TRIBUNAL (SC)',
      status: 'SEM_DADOS municipal (dado atual apenas agregado estadual TCE-SC)',
    },
  },
  indicadoresIpa: [
    {
      id: 'sama-residuos-solidos',
      nome: 'Coleta regular de resíduos sólidos',
      quadranteIpa: 'Q1',
      rotuloQuadrante: 'Q1 · Concentrar Aqui',
      fator3F: 'BASICO',
      pesoResumo: '5 índices · Score 100 · Ouro',
      indices: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
      statusOperacional: 'CEGUEIRA_OPERACIONAL',
      statusDetalhe: 'Sem painel operacional entregue na FEPESE',
      destaqueOuro: true,
      alertaClp: 'CLP Saneamento 234º (> 100º)',
    },
    {
      id: 'sama-reciclagem-organicos',
      nome: 'Destinação / Reciclagem & Orgânicos',
      quadranteIpa: 'Q1',
      rotuloQuadrante: 'Q1 · Concentrar Aqui',
      fator3F: 'DESEMPENHO',
      pesoResumo: '3 índices · Alta alavancagem',
      indices: ['CLP 2025 (Saneamento)', 'CSC 2026', 'IPS 2026'],
      statusOperacional: 'CEGUEIRA_OPERACIONAL',
      statusDetalhe: 'Sem monitoramento mensal por bairro na FEPESE',
      alertaClp: 'CLP Saneamento 234º (> 100º)',
    },
    {
      id: 'sama-areas-verdes',
      nome: 'Cobertura de áreas verdes / Arborização urbana',
      quadranteIpa: 'Q2',
      rotuloQuadrante: 'Q2 · Manter e Proteger',
      fator3F: 'ENCANTAMENTO',
      pesoResumo: '3 índices · CLP Meio Ambiente 45º (Δ -6)',
      indices: ['CLP 2025 (Meio Ambiente)', 'IPS 2026', 'CSC 2026'],
      statusOperacional: 'CEGUEIRA_OPERACIONAL',
      statusDetalhe: 'Sem painel georreferenciado entregue na FEPESE',
    },
    {
      id: 'sama-emissoes-gee',
      nome: 'Emissões de GEE (CO₂e)',
      quadranteIpa: 'Q2',
      rotuloQuadrante: 'Q2 · Manter e Proteger',
      fator3F: 'DESEMPENHO',
      pesoResumo: 'Ouro · CSC + CLP + IPS',
      indices: ['CSC 2026', 'CLP 2025', 'IPS 2026'],
      statusOperacional: 'CEGUEIRA_OPERACIONAL',
      statusDetalhe: 'Sem inventário operacional contínuo na FEPESE',
      destaqueOuro: true,
    },
    {
      id: 'sama-licenciamento-ambiental',
      nome: 'Licenciamento ambiental (agilidade)',
      quadranteIpa: 'CEGUEIRA_SEM_DADOS',
      rotuloQuadrante: 'Cegueira / Q1 potencial',
      fator3F: 'DESEMPENHO',
      pesoResumo: 'CLP Máquina Pública (89º · Δ -40)',
      indices: ['CLP 2025 (Máquina Pública)', 'CSC 2026'],
      statusOperacional: 'SEM_DADOS',
      statusDetalhe: 'Sem série temporal de SLA e estoque de processos na FEPESE',
    },
    {
      id: 'sama-iamb-conformidade',
      nome: 'Conformidade documental i-Amb (IEGM/TCE-SC)',
      quadranteIpa: 'Q3',
      rotuloQuadrante: 'Q3 · Baixa Prioridade',
      fator3F: 'BASICO',
      pesoResumo: 'IEGM TCE-SC · Faixa estadual SC',
      indices: ['IEGM (i-Amb)'],
      statusOperacional: 'SEM_DADOS',
      statusDetalhe: 'Dado atual apenas estadual (UF_TRIBUNAL SC)',
    },
  ] as readonly IndicadorIpaSama[],
  benchmarking: [
    {
      id: 'bench-florianopolis',
      cidadeUf: 'Florianópolis/SC',
      posicaoRanking: '1º CLP 2025',
      temaReferencia: 'Compostagem & Gestão de Orgânicos',
      praticaDestaque:
        'Programa de valorização de resíduos orgânicos com coleta seletiva ampliada, pátios descentralizados e redução direta de aterramento.',
    },
    {
      id: 'bench-curitiba',
      cidadeUf: 'Curitiba/PR',
      posicaoRanking: '5º CLP 2025',
      temaReferencia: 'Economia Circular & Parques Lineares',
      praticaDestaque:
        'Integração entre drenagem urbana, parques lineares (Soluções Baseadas na Natureza) e programas de troca/reciclagem comunitária.',
    },
    {
      id: 'bench-maringa',
      cidadeUf: 'Maringá/PR',
      posicaoRanking: '7º CLP 2025',
      temaReferencia: 'Arborização Urbana & Plano Diretor Verde',
      praticaDestaque:
        'Inventário arbóreo georreferenciado com manejo preventivo, metas anuais de plantio e proteção da cobertura vegetal intraurbana.',
    },
    {
      id: 'bench-santos-jundiai',
      cidadeUf: 'Santos/SP · Jundiaí/SP',
      posicaoRanking: 'Ref. ISO 37120',
      temaReferencia: 'Governança de Resíduos & Indicadores Certificados',
      praticaDestaque:
        'Monitoramento padronizado de resíduos sólidos, reciclagem e qualidade ambiental aderente às normas ABNT NBR ISO 37120/37123.',
    },
  ] as readonly BenchmarkSamaItem[],
  playbook: [
    {
      id: 'pb-economia-circular',
      titulo: 'Economia Circular & Ecopontos Inteligentes',
      indicadorAfetado: 'Coleta regular de resíduos sólidos · CLP Saneamento (234º)',
      visaoAcademica:
        'A literatura de gestão de resíduos urbanos demonstra que descentralizar pontos de entrega voluntária reduz descarte irregular e eleva a taxa de recuperação sem escalar o custo linear de coleta.',
      aplicacaoPratica:
        'Implantar rede de ecopontos georreferenciados nos bairros críticos com pesagem digital por fração (recicláveis, volumosos e RCC) integrada mensalmente ao painel da Pasta.',
    },
    {
      id: 'pb-compostagem-organicos',
      titulo: 'Compostagem de Orgânicos & Agroecologia Urbana',
      indicadorAfetado: 'Destinação / Reciclagem & Orgânicos · Emissões de GEE (CO₂e)',
      visaoAcademica:
        'Resíduos orgânicos representam cerca de metade da fração gravimétrica municipal e são o principal vetor de metano em aterros; o desvio local atua simultaneamente em saneamento e clima.',
      aplicacaoPratica:
        'Estruturar rota piloto de grandes geradores (feiras, CEASA, escolas) e pátios de compostagem comunitária com distribuição de composto para hortas urbanas e agricultura familiar.',
    },
    {
      id: 'pb-infraestrutura-verde',
      titulo: 'Infraestrutura Verde & Soluções Baseadas na Natureza',
      indicadorAfetado: 'Cobertura de áreas verdes / Arborização urbana · ISO 37123',
      visaoAcademica:
        'Soluções Baseadas na Natureza (SbN) combinam mitigação de ilhas de calor e retenção pluvial com percepção cidadã de encantamento, protegendo o posicionamento no pilar Meio Ambiente (45º).',
      aplicacaoPratica:
        'Publicar inventário arbóreo georreferenciado, priorizar corredores verdes em bairros com menor índice de área verde por habitante e acompanhar indicadores de resiliência ISO 37123.',
    },
    {
      id: 'pb-licenciamento-digital',
      titulo: 'Licenciamento Digital & Fiscalização por Risco',
      indicadorAfetado: 'Licenciamento ambiental (agilidade) · Conformidade i-Amb (IEGM)',
      visaoAcademica:
        'A regulação responsiva baseada em matriz de risco concentra o corpo técnico em empreendimentos de alto impacto e automatiza atividades de baixo risco, reduzindo filas e insegurança jurídica.',
      aplicacaoPratica:
        'Instituir trilha digital 100% rastreável com SLA por porte/potencial poluidor, autodeclaração auditável para baixo risco e checklist contínuo de aderência ao questionário i-Amb do TCE-SC.',
    },
  ] as readonly EixoPlaybookSama[],
  okrsPactuacao: [
    {
      id: 'sama-okr-1-cegueira',
      codigo: 'OKR 1',
      titulo: 'Sair da Cegueira Operacional da Pasta SAMA',
      indicadorVinculado:
        'Coleta de resíduos sólidos (Q1 · Score 100) + Áreas verdes e GEE (Q2) + i-Amb (IEGM)',
      quadranteOrigem: 'Q1',
      scoreAlavancagem: 100,
      indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
      alertaClpPilar: 'Saneamento (234º)',
      objetivo:
        'Eliminar a cegueira operacional da SAMA (hoje 17/17 indicadores sem painel), colocando em produção o monitoramento contínuo dos 5 indicadores ambientais de maior peso nos rankings.',
      krs: [
        'KR1: Publicar no Joinville 360 (FEPESE) painéis mensais auditáveis para os 5 indicadores prioritários da SAMA (resíduos sólidos, reciclagem/orgânicos, áreas verdes, emissões CO₂e e SLA de licenciamento).',
        'KR2: Emitir boletim nominal trimestral de aderência municipal ao i-Amb (TCE-SC) com 100% dos quesitos documentais verificados antes da janela oficial de coleta.',
      ],
    },
    {
      id: 'sama-okr-2-residuos',
      codigo: 'OKR 2',
      titulo: 'Acelerar Reciclagem, Compostagem e Combate ao Descarte Irregular',
      indicadorVinculado:
        'Coleta regular de resíduos sólidos e Destinação / Reciclagem & Orgânicos (Q1 · CLP Saneamento 234º)',
      quadranteOrigem: 'Q1',
      scoreAlavancagem: 95,
      indicesImpactados: ['CLP 2025', 'CSC 2026', 'IPS 2026', 'IDGM 2024'],
      alertaClpPilar: 'Saneamento (234º)',
      objetivo:
        'Reduzir o descarte irregular e elevar a taxa de recuperação de recicláveis e orgânicos nos bairros prioritários, destravando o pilar Saneamento no CLP (234º).',
      krs: [
        'KR1: Ampliar a cobertura de ecopontos monitorados e reduzir em 30% os pontos crônicos de descarte irregular mapeados com apoio da Ouvidoria 156.',
        'KR2: Elevar em +4 pontos percentuais a taxa de recuperação de resíduos recicláveis e implantar rota piloto de compostagem de orgânicos em grandes geradores.',
      ],
    },
  ] as readonly OkrSamaPactuacao[],
} as const;
