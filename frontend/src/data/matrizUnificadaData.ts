import planilhasSnapshot from './planilhasIndicesSnapshot.json';
import {
  CSC_INDICADORES_2026,
  type CscIndicador2026,
  type FonteNormalizada,
} from './cscRankingData';

export interface MatrizIndicadorIpsRef {
  codigo: string;
  nome: string;
  componente: string;
  dimensao: string;
  valorJoinville2026: number | null;
  unidade: string;
}

export interface MatrizDimensaoIegmRef {
  codigo: string;
  nome: string;
  notaSc2024: number | null;
  faixaSc2024: string | null;
}

export interface MatrizIndicadorCscRef {
  numero: number;
  id: string;
  nome: string;
  eixo: string;
  codigoIso: string | null;
  fonteOficial: string;
}

export interface MatrizUnificadaTema {
  temaId: string;
  temaNome: string;
  macroArea: string;
  fonteNormalizada: FonteNormalizada;
  fontesSecundarias: FonteNormalizada[];
  pastaPrincipal: string;
  pastasCorresponsaveis: string[];
  ips: MatrizIndicadorIpsRef[];
  iegm: MatrizDimensaoIegmRef[];
  csc: MatrizIndicadorCscRef[];
  qtdIndices: 1 | 2 | 3;
  qtdIndicadoresBrutos: number;
  alavancagemNota: string;
}

export interface FonteResumo {
  fonte: FonteNormalizada;
  totalTemas: number;
  temasMultiIndice: number;
  qtdIps: number;
  qtdIegm: number;
  qtdCsc: number;
  totalBruto: number;
}

export interface PastaMatrizResumo {
  pasta: string;
  temasPrincipais: number;
  temasCorresponsavel: number;
  temasMultiIndice: number;
  totalIndicadoresBrutos: number;
}

export interface MatrizUnificadaResumo {
  totalBruto: number;
  totalIpsAtivos2026: number;
  totalIegmDimensoes: number;
  totalCsc2026: number;
  totalTemasUnicos: number;
  reducaoColetaPct: number;
  temasEm3Indices: number;
  temasEm2Indices: number;
  temasEm2OuMais: number;
  temasExclusivos1Indice: number;
  temas: MatrizUnificadaTema[];
  fontesResumo: FonteResumo[];
  pastasResumo: PastaMatrizResumo[];
}

interface TemaMeta {
  nome: string;
  macroArea: string;
  fontePrimaria: FonteNormalizada;
  pastaPrincipal: string;
  pastasCorresponsaveis: string[];
  alavancagemNota: string;
}

const TEMA_METADADOS: Record<string, TemaMeta> = {
  // === TEMAS EM 3 ÍNDICES (IPS + IEGM + CSC) ===
  abastecimento_agua_potavel: {
    nome: 'Abastecimento de Água Potável e Consumo Doméstico',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'SINISA',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: ['SAMA', 'SEINFRA'],
    alavancagemNota: 'O SINISA abastece CSC (2 ind.) e um dos dois do IPS e sustenta i-Amb do IEGM. O outro do IPS vem do Cadastro Único.',
  },
  esgotamento_sanitario_tratamento: {
    nome: 'Coleta, Tratamento de Esgoto e Separação Pluvial',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'SINISA',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: ['SAMA', 'SEINFRA'],
    alavancagemNota: 'Maior gargalo de Joinville no CSC 2024 (Meio Ambiente) com reflexo simultâneo em IPS e i-Amb.',
  },
  residuos_solidos_coleta_reciclagem: {
    nome: 'Coleta Regular, Reciclagem Urbana e Plásticos',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'SINISA',
    pastaPrincipal: 'SAMA',
    pastasCorresponsaveis: ['SEINFRA'],
    alavancagemNota: '4 indicadores do SINISA no CSC + IPS Domicílios com Coleta + eixo i-Amb do IEGM.',
  },
  imunizacao_cobertura_vacinal: {
    nome: 'Cobertura Vacinal e Imunização da População',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'Ministério da Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    alavancagemNota: 'Base SI-PNI / Ministério da Saúde impacta IPS, CSC (ISO 37123) e dimensão i-Saúde do IEGM.',
  },
  mortalidade_infantil_materna: {
    nome: 'Mortalidade Infantil (<5 anos) e Atenção Primária',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['CAJ'],
    alavancagemNota: 'DataSUS (SIM/SINASC/SIH) alimenta mortalidade infantil e CSAP no IPS, CSC e i-Saúde.',
  },
  qualidade_educacao_ideb: {
    nome: 'Qualidade da Aprendizagem (Ideb e Enem)',
    macroArea: 'Educação e Conhecimento',
    fontePrimaria: 'Censo Escolar INEP',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: ['SITEC'],
    alavancagemNota: 'INEP/Saeb sustenta Ideb no IPS e CSC além de compor avaliação pedagógica do i-Educ.',
  },
  acesso_permanencia_educacao_basica: {
    nome: 'Matrícula, Abandono, Evasão e Fluxo Escolar',
    macroArea: 'Educação e Conhecimento',
    fontePrimaria: 'Censo Escolar INEP',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: ['SAS'],
    alavancagemNota: 'Censo Escolar INEP cobre matrícula universal (CSC), abandono/evasão (IPS) e i-Educ.',
  },
  riscos_desastres_naturais: {
    nome: 'Exposição, Perdas e Vulnerabilidade a Desastres Naturais',
    macroArea: 'Resiliência e Defesa Civil',
    fontePrimaria: 'MDR / Defesa Civil',
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAMA', 'SEINFRA', 'SEPUR'],
    alavancagemNota: 'Conecta Atlas Digital de Desastres (CSC), IVCM/Focos (IPS) e dimensão i-Cidade do IEGM.',
  },
  areas_verdes_parques_urbanos: {
    nome: 'Áreas Verdes Urbanas, Parques e Permeabilidade',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'MapBiomas',
    pastaPrincipal: 'SAMA',
    pastasCorresponsaveis: ['SEPUR', 'SEINFRA'],
    alavancagemNota: 'MapBiomas alimenta áreas verdes e permeabilidade no CSC e IPS, reforçando i-Amb.',
  },
  conservacao_vegetacao_protecao: {
    nome: 'Proteção Natural e Supressão de Vegetação',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'MapBiomas',
    pastaPrincipal: 'SAMA',
    pastasCorresponsaveis: ['SEPUR'],
    alavancagemNota: 'Monitoramento territorial MapBiomas cruza proteção natural (CSC), supressão (IPS) e i-Amb.',
  },
  conectividade_movel_5g: {
    nome: 'Cobertura Móvel (4G/5G), Telefonia e Zonas Brancas',
    macroArea: 'Conectividade e Inovação',
    fontePrimaria: 'Anatel',
    pastaPrincipal: 'SITEC',
    pastasCorresponsaveis: ['SEPUR', 'SDE'],
    alavancagemNota: 'Base única da Anatel cobre 3 indicadores do CSC, 3 do IPS e maturidade digital (i-GovTI).',
  },
  conectividade_banda_larga: {
    nome: 'Acesso e Densidade de Banda Larga Fixa',
    macroArea: 'Conectividade e Inovação',
    fontePrimaria: 'Anatel',
    pastaPrincipal: 'SITEC',
    pastasCorresponsaveis: ['SDE'],
    alavancagemNota: 'Dados mensais da Anatel servem diretamente IPS, CSC (ISO 37120 18.1) e i-GovTI.',
  },

  // === TEMAS EM 2 ÍNDICES ===
  perdas_agua_distribuicao: {
    nome: 'Perdas de Água na Distribuição (Água Não Faturada)',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'SINISA',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: ['SEINFRA'],
    alavancagemNota: 'Indicador idêntico (SINISA) presente no IPS 2026 e no CSC 2026 (ISO 37120 23.7).',
  },
  emissoes_gee_clima: {
    nome: 'Emissões de Gases de Efeito Estufa (CO₂e per capita)',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'SEEG',
    pastaPrincipal: 'SAMA',
    pastasCorresponsaveis: ['SEINFRA', 'DETRANS'],
    alavancagemNota: 'Fonte idêntica (SEEG Municípios) exigida simultaneamente pelo IPS e pelo CSC.',
  },
  seguranca_viaria_transito: {
    nome: 'Mortes em Acidentes de Transporte / Trânsito',
    macroArea: 'Mobilidade e Segurança',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'DETRANS',
    pastasCorresponsaveis: ['SEPROT', 'SES'],
    alavancagemNota: 'Mesmo recorte DataSUS/SIM utilizado no IPS 2026 e no CSC 2026 (ISO 37120 19.5).',
  },
  violencia_letal_homicidios: {
    nome: 'Taxa de Homicídios e Violência Letal',
    macroArea: 'Mobilidade e Segurança',
    fontePrimaria: 'IPEA / Atlas da Violência',
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
    alavancagemNota: 'Sobreposição direta entre IPS (homicídios/jovens) e CSC (ISO 37120 15.5).',
  },
  violencia_genero_feminicidio: {
    nome: 'Feminicídios e Violência contra Mulheres',
    macroArea: 'Mobilidade e Segurança',
    fontePrimaria: 'IPEA / Atlas da Violência',
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
    alavancagemNota: 'Cruzamento direto entre IPS (assassinatos/violência contra mulheres) e CSC (feminicídios).',
  },
  saude_mental_suicidio: {
    nome: 'Taxa de Suicídio e Saúde Mental',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SAS'],
    alavancagemNota: 'Indicador idêntico no DataSUS presente no IPS 2026 e no CSC 2026 (ISO 37120 11.6).',
  },
  seguranca_alimentar_nutricao: {
    nome: 'Subnutrição e Risco de Insegurança Alimentar',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'Ministério da Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SAS'],
    alavancagemNota: 'Triagem alimentar (TRIA/SISVAN) conecta subnutrição (IPS) e insegurança alimentar (CSC).',
  },
  populacao_situacao_rua: {
    nome: 'População e Famílias em Situação de Rua',
    macroArea: 'Inclusão e Assistência Social',
    fontePrimaria: 'CadÚnico / MDS',
    pastaPrincipal: 'SAS',
    pastasCorresponsaveis: ['SEHAB'],
    alavancagemNota: 'Sobreposição direta entre IPS (famílias em situação de rua) e CSC (ISO 37120 12.3).',
  },
  protecao_social_cadunico: {
    nome: 'Vulnerabilidade Social, CadÚnico e Orçamento Assistencial',
    macroArea: 'Inclusão e Assistência Social',
    fontePrimaria: 'CadÚnico / MDS',
    pastaPrincipal: 'SAS',
    pastasCorresponsaveis: ['SEFAZ', 'SITEC'],
    alavancagemNota: 'Base CadÚnico/MDS conecta IVCAD (IPS) e Atualização Cadastral + orçamento social (CSC).',
  },
  representatividade_politica_genero: {
    nome: 'Paridade de Gênero na Representação Política Local',
    macroArea: 'Governança e Cidadania',
    fontePrimaria: 'TSE',
    pastaPrincipal: 'SEGOV',
    pastasCorresponsaveis: ['GAP'],
    alavancagemNota: 'Dados eleitorais do TSE alimentam Paridade na Câmara (IPS) e Mulheres Eleitas (CSC).',
  },
  capital_humano_tic_pd: {
    nome: 'Empregos Qualificados em TIC, P&D e Ensino Superior',
    macroArea: 'Economia e Inovação',
    fontePrimaria: 'RAIS / CAGED',
    pastaPrincipal: 'SITEC',
    pastasCorresponsaveis: ['SDE', 'SED'],
    alavancagemNota: 'Extração única da RAIS alimenta empregados com superior (IPS) e setores TIC/P&D (CSC).',
  },
  gestao_fiscal_investimento_publico: {
    nome: 'Capacidade de Pagamento (CAPAG) e Despesas de Capital',
    macroArea: 'Governança e Finanças',
    fontePrimaria: 'Siconfi / Tesouro Nacional',
    pastaPrincipal: 'SEFAZ',
    pastasCorresponsaveis: ['SAP', 'CGM'],
    alavancagemNota: 'Tesouro Nacional/Siconfi conecta CAPAG e investimentos (CSC) com a dimensão i-Fiscal (IEGM).',
  },
  planejamento_obras_governanca: {
    nome: 'Planejamento Municipal, Obras Públicas e IFDM',
    macroArea: 'Governança e Finanças',
    fontePrimaria: 'TCE-SC / IRB',
    pastaPrincipal: 'SAP',
    pastasCorresponsaveis: ['SEINFRA', 'SEPUR', 'CGM'],
    alavancagemNota: 'Une dimensão i-Plan (IEGM) aos indicadores de obras OGU/FGTS e IFDM do CSC.',
  },
  saude_digital_prontuario_ti: {
    nome: 'Prontuário Eletrônico e Transformação Digital em Saúde',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'Ministério da Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SITEC'],
    alavancagemNota: 'Prontuário eletrônico (CSC) cruza diretamente com i-Saúde e i-GovTI no IEGM.',
  },
  conectividade_tecnologia_escolar: {
    nome: 'Dispositivos Digitais e Banda Larga nas Escolas',
    macroArea: 'Educação e Conhecimento',
    fontePrimaria: 'Censo Escolar INEP',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: ['SITEC'],
    alavancagemNota: 'Infraestrutura digital escolar no Censo INEP (CSC) e quesitos de i-Educ / i-GovTI.',
  },
  educacao_infantil_creche: {
    nome: 'Vagas e Cobertura em Educação Infantil / Creches',
    macroArea: 'Educação e Conhecimento',
    fontePrimaria: 'Censo Escolar INEP',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: ['SAS', 'SEPUR'],
    alavancagemNota: 'Censo Escolar INEP (CSC ISO 37125) e eixo estruturante do i-Educ (IEGM).',
  },
  estrutura_docente_turmas: {
    nome: 'Relação Aluno/Professor e Média de Alunos por Turma',
    macroArea: 'Educação e Conhecimento',
    fontePrimaria: 'Censo Escolar INEP',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: ['SGP'],
    alavancagemNota: 'Indicadores de rede no Censo INEP (CSC) alinhados ao acompanhamento do i-Educ.',
  },
  capacidade_assistencial_saude: {
    nome: 'Leitos Hospitalares, Médicos e Equipe de Enfermagem',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SGP'],
    alavancagemNota: 'CNES/DataSUS (3 indicadores CSC) diretamente monitorado pela rede SUS no i-Saúde.',
  },
  drenagem_inundacoes_urbanas: {
    nome: 'Drenagem Pluvial e Propriedades Residenciais Inundadas',
    macroArea: 'Resiliência e Defesa Civil',
    fontePrimaria: 'SINISA',
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SEINFRA', 'SEPUR'],
    alavancagemNota: 'SINISA drenagem (CSC) conecta-se ao gerenciamento de risco urbano do i-Cidade (IEGM).',
  },
  orcamento_defesa_civil_contingencia: {
    nome: 'Orçamento de Emergências e Fundos de Reserva para Desastres',
    macroArea: 'Resiliência e Defesa Civil',
    fontePrimaria: 'Siconfi / Tesouro Nacional',
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SEFAZ', 'SAP'],
    alavancagemNota: 'Siconfi/RREO (CSC ISO 37123) alinha-se ao planejamento de Defesa Civil do i-Cidade.',
  },
  monitoramento_ambiental_clima: {
    nome: 'Qualidade do Ar e Orçamento em Infraestrutura Verde/Azul',
    macroArea: 'Saneamento e Meio Ambiente',
    fontePrimaria: 'Siconfi / Tesouro Nacional',
    pastaPrincipal: 'SAMA',
    pastasCorresponsaveis: ['SEFAZ', 'SITEC'],
    alavancagemNota: 'Gestão ambiental (CSC) reflete diretamente nos quesitos de i-Amb (IEGM).',
  },

  // === TEMAS EXCLUSIVOS DE 1 ÍNDICE ===
  pib_per_capita: {
    nome: 'Produto da Cidade per Capita (PIB Municipal)',
    macroArea: 'Economia e Inovação',
    fontePrimaria: 'IBGE',
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SEFAZ'],
    alavancagemNota: 'Exclusivo do CSC 2026 (também exibido como coluna contextual no IPS, fora da nota).',
  },
  mercado_trabalho_diversificacao: {
    nome: 'Concentração Setorial de Empregos',
    macroArea: 'Economia e Inovação',
    fontePrimaria: 'RAIS / CAGED',
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SEFAZ'],
    alavancagemNota: 'Indicador de resiliência econômica (ISO 37123 5.5) exclusivo do CSC 2026.',
  },
  emprego_renda_formal: {
    nome: 'Crescimento de Empregos e Renda Média Formal',
    macroArea: 'Economia e Inovação',
    fontePrimaria: 'RAIS / CAGED',
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SEFAZ'],
    alavancagemNota: 'Dinamismo econômico do CSC 2026 (CAGED/RAIS).',
  },
  ambiente_negocios_empresas: {
    nome: 'Crescimento Empresarial e Tempo de Abertura de Empresas',
    macroArea: 'Economia e Inovação',
    fontePrimaria: 'Outros',
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SEFAZ', 'SITEC'],
    alavancagemNota: 'Mapa de Empresas (RedeSim) — ação direta de competitividade no CSC.',
  },
  ecossistema_inovacao_startups: {
    nome: 'Startups e Crescimento da Economia Criativa',
    macroArea: 'Economia e Inovação',
    fontePrimaria: 'Outros',
    pastaPrincipal: 'SITEC',
    pastasCorresponsaveis: ['SDE', 'SECULT'],
    alavancagemNota: 'Exclusivo do eixo Inovação e Empreendedorismo do CSC 2026.',
  },
  energia_eletrica_eficiencia: {
    nome: 'Consumo Energético per Capita e Geração Descentralizada',
    macroArea: 'Infraestrutura e Energia',
    fontePrimaria: 'ANEEL',
    pastaPrincipal: 'SEINFRA',
    pastasCorresponsaveis: ['SAMA'],
    alavancagemNota: 'Base ANEEL exclusiva do eixo Energia do CSC 2026.',
  },
  mobilidade_eletromobilidade_frota: {
    nome: 'Veículos de Baixa Emissão, Carregadores VE e Frota Privada',
    macroArea: 'Mobilidade e Segurança',
    fontePrimaria: 'Senatran',
    pastaPrincipal: 'DETRANS',
    pastasCorresponsaveis: ['SEINFRA', 'SAMA'],
    alavancagemNota: 'Base Senatran/Carregados exclusiva do CSC 2026.',
  },
  infraestrutura_urbana_habitacao: {
    nome: 'Despesas com Serviços Urbanos e Qualidade Habitacional',
    macroArea: 'Habitação e Urbanismo',
    fontePrimaria: 'CadÚnico / MDS',
    pastaPrincipal: 'SEHAB',
    pastasCorresponsaveis: ['SEINFRA', 'SEFAZ'],
    alavancagemNota: 'Moradia das famílias do Cadastro Único (IPS) e ativos urbanos (Siconfi no CSC).',
  },
  acessibilidade_inclusao_pcd: {
    nome: 'Acessibilidade PcD em Escolas e Tecnologias Assistivas',
    macroArea: 'Inclusão e Assistência Social',
    fontePrimaria: 'Censo Escolar INEP',
    pastaPrincipal: 'SAS',
    pastasCorresponsaveis: ['SED', 'SEINFRA'],
    alavancagemNota: 'Exclusivo do eixo População e Condições Sociais (ISO 37122) do CSC 2026.',
  },
  agricultura_urbana_alimentar: {
    nome: 'Área e Orçamento de Agricultura Local / Urbana',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'MapBiomas',
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SAMA', 'SEFAZ'],
    alavancagemNota: 'Exclusivo do CSC 2026 (MapBiomas + Siconfi Função 20).',
  },
  participacao_civica_governanca: {
    nome: 'Participação Eleitoral nas Eleições Municipais',
    macroArea: 'Governança e Cidadania',
    fontePrimaria: 'TSE',
    pastaPrincipal: 'SEGOV',
    pastasCorresponsaveis: ['SECOM'],
    alavancagemNota: 'Indicador ISO 37120 10.4 (TSE) exclusivo do CSC 2026.',
  },
  longevidade_doencas_cronicas: {
    nome: 'Expectativa de Vida, DCNT, Obesidade e Ultraprocessados',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    alavancagemNota: 'Bloco epidemiológico e nutricional (DataSUS/SISVAN) exclusivo do IPS Brasil.',
  },
  gravidez_adolescencia: {
    nome: 'Gravidez na Adolescência (<19 anos)',
    macroArea: 'Saúde e Bem-Estar',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SAS', 'SED'],
    alavancagemNota: 'Base SINASC/DataSUS exclusiva do IPS Brasil.',
  },
  direitos_justica_processos: {
    nome: 'Acesso à Justiça, Processos e Direitos Humanos',
    macroArea: 'Governança e Cidadania',
    fontePrimaria: 'Outros',
    pastaPrincipal: 'PGM',
    pastasCorresponsaveis: ['SAS', 'IPREVILLE'],
    alavancagemNota: 'Indicadores CNJ/MUNIC de direitos individuais exclusivos do IPS Brasil.',
  },
  cultura_lazer_esporte: {
    nome: 'Acesso à Cultura, Lazer e Esporte',
    macroArea: 'Inclusão e Assistência Social',
    fontePrimaria: 'IBGE',
    pastaPrincipal: 'SECULT',
    pastasCorresponsaveis: ['SESPORTE'],
    alavancagemNota: 'Indicador MUNIC/IBGE exclusivo do IPS Brasil.',
  },
  inclusao_racial_minorias: {
    nome: 'Paridade Racial e Proteção a Negros e Indígenas',
    macroArea: 'Inclusão e Assistência Social',
    fontePrimaria: 'DataSUS',
    pastaPrincipal: 'SAS',
    pastasCorresponsaveis: ['SEGOV'],
    alavancagemNota: 'Bloco de inclusão racial/minorias (SINAN/TSE) exclusivo do IPS Brasil.',
  },
};

// Mapeamento explícito e completo de TODOS os 57 indicadores ativos do IPS Brasil 2026
const IPS_CODIGO_PARA_TEMA: Record<string, { temaId: string; fonte: FonteNormalizada }> = {
  cobertura_vacinal_polio: { temaId: 'imunizacao_cobertura_vacinal', fonte: 'Ministério da Saúde' },
  hospitalizacoes_csap: { temaId: 'mortalidade_infantil_materna', fonte: 'DataSUS' },
  mortalidade_csap: { temaId: 'mortalidade_infantil_materna', fonte: 'DataSUS' },
  mortalidade_infantil_5_anos: { temaId: 'mortalidade_infantil_materna', fonte: 'DataSUS' },
  subnutricao: { temaId: 'seguranca_alimentar_nutricao', fonte: 'Ministério da Saúde' },
  abastecimento_agua_rede: { temaId: 'abastecimento_agua_potavel', fonte: 'CadÚnico / MDS' },
  esgotamento_sanitario_adequado: { temaId: 'esgotamento_sanitario_tratamento', fonte: 'CadÚnico / MDS' },
  indice_abastecimento_agua: { temaId: 'abastecimento_agua_potavel', fonte: 'SINISA' },
  perdas_agua_distribuicao: { temaId: 'perdas_agua_distribuicao', fonte: 'SINISA' },
  coleta_residuos_adequada: { temaId: 'residuos_solidos_coleta_reciclagem', fonte: 'CadÚnico / MDS' },
  iluminacao_eletrica_adequada: { temaId: 'infraestrutura_urbana_habitacao', fonte: 'CadÚnico / MDS' },
  paredes_adequadas: { temaId: 'infraestrutura_urbana_habitacao', fonte: 'CadÚnico / MDS' },
  piso_adequado: { temaId: 'infraestrutura_urbana_habitacao', fonte: 'CadÚnico / MDS' },
  assassinatos_jovens: { temaId: 'violencia_letal_homicidios', fonte: 'DataSUS' },
  assassinatos_mulheres: { temaId: 'violencia_genero_feminicidio', fonte: 'DataSUS' },
  homicidios: { temaId: 'violencia_letal_homicidios', fonte: 'DataSUS' },
  mortes_acidente_transporte: { temaId: 'seguranca_viaria_transito', fonte: 'DataSUS' },
  abandono_ensino_fundamental: { temaId: 'acesso_permanencia_educacao_basica', fonte: 'Censo Escolar INEP' },
  abandono_ensino_medio: { temaId: 'acesso_permanencia_educacao_basica', fonte: 'Censo Escolar INEP' },
  distorcao_idade_serie_em: { temaId: 'acesso_permanencia_educacao_basica', fonte: 'Censo Escolar INEP' },
  evasao_ensino_medio: { temaId: 'acesso_permanencia_educacao_basica', fonte: 'Censo Escolar INEP' },
  ideb_ensino_fundamental: { temaId: 'qualidade_educacao_ideb', fonte: 'Censo Escolar INEP' },
  reprovacao_ensino_medio: { temaId: 'acesso_permanencia_educacao_basica', fonte: 'Censo Escolar INEP' },
  cobertura_internet_movel: { temaId: 'conectividade_movel_5g', fonte: 'Anatel' },
  densidade_banda_larga_fixa: { temaId: 'conectividade_banda_larga', fonte: 'Anatel' },
  densidade_telefonia_movel: { temaId: 'conectividade_movel_5g', fonte: 'Anatel' },
  qualidade_internet_movel: { temaId: 'conectividade_movel_5g', fonte: 'Anatel' },
  consumo_ultraprocessados: { temaId: 'longevidade_doencas_cronicas', fonte: 'Ministério da Saúde' },
  expectativa_vida: { temaId: 'longevidade_doencas_cronicas', fonte: 'IBGE' },
  mortalidade_15_50: { temaId: 'longevidade_doencas_cronicas', fonte: 'DataSUS' },
  mortalidade_dcnt: { temaId: 'longevidade_doencas_cronicas', fonte: 'DataSUS' },
  obesidade: { temaId: 'longevidade_doencas_cronicas', fonte: 'Ministério da Saúde' },
  suicidios: { temaId: 'saude_mental_suicidio', fonte: 'DataSUS' },
  areas_verdes_urbanas: { temaId: 'areas_verdes_parques_urbanos', fonte: 'MapBiomas' },
  emissoes_co2e_hab: { temaId: 'emissoes_gee_clima', fonte: 'SEEG' },
  focos_calor: { temaId: 'riscos_desastres_naturais', fonte: 'Outros' },
  ivcm: { temaId: 'riscos_desastres_naturais', fonte: 'Outros' },
  supressao_vegetacao: { temaId: 'conservacao_vegetacao_protecao', fonte: 'MapBiomas' },
  acesso_programas_dh: { temaId: 'direitos_justica_processos', fonte: 'IBGE' },
  acoes_direitos_minorias: { temaId: 'direitos_justica_processos', fonte: 'IBGE' },
  atendimento_demanda_justica: { temaId: 'direitos_justica_processos', fonte: 'Outros' },
  resposta_processos_previdenciarios: { temaId: 'direitos_justica_processos', fonte: 'Outros' },
  resposta_processos_familiares: { temaId: 'direitos_justica_processos', fonte: 'Outros' },
  congestionamento_processos: { temaId: 'direitos_justica_processos', fonte: 'Outros' },
  acesso_cultura_lazer_esporte: { temaId: 'cultura_lazer_esporte', fonte: 'IBGE' },
  gravidez_adolescencia: { temaId: 'gravidez_adolescencia', fonte: 'DataSUS' },
  ivcad: { temaId: 'protecao_social_cadunico', fonte: 'CadÚnico / MDS' },
  pracas_parques_urbanos: { temaId: 'areas_verdes_parques_urbanos', fonte: 'MapBiomas' },
  familias_situacao_rua: { temaId: 'populacao_situacao_rua', fonte: 'CadÚnico / MDS' },
  paridade_genero_camara: { temaId: 'representatividade_politica_genero', fonte: 'TSE' },
  paridade_negros_camara: { temaId: 'inclusao_racial_minorias', fonte: 'TSE' },
  violencia_indigenas: { temaId: 'inclusao_racial_minorias', fonte: 'DataSUS' },
  violencia_mulheres: { temaId: 'violencia_genero_feminicidio', fonte: 'DataSUS' },
  violencia_negros: { temaId: 'inclusao_racial_minorias', fonte: 'DataSUS' },
  empregados_ensino_superior: { temaId: 'capital_humano_tic_pd', fonte: 'RAIS / CAGED' },
  mulheres_empregadas_ensino_superior: { temaId: 'capital_humano_tic_pd', fonte: 'RAIS / CAGED' },
  nota_enem: { temaId: 'qualidade_educacao_ideb', fonte: 'Censo Escolar INEP' },
};

// Mapeamento das 7 dimensões oficiais do IEGM (TCE-SC / IRB) aos temas canônicos onde incidem
const IEGM_DIMENSAO_PARA_TEMAS: Record<string, string[]> = {
  'i-Amb': [
    'abastecimento_agua_potavel',
    'esgotamento_sanitario_tratamento',
    'residuos_solidos_coleta_reciclagem',
    'areas_verdes_parques_urbanos',
    'conservacao_vegetacao_protecao',
    'monitoramento_ambiental_clima',
  ],
  'i-Cidade': [
    'riscos_desastres_naturais',
    'drenagem_inundacoes_urbanas',
    'orcamento_defesa_civil_contingencia',
  ],
  'i-Educ': [
    'qualidade_educacao_ideb',
    'acesso_permanencia_educacao_basica',
    'conectividade_tecnologia_escolar',
    'educacao_infantil_creche',
    'estrutura_docente_turmas',
  ],
  'i-Fiscal': ['gestao_fiscal_investimento_publico'],
  'i-GovTI': ['conectividade_movel_5g', 'conectividade_banda_larga', 'saude_digital_prontuario_ti'],
  'i-Saúde': [
    'imunizacao_cobertura_vacinal',
    'mortalidade_infantil_materna',
    'capacidade_assistencial_saude',
    'saude_digital_prontuario_ti',
  ],
  'i-Plan': ['planejamento_obras_governanca'],
};

interface SnapshotIpsIndicador {
  codigo: string;
  nome: string;
  dimensao: string;
  componente: string;
  unidade: string;
  ativo_2026: boolean;
  valor_atual: number | null;
}

interface SnapshotIegmDimensao {
  codigo: string;
  nome: string;
  nota_2024?: number | null;
  faixa_2024?: string | null;
}

function construirMatrizUnificada(): MatrizUnificadaResumo {
  const ips2026Indicadores = (
    planilhasSnapshot.ips.resumos_por_ano['2026'].indicadores as SnapshotIpsIndicador[]
  ).filter((item) => item.ativo_2026);

  const iegmDimensoes = planilhasSnapshot.iegm.sc_dimensoes_2023_2024 as SnapshotIegmDimensao[];

  const mapaTemas = new Map<
    string,
    {
      ips: MatrizIndicadorIpsRef[];
      iegm: MatrizDimensaoIegmRef[];
      csc: MatrizIndicadorCscRef[];
      fontes: Set<FonteNormalizada>;
    }
  >();

  const garantirTema = (temaId: string) => {
    let bucket = mapaTemas.get(temaId);
    if (!bucket) {
      bucket = { ips: [], iegm: [], csc: [], fontes: new Set<FonteNormalizada>() };
      mapaTemas.set(temaId, bucket);
    }
    return bucket;
  };

  // 1. Inserir todos os 57 indicadores ativos do IPS Brasil 2026
  for (const ind of ips2026Indicadores) {
    const mapInfo = IPS_CODIGO_PARA_TEMA[ind.codigo] ?? {
      temaId: 'direitos_justica_processos',
      fonte: 'Outros' as FonteNormalizada,
    };
    const bucket = garantirTema(mapInfo.temaId);
    bucket.ips.push({
      codigo: ind.codigo,
      nome: ind.nome,
      componente: ind.componente,
      dimensao: ind.dimensao,
      valorJoinville2026: ind.valor_atual,
      unidade: ind.unidade,
    });
    bucket.fontes.add(mapInfo.fonte);
  }

  // 2. Inserir todos os 75 indicadores oficiais do CSC 2026
  for (const csc of CSC_INDICADORES_2026 as CscIndicador2026[]) {
    const bucket = garantirTema(csc.temaCanonicoId);
    bucket.csc.push({
      numero: csc.numero,
      id: csc.id,
      nome: csc.nome,
      eixo: csc.eixo,
      codigoIso: csc.codigoIso,
      fonteOficial: csc.fonteOficial,
    });
    bucket.fontes.add(csc.fonteNormalizada);
  }

  // 3. Vincular as 7 dimensões oficiais do IEGM
  for (const dim of iegmDimensoes) {
    const temasDestino = IEGM_DIMENSAO_PARA_TEMAS[dim.codigo] ?? [];
    for (const temaId of temasDestino) {
      const bucket = garantirTema(temaId);
      bucket.iegm.push({
        codigo: dim.codigo,
        nome: dim.nome,
        notaSc2024: dim.nota_2024 ?? null,
        faixaSc2024: dim.faixa_2024 ?? null,
      });
      bucket.fontes.add('TCE-SC / IRB');
    }
  }

  const temas: MatrizUnificadaTema[] = Array.from(mapaTemas.entries())
    .map(([temaId, bucket]) => {
      const meta = TEMA_METADADOS[temaId] ?? {
        nome: temaId,
        macroArea: 'Outros',
        fontePrimaria: 'Outros' as FonteNormalizada,
        pastaPrincipal: 'SAP',
        pastasCorresponsaveis: [],
        alavancagemNota: '',
      };

      const qtdIndices = (
        (bucket.ips.length > 0 ? 1 : 0) +
        (bucket.iegm.length > 0 ? 1 : 0) +
        (bucket.csc.length > 0 ? 1 : 0)
      ) as 1 | 2 | 3;

      const fontesSecundarias = Array.from(bucket.fontes).filter((f) => f !== meta.fontePrimaria);

      return {
        temaId,
        temaNome: meta.nome,
        macroArea: meta.macroArea,
        fonteNormalizada: meta.fontePrimaria,
        fontesSecundarias,
        pastaPrincipal: meta.pastaPrincipal,
        pastasCorresponsaveis: meta.pastasCorresponsaveis,
        ips: bucket.ips,
        iegm: bucket.iegm,
        csc: bucket.csc,
        qtdIndices,
        qtdIndicadoresBrutos: bucket.ips.length + bucket.csc.length + (bucket.iegm.length > 0 ? 1 : 0),
        alavancagemNota: meta.alavancagemNota,
      };
    })
    .sort((a, b) => {
      if (b.qtdIndices !== a.qtdIndices) return b.qtdIndices - a.qtdIndices;
      if (b.qtdIndicadoresBrutos !== a.qtdIndicadoresBrutos) {
        return b.qtdIndicadoresBrutos - a.qtdIndicadoresBrutos;
      }
      return a.temaNome.localeCompare(b.temaNome, 'pt-BR');
    });

  // Agregação por Fonte Oficial Normalizada
  const fontesMap = new Map<FonteNormalizada, FonteResumo>();
  for (const t of temas) {
    const existing = fontesMap.get(t.fonteNormalizada) ?? {
      fonte: t.fonteNormalizada,
      totalTemas: 0,
      temasMultiIndice: 0,
      qtdIps: 0,
      qtdIegm: 0,
      qtdCsc: 0,
      totalBruto: 0,
    };
    existing.totalTemas += 1;
    if (t.qtdIndices >= 2) existing.temasMultiIndice += 1;
    existing.qtdIps += t.ips.length;
    existing.qtdIegm += t.iegm.length > 0 ? 1 : 0;
    existing.qtdCsc += t.csc.length;
    existing.totalBruto += t.ips.length + t.csc.length;
    fontesMap.set(t.fonteNormalizada, existing);
  }
  const fontesResumo = Array.from(fontesMap.values()).sort(
    (a, b) => b.temasMultiIndice - a.temasMultiIndice || b.totalBruto - a.totalBruto
  );

  // Agregação por Pasta Principal e Corresponsável
  const pastasMap = new Map<string, PastaMatrizResumo>();
  const getPasta = (sigla: string) => {
    let entry = pastasMap.get(sigla);
    if (!entry) {
      entry = {
        pasta: sigla,
        temasPrincipais: 0,
        temasCorresponsavel: 0,
        temasMultiIndice: 0,
        totalIndicadoresBrutos: 0,
      };
      pastasMap.set(sigla, entry);
    }
    return entry;
  };

  for (const t of temas) {
    const p = getPasta(t.pastaPrincipal);
    p.temasPrincipais += 1;
    if (t.qtdIndices >= 2) p.temasMultiIndice += 1;
    p.totalIndicadoresBrutos += t.ips.length + t.csc.length;
    for (const corr of t.pastasCorresponsaveis) {
      getPasta(corr).temasCorresponsavel += 1;
    }
  }
  const pastasResumo = Array.from(pastasMap.values()).sort(
    (a, b) => b.temasMultiIndice - a.temasMultiIndice || b.temasPrincipais - a.temasPrincipais
  );

  const totalIpsAtivos2026 = ips2026Indicadores.length; // 57
  const totalIegmDimensoes = iegmDimensoes.length; // 7
  const totalCsc2026 = CSC_INDICADORES_2026.length; // 75
  const totalBruto = totalIpsAtivos2026 + totalIegmDimensoes + totalCsc2026; // 139
  const totalTemasUnicos = temas.length;
  const reducaoColetaPct = Math.round(((totalBruto - totalTemasUnicos) / totalBruto) * 1000) / 10;

  const temasEm3Indices = temas.filter((t) => t.qtdIndices === 3).length;
  const temasEm2Indices = temas.filter((t) => t.qtdIndices === 2).length;
  const temasEm2OuMais = temasEm3Indices + temasEm2Indices;
  const temasExclusivos1Indice = temas.filter((t) => t.qtdIndices === 1).length;

  return {
    totalBruto,
    totalIpsAtivos2026,
    totalIegmDimensoes,
    totalCsc2026,
    totalTemasUnicos,
    reducaoColetaPct,
    temasEm3Indices,
    temasEm2Indices,
    temasEm2OuMais,
    temasExclusivos1Indice,
    temas,
    fontesResumo,
    pastasResumo,
  };
}

export const MATRIZ_UNIFICADA_RESUMO: MatrizUnificadaResumo = construirMatrizUnificada();
