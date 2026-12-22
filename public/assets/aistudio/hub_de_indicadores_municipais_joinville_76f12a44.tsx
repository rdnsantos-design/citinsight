import React, { useState, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Droplets,
  FileSpreadsheet,
  Gauge,
  Globe2,
  Info,
  Layers,
  Network,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  UploadCloud,
  Wand2,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

// ============================================================================
// CONFIGURAÇÃO DE DADOS CANÔNICOS E GRUPOS DE BENCHMARK
// ============================================================================

const INDICES = [
  { id: 'IPS', name: 'IPS / SPI Global', fullName: 'Índice de Progresso Social', color: '#0f766e', desc: 'Resultado social e estrutural', isGlobal: true },
  { id: 'ISO37120', name: 'ISO 37120', fullName: 'ABNT NBR ISO 37120 (WCCD)', color: '#1d4ed8', desc: 'Serviços urbanos padronizados', isGlobal: true },
  { id: 'ISO37122', name: 'ISO 37122', fullName: 'ABNT NBR ISO 37122 (WCCD)', color: '#4f46e5', desc: 'Digitalização e cidades inteligentes', isGlobal: true },
  { id: 'IGMA', name: 'IGMA', fullName: 'Instituto Aquila / Band', color: '#0369a1', desc: 'Eficiência fiscal e infraestrutura', isGlobal: false },
  { id: 'IEGM', name: 'IEGM TCE-SC', fullName: 'TCE-SC (Efetividade)', color: '#b45309', desc: 'Conformidade e i-GovTI', isGlobal: false },
  { id: 'CSC', name: 'CSC', fullName: 'Connected Smart Cities', color: '#7c3aed', desc: 'Inovação, mobilidade e tecnologia', isGlobal: false },
  { id: 'REMF', name: 'REM-F', fullName: 'Folha de S.Paulo', color: '#be123c', desc: 'Eficiência: gasto × entrega', isGlobal: false },
];

const INITIAL_INDICATORS = [
  // TORRE 1 — Núcleo de Serviços Urbanos & Bem-Estar
  {
    id: 'agua_tratada',
    name: '% Água Tratada',
    tower: 'TORRE_1',
    axis: 'Saneamento',
    unit: '%',
    min: 70,
    max: 100,
    step: 0.5,
    baseline: 96.5,
    direction: 'MAIOR_MELHOR',
    source: 'SNIS (Base Aberta)',
    secretaria: 'Sama / Águas de Joinville',
    weights: { IPS: 0.18, ISO37120: 0.14, IGMA: 0.12, IEGM: 0.08, CSC: 0.08, REMF: 0.18 },
  },
  {
    id: 'esgoto_tratado',
    name: '% Esgoto Coletado e Tratado',
    tower: 'TORRE_1',
    axis: 'Saneamento',
    unit: '%',
    min: 30,
    max: 100,
    step: 1,
    baseline: 68,
    direction: 'MAIOR_MELHOR',
    source: 'SNIS (Base Aberta)',
    secretaria: 'Sama / Águas de Joinville',
    weights: { IPS: 0.22, ISO37120: 0.18, IGMA: 0.18, IEGM: 0.14, CSC: 0.1, REMF: 0.22 },
  },
  {
    id: 'coleta_seletiva',
    name: '% Coleta Seletiva / Reciclagem',
    tower: 'TORRE_1',
    axis: 'Meio Ambiente',
    unit: '%',
    min: 5,
    max: 60,
    step: 1,
    baseline: 18,
    direction: 'MAIOR_MELHOR',
    source: 'SNIS (Base Aberta)',
    secretaria: 'Secretaria de Meio Ambiente',
    weights: { IPS: 0.08, ISO37120: 0.12, IGMA: 0.08, IEGM: 0.1, CSC: 0.07 },
  },
  {
    id: 'ideb_iniciais',
    name: 'IDEB Anos Iniciais',
    tower: 'TORRE_1',
    axis: 'Educação',
    unit: 'pts',
    min: 4.5,
    max: 8.0,
    step: 0.1,
    baseline: 6.7,
    direction: 'MAIOR_MELHOR',
    source: 'Inep (Base Aberta)',
    secretaria: 'Secretaria de Educação (SME)',
    weights: { IPS: 0.16, ISO37120: 0.14, IGMA: 0.16, IEGM: 0.15, CSC: 0.09, REMF: 0.2 },
  },
  {
    id: 'cobertura_creche',
    name: '% Cobertura de Creche (0–3 anos)',
    tower: 'TORRE_1',
    axis: 'Educação',
    unit: '%',
    min: 20,
    max: 85,
    step: 1,
    baseline: 49,
    direction: 'MAIOR_MELHOR',
    source: 'Inep / IBGE',
    secretaria: 'Secretaria de Educação (SME)',
    weights: { IPS: 0.12, ISO37120: 0.12, IGMA: 0.14, IEGM: 0.12, REMF: 0.14 },
  },
  {
    id: 'mortalidade_infantil',
    name: 'Mortalidade Infantil (p/ mil nasc. vivos)',
    tower: 'TORRE_1',
    axis: 'Saúde',
    unit: '‰',
    min: 4,
    max: 18,
    step: 0.2,
    baseline: 8.4,
    direction: 'MENOR_MELHOR',
    source: 'DataSUS (SIM/SINASC)',
    secretaria: 'Secretaria de Saúde (SMS)',
    weights: { IPS: 0.14, ISO37120: 0.12, IGMA: 0.12, REMF: 0.14 },
  },
  {
    id: 'investimento_pc',
    name: 'Investimento per capita (R$)',
    tower: 'TORRE_1',
    axis: 'Finanças',
    unit: 'R$',
    min: 200,
    max: 1800,
    step: 25,
    baseline: 850,
    direction: 'MAIOR_MELHOR',
    source: 'Siconfi / Tesouro',
    secretaria: 'Secretaria da Fazenda',
    weights: { ISO37120: 0.1, IGMA: 0.1, IEGM: 0.1, CSC: 0.08 },
  },

  // TORRE 2 — Tecnologia & Cidades Inteligentes
  {
    id: 'servicos_online',
    name: '% Serviços Públicos 100% Online',
    tower: 'TORRE_2',
    axis: 'Governo Digital',
    unit: '%',
    min: 10,
    max: 100,
    step: 1,
    baseline: 62,
    direction: 'MAIOR_MELHOR',
    source: 'Portal / Carta de Serviços',
    secretaria: 'Secretaria de Tecnologia (TI)',
    weights: { ISO37122: 0.18, CSC: 0.12, IGMA: 0.06 },
  },
  {
    id: 'protocolos_digitais',
    name: '% Protocolos Digitais',
    tower: 'TORRE_2',
    axis: 'Governo Digital',
    unit: '%',
    min: 10,
    max: 100,
    step: 1,
    baseline: 58,
    direction: 'MAIOR_MELHOR',
    source: 'CRM / Protocolo Interno',
    secretaria: 'Secretaria de Tecnologia (TI)',
    weights: { ISO37122: 0.14, CSC: 0.07 },
  },
  {
    id: 'datasets_abertos',
    name: '% Datasets Abertos (API/CSV)',
    tower: 'TORRE_2',
    axis: 'Dados & Transparência',
    unit: '%',
    min: 0,
    max: 100,
    step: 2,
    baseline: 42,
    direction: 'MAIOR_MELHOR',
    source: 'Portal de Dados Abertos',
    secretaria: 'Secretaria de Tecnologia (TI)',
    weights: { ISO37122: 0.12, CSC: 0.07, IEGM: 0.06 },
  },
  {
    id: 'led_telegestao',
    name: '% Iluminação LED / Telegestão',
    tower: 'TORRE_2',
    axis: 'IoT Urbano',
    unit: '%',
    min: 0,
    max: 100,
    step: 1,
    baseline: 48,
    direction: 'MAIOR_MELHOR',
    source: 'Concessionária / Infra',
    secretaria: 'Infraestrutura Urbana',
    weights: { ISO37122: 0.12, CSC: 0.08 },
  },
  {
    id: 'banda_larga_5g',
    name: '% Banda Larga / 4G / 5G',
    tower: 'TORRE_2',
    axis: 'Conectividade',
    unit: '%',
    min: 40,
    max: 100,
    step: 1,
    baseline: 84,
    direction: 'MAIOR_MELHOR',
    source: 'Anatel (Base Aberta)',
    secretaria: 'Secretaria de Tecnologia (TI)',
    weights: { IPS: 0.06, ISO37120: 0.08, ISO37122: 0.12, CSC: 0.1 },
  },
  {
    id: 'prontuario_eletronico',
    name: '% Prontuário Eletrônico Integrado',
    tower: 'TORRE_2',
    axis: 'Saúde Digital',
    unit: '%',
    min: 20,
    max: 100,
    step: 1,
    baseline: 74,
    direction: 'MAIOR_MELHOR',
    source: 'SMS / e-SUS',
    secretaria: 'SMS + TI',
    weights: { ISO37122: 0.1, IEGM: 0.06 },
  },
  {
    id: 'cameras_lpr',
    name: 'Câmeras Inteligentes LPR (p/ 100 mil hab.)',
    tower: 'TORRE_2',
    axis: 'Segurança Digital',
    unit: 'cam',
    min: 5,
    max: 150,
    step: 1,
    baseline: 42,
    direction: 'MAIOR_MELHOR',
    source: 'Segurança / CCO',
    secretaria: 'Proteção Civil / CCO',
    weights: { ISO37122: 0.1, CSC: 0.08 },
  },
  {
    id: 'tempo_empresas',
    name: 'Tempo Abertura Empresas (horas)',
    tower: 'TORRE_2',
    axis: 'Desburocratização',
    unit: 'h',
    min: 4,
    max: 96,
    step: 1,
    baseline: 26,
    direction: 'MENOR_MELHOR',
    source: 'RedeSIM (Gov.br)',
    secretaria: 'Desenvolvimento Econômico + TI',
    weights: { ISO37122: 0.12, IGMA: 0.08, CSC: 0.1 },
  },
];

const BENCHMARK_GROUPS = [
  {
    id: 'PARES_SC',
    label: 'Pares SC (Florianópolis, Blumenau)',
    shortLabel: 'Pares SC',
    isGlobal: false,
    cities: [
      {
        name: 'Florianópolis (SC)',
        scores: { IPS: 74.2, ISO37120: 73.1, ISO37122: 69.8, IGMA: 71.8, IEGM: 72.4, CSC: 73.9, REMF: 68.4 },
      },
      {
        name: 'Blumenau (SC)',
        scores: { IPS: 71.0, ISO37120: 69.5, ISO37122: 60.4, IGMA: 70.2, IEGM: 71.2, CSC: 65.1, REMF: 70.5 },
      },
    ],
  },
  {
    id: 'PARES_SUL',
    label: 'Pares Sul (Curitiba, Londrina, Maringá, Caxias)',
    shortLabel: 'Pares Sul',
    isGlobal: false,
    cities: [
      {
        name: 'Curitiba (PR)',
        scores: { IPS: 75.0, ISO37120: 76.2, ISO37122: 71.4, IGMA: 74.0, IEGM: 74.5, CSC: 77.2, REMF: 70.1 },
      },
      {
        name: 'Maringá (PR)',
        scores: { IPS: 73.5, ISO37120: 74.8, ISO37122: 66.5, IGMA: 75.2, IEGM: 73.8, CSC: 71.4, REMF: 73.2 },
      },
      {
        name: 'Londrina (PR)',
        scores: { IPS: 69.4, ISO37120: 68.2, ISO37122: 59.0, IGMA: 67.5, IEGM: 68.8, CSC: 64.0, REMF: 67.9 },
      },
      {
        name: 'Caxias do Sul (RS)',
        scores: { IPS: 70.8, ISO37120: 71.0, ISO37122: 62.1, IGMA: 69.0, IEGM: 70.0, CSC: 66.8, REMF: 69.5 },
      },
    ],
  },
  {
    id: 'MEDIA_NACIONAL_TOP10',
    label: 'Média Nacional / Top 10%',
    shortLabel: 'Nacional / Top 10%',
    isGlobal: false,
    cities: [
      {
        name: 'Top 10% Brasil',
        scores: { IPS: 75.8, ISO37120: 78.2, ISO37122: 74.5, IGMA: 77.0, IEGM: 78.5, CSC: 76.9, REMF: 74.4 },
      },
      {
        name: 'Média Nacional (Cidades >200k)',
        scores: { IPS: 61.5, ISO37120: 59.8, ISO37122: 51.2, IGMA: 60.4, IEGM: 62.1, CSC: 55.6, REMF: 58.9 },
      },
    ],
  },
  {
    id: 'PARES_GLOBAIS',
    label: 'Pares Globais (Bilbao, Porto, Eindhoven, Graz)',
    shortLabel: 'Pares Globais',
    isGlobal: true,
    pillarAvg: { 'Governo Digital': 86, 'Dados/APIs': 78, Conectividade: 93, Saneamento: 95, Educação: 88, Saúde: 90 },
    cities: [
      {
        name: 'Eindhoven (Holanda)',
        scores: { IPS: 88.2, ISO37120: 87.5, ISO37122: 89.4, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
      {
        name: 'Bilbao (Espanha)',
        scores: { IPS: 85.4, ISO37120: 84.8, ISO37122: 82.1, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
      {
        name: 'Graz (Áustria)',
        scores: { IPS: 86.1, ISO37120: 85.2, ISO37122: 80.5, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
      {
        name: 'Porto (Portugal)',
        scores: { IPS: 82.8, ISO37120: 81.9, ISO37122: 79.4, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
    ],
  },
  {
    id: 'REF_GLOBAL_SMART',
    label: 'Ref. Global Smart City (Tallinn, Helsinque, Zurique, Singapura)',
    shortLabel: 'Ref. Global Smart City',
    isGlobal: true,
    pillarAvg: { 'Governo Digital': 97, 'Dados/APIs': 94, Conectividade: 98, Saneamento: 99, Educação: 95, Saúde: 96 },
    cities: [
      {
        name: 'Singapura',
        scores: { IPS: 91.5, ISO37120: 94.2, ISO37122: 96.1, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
      {
        name: 'Zurique (Suíça)',
        scores: { IPS: 93.8, ISO37120: 93.0, ISO37122: 91.8, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
      {
        name: 'Helsinque (Finlândia)',
        scores: { IPS: 92.4, ISO37120: 91.5, ISO37122: 92.9, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
      {
        name: 'Tallinn (Estônia)',
        scores: { IPS: 86.9, ISO37120: 85.8, ISO37122: 95.4, IGMA: 0, IEGM: 0, CSC: 0, REMF: 0 },
      },
    ],
  },
];

// Biblioteca de templates de OKR gerados pela IA por indicador
const OKR_TEMPLATES = {
  esgoto_tratado: {
    objective: 'Acelerar a universalização da coleta e tratamento de esgoto para elevar Joinville ao Top 10% nacional em saneamento.',
    krs: [
      { label: 'Elevar % de esgoto coletado e tratado', target: 85, unit: '%' },
      { label: 'Reduzir o backlog de ligações pendentes em áreas já com rede disponível', target: 40, unit: '% redução' },
      { label: 'Concluir 100% do georreferenciamento das novas bacias sanitárias', target: 100, unit: '%' },
    ],
    kpis: ['Ligações domiciliares efetivadas / mês', '% de obra física executada vs. cronograma', 'Índice de reclamações de rede / 10 mil hab.'],
  },
  servicos_online: {
    objective: 'Transformar a experiência digital do cidadão eliminando gargalos presenciais nos serviços de maior volume.',
    krs: [
      { label: 'Ampliar % de serviços públicos 100% online na Carta de Serviços', target: 90, unit: '%' },
      { label: 'Aumentar adoção do login único Gov.br em serviços municipais', target: 85, unit: '%' },
      { label: 'Reduzir tempo médio de conclusão de solicitações digitais', target: 40, unit: '% redução' },
    ],
    kpis: ['Nº de serviços digitalizados / trimestre', 'Taxa de abandono de formulário digital', 'CSAT (nota de satisfação) dos serviços online'],
  },
  tempo_empresas: {
    objective: 'Tornar Joinville referência nacional em agilidade regulatória e ambiente de negócios 100% digital.',
    krs: [
      { label: 'Reduzir tempo médio de abertura de empresas (RedeSIM)', target: 10, unit: 'h' },
      { label: 'Automatizar 100% dos alvarás de baixo risco via regra de negócio', target: 100, unit: '%' },
    ],
    kpis: ['% de viabilidades aprovadas automaticamente', 'Fila média de análise manual (em horas)', 'NPS de empreendedores e contadores'],
  },
  prontuario_eletronico: {
    objective: 'Unificar a jornada digital do paciente integrando Atenção Primária, Especialidades e Urgência.',
    krs: [
      { label: 'Elevar cobertura de prontuário eletrônico integrado (e-SUS)', target: 95, unit: '%' },
      { label: 'Reduzir exames duplicados por falta de histórico compartilhado', target: 30, unit: '% redução' },
    ],
    kpis: ['% de UBSs com prontuário sincronizado em tempo real', 'Tempo médio de espera entre encaminhamento e agendamento', 'Disponibilidade (uptime) da rede de dados da Saúde'],
  },
  led_telegestao: {
    objective: 'Modernizar a iluminação pública com telegestão inteligente para ampliar segurança urbana e eficiência energética.',
    krs: [
      { label: 'Atingir % de parques de iluminação em LED com telegestão', target: 82, unit: '%' },
      { label: 'Reduzir consumo energético da iluminação pública', target: 35, unit: '% redução' },
    ],
    kpis: ['Pontos modernizados / mês', 'Tempo médio de reparo de lâmpada apagada (SLA)', '% de ativos monitorados no CCO'],
  },
  cameras_lpr: {
    objective: 'Expandir o cercamento eletrônico inteligente integrado ao Centro de Controle Operacional (CCO).',
    krs: [
      { label: 'Ampliar cobertura de câmeras inteligentes LPR por 100 mil hab.', target: 90, unit: 'cam' },
      { label: 'Integrar 100% dos alertas de veículos suspeitos em tempo real', target: 100, unit: '%' },
    ],
    kpis: ['Disponibilidade das câmeras (% uptime)', 'Tempo médio de resposta de despacho via CCO', 'Nº de ocorrências apoiadas por videomonitoramento'],
  },
  datasets_abertos: {
    objective: 'Consolidar a governança de dados abertos e APIs públicas para impulsionar transparência e inovação cívica.',
    krs: [
      { label: 'Publicar % dos conjuntos de dados estratégicos em API/CSV aberto', target: 82, unit: '%' },
      { label: 'Garantir atualização automática (D-1/mensal) nas bases prioritárias', target: 90, unit: '%' },
    ],
    kpis: ['Nº de novos datasets catalogados / trimestre', 'Chamadas mensais nas APIs públicas', 'Nota no Radar da Transparência (Atricon)'],
  },
};

// ============================================================================
// CONFIGURAÇÃO DA CENTRAL DE DADOS & INGESTÃO (8 BASES ABERTAS + WORKFLOW)
// ============================================================================

const INITIAL_DATA_SOURCES = [
  {
    id: 'ibge',
    name: 'IBGE (SIDRA)',
    tower: 'Torre 1 & 2 (Base)',
    indices: 'Todos os 7 índices',
    type: 'API Automática',
    frequency: 'Anual',
    status: 'Atualizado',
    lastSync: '20/12/2026 08:15',
  },
  {
    id: 'siconfi',
    name: 'Siconfi (Tesouro)',
    tower: 'Torre 1 & TI (Subf. 126)',
    indices: 'REM-F, IGMA, IEGM, ISO 37120',
    type: 'API Automática',
    frequency: 'Bimestral / Anual',
    status: 'Atualizado',
    lastSync: '20/12/2026 08:16',
  },
  {
    id: 'anatel',
    name: 'Anatel (SCM / SMP)',
    tower: 'Torre 2 (Conectividade)',
    indices: 'ISO 37122, CSC, IPS',
    type: 'CSV-ZIP Híbrido',
    frequency: 'Mensal',
    status: 'Atualizado',
    lastSync: '19/12/2026 19:30',
  },
  {
    id: 'redesim',
    name: 'RedeSIM / Mapa Empresas',
    tower: 'Torre 2 (Desburocratização)',
    indices: 'ISO 37122, IGMA, CSC',
    type: 'CSV-ZIP Híbrido',
    frequency: 'Mensal',
    status: 'Atualizado',
    lastSync: '19/12/2026 18:45',
  },
  {
    id: 'snis',
    name: 'SNIS (Saneamento)',
    tower: 'Torre 1 (Água/Esgoto/Resíduos)',
    indices: 'IPS, ISO 37120, IGMA, REM-F',
    type: 'CSV-ZIP Híbrido',
    frequency: 'Anual',
    status: 'Atualizado',
    lastSync: '18/12/2026 14:20',
  },
  {
    id: 'datasus',
    name: 'DataSUS (SIM / SINASC)',
    tower: 'Torre 1 (Saúde)',
    indices: 'IPS, ISO 37120, IGMA, REM-F',
    type: 'CSV-ZIP Híbrido',
    frequency: 'Mensal / Anual',
    status: 'Aguardando',
    lastSync: '10/12/2026 11:05',
  },
  {
    id: 'inep',
    name: 'Inep (IDEB / Censo Escolar)',
    tower: 'Torre 1 (Educação)',
    indices: 'IPS, ISO 37120, IGMA, IEGM',
    type: 'CSV-ZIP Híbrido',
    frequency: 'Bienal / Anual',
    status: 'Atualizado',
    lastSync: '15/12/2026 09:40',
  },
  {
    id: 'tcesc',
    name: 'TCE-SC (IEGM / i-GovTI)',
    tower: 'Torre 1 & 2 (Governança)',
    indices: 'IEGM TCE-SC, ISO 37122',
    type: 'API Automática',
    frequency: 'Anual',
    status: 'Atualizado',
    lastSync: '17/12/2026 16:10',
  },
];

const INITIAL_UPLOAD_QUEUE = [
  {
    id: 'upl-1',
    fileName: 'carta_servicos_digitais_2026.xlsx',
    secretaria: 'TI / Governo Digital',
    rows: 148,
    uploadedAt: '19/12/2026 15:22',
    status: 'EM_REVISAO',
  },
  {
    id: 'upl-2',
    fileName: 'pontos_led_telegestao_joinville.csv',
    secretaria: 'Infraestrutura / Mobilidade',
    rows: 64,
    uploadedAt: '18/12/2026 10:12',
    status: 'APROVADO',
  },
];

const SECRETARIA_OPTIONS = [
  'TI / Governo Digital',
  'Saúde / SMS',
  'Educação / SME',
  'Infraestrutura / Mobilidade',
];

function formatNowBR() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

// ============================================================================
// FUNÇÕES DE CÁLCULO
// ============================================================================

function normalizeValue(indicator, value) {
  const { min, max, direction } = indicator;
  if (max === min) return 50;
  const score =
    direction === 'MAIOR_MELHOR'
      ? ((value - min) / (max - min)) * 100
      : ((max - value) / (max - min)) * 100;
  return Math.max(0, Math.min(100, score));
}

function computeIndexScores(valuesMap) {
  const results = {};
  INDICES.forEach((idx) => {
    let weightedSum = 0;
    let totalWeight = 0;
    INITIAL_INDICATORS.forEach((ind) => {
      const w = ind.weights[idx.id];
      if (w) {
        const val = valuesMap[ind.id] ?? ind.baseline;
        weightedSum += normalizeValue(ind, val) * w;
        totalWeight += w;
      }
    });
    results[idx.id] = totalWeight > 0 ? weightedSum / totalWeight : 0;
  });
  return results;
}

function averageScore(scoresObj) {
  const vals = Object.values(scoresObj);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function formatDelta(delta) {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}`;
}

// ============================================================================
// COMPONENTE PRINCIPAL
// ============================================================================

export default function App() {
  const [activeTab, setActiveTab] = useState('simulator'); // 'simulator' | 'diagnostics' | 'okrs' | 'matrix' | 'datahub'
  const [benchmarkGroupId, setBenchmarkGroupId] = useState('PARES_SC');
  const [towerFilter, setTowerFilter] = useState('ALL');
  const [indexFilter, setIndexFilter] = useState('ALL');

  // Estados da Central de Dados & Ingestão
  const [dataSources, setDataSources] = useState(INITIAL_DATA_SOURCES);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncMessage, setSyncMessage] = useState('');
  const [lastGlobalSync, setLastGlobalSync] = useState('20/12/2026 08:16');
  const [selectedSecretaria, setSelectedSecretaria] = useState(SECRETARIA_OPTIONS[0]);
  const [uploadQueue, setUploadQueue] = useState(INITIAL_UPLOAD_QUEUE);

  const baselineMap = useMemo(() => {
    const map = {};
    INITIAL_INDICATORS.forEach((i) => {
      map[i.id] = i.baseline;
    });
    return map;
  }, []);

  const [simValues, setSimValues] = useState(baselineMap);
  const [activeScenario, setActiveScenario] = useState('Baseline Atual');

  // Estado do Gerador de OKRs
  const [selectedOkrIndId, setSelectedOkrIndId] = useState('servicos_online');
  const [draftOkr, setDraftOkr] = useState(null);
  const [savedOkrs, setSavedOkrs] = useState([
    {
      id: 'seed-1',
      indicatorId: 'esgoto_tratado',
      indicatorName: '% Esgoto Coletado e Tratado',
      objective: 'Acelerar universalização do saneamento com foco nas bacias de maior densidade populacional.',
      primaryTarget: 85,
      unit: '%',
      status: 'Aprovado',
      indices: ['IPS', 'ISO37120', 'IGMA', 'IEGM', 'CSC', 'REMF'],
    },
  ]);

  const currentGroup = useMemo(
    () => BENCHMARK_GROUPS.find((g) => g.id === benchmarkGroupId) || BENCHMARK_GROUPS[0],
    [benchmarkGroupId]
  );

  const baselineScores = useMemo(() => computeIndexScores(baselineMap), [baselineMap]);
  const simulatedScores = useMemo(() => computeIndexScores(simValues), [simValues]);

  // Média do grupo de benchmark selecionado
  const groupAvgScores = useMemo(() => {
    const avg = {};
    INDICES.forEach((idx) => {
      const sum = currentGroup.cities.reduce((acc, c) => acc + c.scores[idx.id], 0);
      avg[idx.id] = sum / currentGroup.cities.length;
    });
    return avg;
  }, [currentGroup]);

  // Ranking global do grupo selecionado (usa apenas os 3 índices globais nos recortes internacionais)
  const rankingList = useMemo(() => {
    const activeIdxList = currentGroup.isGlobal ? INDICES.filter((i) => i.isGlobal) : INDICES;
    const avgSubset = (scoresObj) =>
      activeIdxList.reduce((acc, idx) => acc + (scoresObj[idx.id] || 0), 0) / activeIdxList.length;

    const list = [
      ...currentGroup.cities.map((c) => ({
        name: c.name,
        score: avgSubset(c.scores),
        scores: c.scores,
        isJoinville: false,
      })),
      {
        name: 'Joinville (SC)',
        score: avgSubset(simulatedScores),
        baseScore: avgSubset(baselineScores),
        scores: simulatedScores,
        isJoinville: true,
      },
    ];
    return list.sort((a, b) => b.score - a.score);
  }, [currentGroup, simulatedScores, baselineScores]);

  // Posição de Joinville por índice individual dentro do grupo selecionado
  const rankByIndex = useMemo(() => {
    const ranks = {};
    INDICES.forEach((idx) => {
      const scoresList = [
        ...currentGroup.cities.map((c) => ({ name: c.name, val: c.scores[idx.id], isJ: false })),
        { name: 'Joinville', val: simulatedScores[idx.id], isJ: true },
      ].sort((a, b) => b.val - a.val);
      ranks[idx.id] = {
        pos: scoresList.findIndex((x) => x.isJ) + 1,
        total: scoresList.length,
      };
    });
    return ranks;
  }, [currentGroup, simulatedScores]);

  const radarData = useMemo(() => {
    if (currentGroup.isGlobal && currentGroup.pillarAvg) {
      const getPillarScore = (indIds, map) => {
        const list = indIds.map((id) => {
          const ind = INITIAL_INDICATORS.find((x) => x.id === id);
          return ind ? normalizeValue(ind, map[id] ?? ind.baseline) : 50;
        });
        return Number((list.reduce((a, b) => a + b, 0) / list.length).toFixed(1));
      };
      return [
        { subject: 'Governo Digital', Base: getPillarScore(['servicos_online', 'protocolos_digitais'], baselineMap), Simulado: getPillarScore(['servicos_online', 'protocolos_digitais'], simValues), Grupo: currentGroup.pillarAvg['Governo Digital'] },
        { subject: 'Dados/APIs', Base: getPillarScore(['datasets_abertos'], baselineMap), Simulado: getPillarScore(['datasets_abertos'], simValues), Grupo: currentGroup.pillarAvg['Dados/APIs'] },
        { subject: 'Conectividade', Base: getPillarScore(['banda_larga_5g'], baselineMap), Simulado: getPillarScore(['banda_larga_5g'], simValues), Grupo: currentGroup.pillarAvg['Conectividade'] },
        { subject: 'Saneamento', Base: getPillarScore(['agua_tratada', 'esgoto_tratado'], baselineMap), Simulado: getPillarScore(['agua_tratada', 'esgoto_tratado'], simValues), Grupo: currentGroup.pillarAvg['Saneamento'] },
        { subject: 'Educação', Base: getPillarScore(['ideb_iniciais', 'cobertura_creche'], baselineMap), Simulado: getPillarScore(['ideb_iniciais', 'cobertura_creche'], simValues), Grupo: currentGroup.pillarAvg['Educação'] },
        { subject: 'Saúde', Base: getPillarScore(['mortalidade_infantil', 'prontuario_eletronico'], baselineMap), Simulado: getPillarScore(['mortalidade_infantil', 'prontuario_eletronico'], simValues), Grupo: currentGroup.pillarAvg['Saúde'] },
      ];
    }
    return INDICES.map((idx) => ({
      subject: idx.id,
      Base: Number(baselineScores[idx.id].toFixed(1)),
      Simulado: Number(simulatedScores[idx.id].toFixed(1)),
      Grupo: Number(groupAvgScores[idx.id].toFixed(1)),
    }));
  }, [currentGroup, baselineMap, simValues, baselineScores, simulatedScores, groupAvgScores]);

  const joinvilleRank = rankingList.findIndex((c) => c.isJoinville) + 1;
  const joinvilleDeltaAvg = averageScore(simulatedScores) - averageScore(baselineScores);

  // Cenários rápidos
  const applyPreset = (type) => {
    if (type === 'reset') {
      setSimValues(baselineMap);
      setActiveScenario('Baseline Atual');
    } else if (type === 'tech') {
      setSimValues({
        ...baselineMap,
        servicos_online: 94,
        protocolos_digitais: 90,
        datasets_abertos: 84,
        led_telegestao: 85,
        banda_larga_5g: 96,
        prontuario_eletronico: 95,
        cameras_lpr: 95,
        tempo_empresas: 10,
      });
      setActiveScenario('Foco Transformação Digital');
    } else if (type === 'optimistic') {
      setSimValues({
        agua_tratada: 99,
        esgoto_tratado: 88,
        coleta_seletiva: 38,
        ideb_iniciais: 7.3,
        cobertura_creche: 70,
        mortalidade_infantil: 6.2,
        investimento_pc: 1250,
        servicos_online: 92,
        protocolos_digitais: 88,
        datasets_abertos: 82,
        led_telegestao: 86,
        banda_larga_5g: 96,
        prontuario_eletronico: 95,
        cameras_lpr: 105,
        tempo_empresas: 9,
      });
      setActiveScenario('Cenário Otimista 2028');
    }
  };

  const handleSliderChange = (id, val) => {
    setActiveScenario('Simulação Personalizada');
    setSimValues((prev) => ({ ...prev, [id]: Number(val) }));
  };

  // Geração de OKR pela IA (local determinística + editável)
  const handleGenerateOkr = (indId = selectedOkrIndId) => {
    const ind = INITIAL_INDICATORS.find((i) => i.id === indId);
    if (!ind) return;
    const tpl = OKR_TEMPLATES[ind.id];
    const currentVal = simValues[ind.id];
    const defaultTarget = currentGroup.isGlobal
      ? ind.direction === 'MAIOR_MELHOR'
        ? Math.min(ind.max, Number((currentVal + (ind.max - ind.min) * 0.45).toFixed(1)))
        : Math.max(ind.min, Number((currentVal - (ind.max - ind.min) * 0.45).toFixed(1)))
      : ind.direction === 'MAIOR_MELHOR'
      ? Math.min(ind.max, Number((currentVal + (ind.max - ind.min) * 0.25).toFixed(1)))
      : Math.max(ind.min, Number((currentVal - (ind.max - ind.min) * 0.25).toFixed(1)));

    setDraftOkr({
      indicatorId: ind.id,
      indicatorName: ind.name,
      secretaria: ind.secretaria,
      currentVal,
      primaryTarget: tpl?.krs?.[0]?.target ?? defaultTarget,
      unit: ind.unit,
      objective:
        tpl?.objective ||
        `Elevar o desempenho estratégico de ${ind.name} para posicionar Joinville acima da média do grupo ${currentGroup.shortLabel}.`,
      krs: tpl?.krs || [
        { label: `Atingir meta alvo em ${ind.name}`, target: defaultTarget, unit: ind.unit },
        { label: 'Automatizar coleta mensal do indicador na plataforma FEPESE', target: 100, unit: '%' },
      ],
      kpis: tpl?.kpis || [
        'Execução mensal vs. meta planejada',
        'Tempo médio de resposta operacional da secretaria',
        'Índice de qualidade dos dados enviados',
      ],
      indices: Object.keys(ind.weights),
    });
  };

  const handleJumpToOkr = (indId) => {
    setSelectedOkrIndId(indId);
    handleGenerateOkr(indId);
    setActiveTab('okrs');
  };

  const handleApplyOkrToSimulator = (okr) => {
    const ind = INITIAL_INDICATORS.find((i) => i.id === okr.indicatorId);
    if (!ind) return;
    const clamped = Math.max(ind.min, Math.min(ind.max, Number(okr.primaryTarget)));
    setSimValues((prev) => ({ ...prev, [ind.id]: clamped }));
    setActiveScenario(`Meta OKR: ${ind.name}`);
    setActiveTab('simulator');
  };

  const handleSaveOkr = () => {
    if (!draftOkr) return;
    setSavedOkrs((prev) => [
      {
        id: `okr-${Date.now()}`,
        ...draftOkr,
        status: 'Rascunho',
      },
      ...prev,
    ]);
  };

  const toggleOkrStatus = (id) => {
    setSavedOkrs((prev) =>
      prev.map((o) =>
        o.id === id ? { ...o, status: o.status === 'Aprovado' ? 'Rascunho' : 'Aprovado' } : o
      )
    );
  };

  const deleteOkr = (id) => {
    setSavedOkrs((prev) => prev.filter((o) => o.id !== id));
  };

  // Cards de Dissonância (IA) reagindo ao grupo selecionado
  const dissonanceCards = useMemo(() => {
    if (currentGroup.isGlobal) {
      return [
        {
          id: 'g-govdigital',
          type: `Gap Global de Governo Digital (${currentGroup.shortLabel})`,
          severity: 'Crítica',
          color: 'indigo',
          indicatorId: 'servicos_online',
          metricLabel: `Joinville ${simValues.servicos_online}% vs. Tallinn 99% / Eindhoven 91%`,
          description:
            `No recorte ${currentGroup.label}, a maior distância de Joinville na ISO 37122 está na digitalização ponta a ponta de serviços ao cidadão e protocolos. Automatizar a Carta de Serviços é o caminho mais rápido para se aproximar dos pares europeus.`,
          actionLabel: 'Gerar OKR para este gap',
        },
        {
          id: 'g-dados',
          type: 'Gap de Dados Abertos & Interoperabilidade (APIs)',
          severity: 'Alta',
          color: 'rose',
          indicatorId: 'datasets_abertos',
          metricLabel: `Joinville ${simValues.datasets_abertos}% vs. Ref. Global >90%`,
          description:
            'Cidades como Helsinque, Singapura e Bilbao operam portais de dados abertos com APIs padronizadas (D-1/tempo real) para mobilidade, clima e serviços. Elevar este indicador impacta diretamente ISO 37122 e transparência internacional.',
          actionLabel: 'Gerar OKR para este gap',
        },
        {
          id: 'g-saude-digital',
          type: 'Dissonância Torre 1 × Torre 2 (Saúde Digital)',
          severity: 'Atenção',
          color: 'amber',
          indicatorId: 'prontuario_eletronico',
          metricLabel: `Prontuário Eletrônico ${simValues.prontuario_eletronico}%`,
          description:
            'Enquanto a estrutura básica de saúde (Torre 1) se aproxima dos padrões da OCDE, a integração completa de prontuário eletrônico entre Atenção Primária, Especialidades e Urgência ainda deixa Joinville atrás de Bilbao, Porto e Graz na ISO 37122.',
          actionLabel: 'Gerar OKR para este gap',
        },
        {
          id: 'g-iot',
          type: 'Infraestrutura Inteligente & Eficiência Energética (LED)',
          severity: 'Oportunidade',
          color: 'emerald',
          indicatorId: 'led_telegestao',
          metricLabel: `LED/Telegestão ${simValues.led_telegestao}%`,
          description:
            'A modernização da iluminação pública com telegestão e sensores urbanos reduz custos operacionais de longo prazo e eleva simultaneamente a pontuação em ISO 37120, ISO 37122 e IPS/SPI Global.',
          actionLabel: 'Gerar OKR para este gap',
        },
      ];
    }

    const gapIso37122 = simulatedScores.ISO37122 - groupAvgScores.ISO37122;
    const gapRemf = simulatedScores.REMF - groupAvgScores.REMF;
    return [
      {
        id: 'd-eficiencia',
        type: 'Dissonância Gasto × Entrega (Eficiência)',
        severity: 'Alta',
        color: 'amber',
        indicatorId: 'esgoto_tratado',
        metricLabel: `REM-F ${gapRemf >= 0 ? '+' : ''}${gapRemf.toFixed(1)} pts vs. ${currentGroup.shortLabel}`,
        description:
          'Joinville mantém boa capacidade de investimento per capita, mas o avanço em saneamento (esgoto tratado em ' +
          `${simValues.esgoto_tratado}%) e cobertura de creches ainda freia a eficiência relativa gasto × entrega.`,
        actionLabel: 'Gerar OKR para este gap',
      },
      {
        id: 'd-torres',
        type: 'Dissonância Entre Torres (Tecnologia × Serviço)',
        severity: 'Crítica',
        color: 'indigo',
        indicatorId: 'prontuario_eletronico',
        metricLabel: `ISO 37122 ${gapIso37122 >= 0 ? '+' : ''}${gapIso37122.toFixed(1)} pts vs. ${currentGroup.shortLabel}`,
        description:
          'A rede física de saúde e educação (Torre 1) supera a média em qualidade estrutural, mas a integração digital de ponta (Prontuário Eletrônico em ' +
          `${simValues.prontuario_eletronico}% e Datasets Abertos em ${simValues.datasets_abertos}%) ainda limita a pontuação em cidades inteligentes.`,
        actionLabel: 'Gerar OKR para este gap',
      },
      {
        id: 'd-benchmark',
        type: 'Gap de Benchmark Seletivo',
        severity: 'Atenção',
        color: 'rose',
        indicatorId: 'led_telegestao',
        metricLabel: `Grupo ativo: ${currentGroup.shortLabel}`,
        description: `Frente a ${currentGroup.label}, os maiores desvios negativos de Joinville estão em Iluminação LED/Telegestão (${simValues.led_telegestao}%), Câmeras Inteligentes LPR (${simValues.cameras_lpr}/100k hab.) e % de Serviços 100% Online (${simValues.servicos_online}%).`,
        actionLabel: 'Gerar OKR para este gap',
      },
      {
        id: 'd-roi',
        type: 'Alavancas de Maior Retorno (ROI no Ranking)',
        severity: 'Oportunidade',
        color: 'emerald',
        indicatorId: 'servicos_online',
        metricLabel: 'Impactam de 3 a 6 índices simultaneamente',
        description:
          'Os indicadores com maior efeito multiplicador são % Esgoto Tratado (6 índices), Tempo de Abertura de Empresas (3 índices) e % Serviços Públicos 100% Online (3 índices). Pequenos ganhos aqui elevam rapidamente a posição geral.',
        actionLabel: 'Gerar OKR para este gap',
      },
    ];
  }, [simulatedScores, groupAvgScores, currentGroup, simValues]);

  // Indicadores filtrados para a Matriz de Reaproveitamento
  const matrixIndicators = useMemo(() => {
    return INITIAL_INDICATORS.filter((ind) => {
      const matchTower = towerFilter === 'ALL' || ind.tower === towerFilter;
      const matchIndex = indexFilter === 'ALL' || Boolean(ind.weights[indexFilter]);
      return matchTower && matchIndex;
    });
  }, [towerFilter, indexFilter]);

  // Funções da Central de Dados & Ingestão
  const handleSyncAll = async () => {
    if (isSyncingAll) return;
    setIsSyncingAll(true);
    setSyncProgress(0);
    setSyncMessage('Iniciando pipeline de coleta das 8 bases abertas...');

    for (let i = 0; i < dataSources.length; i++) {
      const source = dataSources[i];
      setSyncMessage(`Coletando ${source.name} (${i + 1}/${dataSources.length})...`);
      setDataSources((prev) =>
        prev.map((s) => (s.id === source.id ? { ...s, status: 'Coletando...' } : s))
      );

      await new Promise((resolve) => setTimeout(resolve, 420));

      const ts = formatNowBR();
      setDataSources((prev) =>
        prev.map((s) =>
          s.id === source.id ? { ...s, status: 'Atualizado', lastSync: ts } : s
        )
      );
      setSyncProgress(Math.round(((i + 1) / dataSources.length) * 100));
    }

    const finishedAt = formatNowBR();
    setLastGlobalSync(finishedAt);
    setSyncMessage('Sincronização concluída! Todas as 8 bases estão atualizadas.');
    setIsSyncingAll(false);
  };

  const handleSyncSingle = async (sourceId) => {
    const target = dataSources.find((s) => s.id === sourceId);
    if (!target || target.status === 'Coletando...' || isSyncingAll) return;

    setDataSources((prev) =>
      prev.map((s) => (s.id === sourceId ? { ...s, status: 'Coletando...' } : s))
    );
    await new Promise((resolve) => setTimeout(resolve, 650));

    const ts = formatNowBR();
    setDataSources((prev) =>
      prev.map((s) =>
        s.id === sourceId ? { ...s, status: 'Atualizado', lastSync: ts } : s
      )
    );
    setLastGlobalSync(ts);
  };

  const appendUploadEntry = (fileName, rowsCount = 85) => {
    const entry = {
      id: `upl-${Date.now()}`,
      fileName,
      secretaria: selectedSecretaria,
      rows: rowsCount,
      uploadedAt: formatNowBR(),
      status: 'EM_REVISAO',
    };
    setUploadQueue((prev) => [entry, ...prev]);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    appendUploadEntry(file.name, Math.floor(40 + Math.random() * 160));
    e.target.value = '';
  };

  const handleLoadSampleUpload = () => {
    const slug = selectedSecretaria.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    appendUploadEntry(`planilha_modelo_${slug}_2026.xlsx`, Math.floor(50 + Math.random() * 120));
  };

  const handleUpdateUploadStatus = (id, newStatus) => {
    setUploadQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
    );
  };

  const pendingReviewsCount = useMemo(
    () => uploadQueue.filter((item) => item.status === 'EM_REVISAO').length,
    [uploadQueue]
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
      {/* ================= HEADER EXECUTIVO ================= */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between py-4 gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-indigo-600 flex items-center justify-center shadow-lg shrink-0">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight leading-tight">
                  Hub de Indicadores &amp; Decision Intelligence — Joinville
                </h1>
                <p className="text-xs text-slate-300 mt-0.5">
                  Projeto FEPESE/UFSC · Torre 1 (Serviços Urbanos) &amp; Torre 2 (Tecnologia &amp; Cidades Inteligentes)
                </p>
              </div>
            </div>

            {/* SELETOR GLOBAL DE GRUPO DE BENCHMARK */}
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                <Globe2 className="h-3.5 w-3.5 text-emerald-400" />
                Benchmark:
              </label>
              <select
                value={benchmarkGroupId}
                onChange={(e) => setBenchmarkGroupId(e.target.value)}
                className="bg-slate-800 text-white text-xs font-medium border border-slate-700 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <optgroup label="Nacionais (7 Índices)">
                  {BENCHMARK_GROUPS.filter((g) => !g.isGlobal).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Mundiais (ISO 37120, ISO 37122 & IPS/SPI)">
                  {BENCHMARK_GROUPS.filter((g) => g.isGlobal).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </optgroup>
              </select>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 px-2.5 py-1 rounded-full">
                <Sparkles className="h-3 w-3" />
                {activeScenario}
              </span>
            </div>
          </div>

          {/* ABAS PRINCIPAIS */}
          <nav className="flex gap-1 overflow-x-auto pb-0 -mb-px">
            {[
              { id: 'simulator', label: 'Simulador What-If & Comparativo', icon: Sliders },
              { id: 'diagnostics', label: 'Diagnóstico de Dissonâncias (IA)', icon: Zap },
              { id: 'okrs', label: 'Gerador de OKRs & KPIs', icon: Target },
              { id: 'matrix', label: 'Árvore de Reaproveitamento', icon: Network },
              { id: 'datahub', label: 'Central de Dados & Ingestão', icon: Database },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-emerald-400 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* ================= PAINEL DE 7 CARDS DE SCORES (SEMPRE VISÍVEL) ================= */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-bold text-slate-700 uppercase tracking-wider">
                Scores em Tempo Real (Baseline vs. What-If)
              </span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                Ranking Geral: <strong className="text-slate-900">{joinvilleRank}º / {rankingList.length}</strong> ({currentGroup.shortLabel})
              </span>
              {Math.abs(joinvilleDeltaAvg) >= 0.05 && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded ${
                    joinvilleDeltaAvg > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {joinvilleDeltaAvg > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {formatDelta(joinvilleDeltaAvg)} na média
                </span>
              )}
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
              <Info className="h-3 w-3" /> Baseline demonstrativa para prototipação
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {INDICES.map((idx) => {
              const base = baselineScores[idx.id];
              const sim = simulatedScores[idx.id];
              const delta = sim - base;
              const rank = rankByIndex[idx.id];
              const isBrazilOnlyInGlobal = currentGroup.isGlobal && !idx.isGlobal;
              return (
                <div
                  key={idx.id}
                  className={`rounded-xl border p-3 flex flex-col justify-between transition-all ${
                    isBrazilOnlyInGlobal
                      ? 'bg-slate-100/60 border-slate-200 opacity-60'
                      : currentGroup.isGlobal && idx.isGlobal
                      ? 'bg-indigo-50/40 border-indigo-300 ring-1 ring-indigo-200'
                      : 'bg-slate-50/80 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-slate-800">{idx.name}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        delta > 0.05
                          ? 'bg-emerald-100 text-emerald-800'
                          : delta < -0.05
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-200/70 text-slate-500'
                      }`}
                    >
                      {Math.abs(delta) >= 0.05 ? formatDelta(delta) : '0.0'}
                    </span>
                  </div>
                  {currentGroup.isGlobal && (
                    <span
                      className={`mt-1 inline-block text-[9px] font-bold px-1.5 py-0.5 rounded w-fit ${
                        idx.isGlobal
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {idx.isGlobal ? 'Comparável Global (WCCD / SPI)' : 'Exclusivo Brasil'}
                    </span>
                  )}
                  <div className="flex items-baseline justify-between mt-1.5">
                    <span className="text-xl font-extrabold text-slate-900">{sim.toFixed(1)}</span>
                    <span className="text-[10px] text-slate-500">Base {base.toFixed(1)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                    <span>
                      {isBrazilOnlyInGlobal ? 'Sem base global' : `${rank.pos}º / ${rank.total} no grupo`}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, sim)}%`, backgroundColor: idx.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= CONTEÚDO DAS ABAS ================= */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* ---------- ABA 1: SIMULADOR WHAT-IF & COMPARATIVO ---------- */}
        {activeTab === 'simulator' && (
          <div className="space-y-6">
            {/* BOTÕES RÁPIDOS DE CENÁRIO */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs font-medium text-slate-600">
                Ajuste as metas nas duas torres ou teste um cenário estratégico pronto:
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => applyPreset('reset')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Resetar Baseline
                </button>
                <button
                  onClick={() => applyPreset('tech')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
                >
                  <Cpu className="h-3.5 w-3.5" /> Foco Transformação Digital
                </button>
                <button
                  onClick={() => applyPreset('optimistic')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Cenário Otimista 2028
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* COLUNA ESQUERDA: DUAS TORRES DE SLIDERS */}
              <div className="lg:col-span-7 space-y-6">
                {/* TORRE 1 */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
                    <div className="h-9 w-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <Droplets className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Torre 1 — Serviços Urbanos &amp; Bem-Estar
                      </h2>
                      <p className="text-xs text-slate-500">
                        Água/Esgoto, Mortalidade Infantil, IDEB, Creche, Coleta Seletiva e Investimento per capita
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {INITIAL_INDICATORS.filter((i) => i.tower === 'TORRE_1').map((ind) => {
                      const val = simValues[ind.id];
                      const changed = val !== ind.baseline;
                      return (
                        <div
                          key={ind.id}
                          className={`p-3 rounded-xl border ${
                            changed ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50/70 border-slate-200'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2 mb-1.5">
                            <div>
                              <p className="text-xs font-bold text-slate-800">{ind.name}</p>
                              <p className="text-[10px] text-slate-500">
                                {ind.axis} · {ind.source}
                              </p>
                            </div>
                            <span className="text-sm font-extrabold text-emerald-700 whitespace-nowrap">
                              {val} {ind.unit}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={ind.min}
                            max={ind.max}
                            step={ind.step}
                            value={val}
                            onChange={(e) => handleSliderChange(ind.id, e.target.value)}
                            className="w-full accent-emerald-600 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>{ind.min}</span>
                            <span>Base: {ind.baseline}</span>
                            <span>{ind.max}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* TORRE 2 */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-slate-100">
                    <div className="h-9 w-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                      <Cpu className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Torre 2 — Tecnologia &amp; Cidades Inteligentes
                      </h2>
                      <p className="text-xs text-slate-500">
                        Serviços Online, Protocolos, Datasets, LED/Telegestão, 5G, Prontuário, Câmeras LPR e Empresas
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {INITIAL_INDICATORS.filter((i) => i.tower === 'TORRE_2').map((ind) => {
                      const val = simValues[ind.id];
                      const changed = val !== ind.baseline;
                      return (
                        <div
                          key={ind.id}
                          className={`p-3 rounded-xl border ${
                            changed ? 'bg-indigo-50/50 border-indigo-200' : 'bg-slate-50/70 border-slate-200'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2 mb-1.5">
                            <div>
                              <p className="text-xs font-bold text-slate-800">{ind.name}</p>
                              <p className="text-[10px] text-slate-500">
                                {ind.axis} · {ind.source}
                              </p>
                            </div>
                            <span className="text-sm font-extrabold text-indigo-700 whitespace-nowrap">
                              {val} {ind.unit}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={ind.min}
                            max={ind.max}
                            step={ind.step}
                            value={val}
                            onChange={(e) => handleSliderChange(ind.id, e.target.value)}
                            className="w-full accent-indigo-600 cursor-pointer"
                          />
                          <div className="flex justify-between text-[10px] text-slate-400">
                            <span>{ind.min}</span>
                            <span>Base: {ind.baseline}</span>
                            <span>{ind.max}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* COLUNA DIREITA: RADAR + TABELA DE RANKING */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-1">
                    Radar: Joinville vs. {currentGroup.shortLabel}
                  </h3>
                  <p className="text-xs text-slate-500 mb-3">
                    Escala normalizada (0–100) comparando Atual, Simulado e Média do Grupo
                  </p>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="72%">
                        <PolarGrid stroke="#e2e8f0" />
                        <PolarAngleAxis dataKey="subject" tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }} />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 9 }} />
                        <Radar name="Média do Grupo" dataKey="Grupo" stroke="#64748b" fill="#94a3b8" fillOpacity={0.18} strokeDasharray="4 4" />
                        <Radar name="Joinville Atual" dataKey="Base" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.12} />
                        <Radar name="Joinville Simulado" dataKey="Simulado" stroke="#059669" fill="#10b981" fillOpacity={0.28} strokeWidth={2} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* TABELA DINÂMICA DE RANKING */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-500" />
                    Ranking no Grupo: {currentGroup.shortLabel}
                  </h3>
                  <p className="text-xs text-slate-500 mb-3">
                    Média consolidada dos 7 índices (atualiza ao vivo)
                  </p>
                  <div className="space-y-2.5">
                    {rankingList.map((city, i) => (
                      <div
                        key={city.name}
                        className={`p-3 rounded-xl border ${
                          city.isJoinville ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-5 w-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                                i === 0
                                  ? 'bg-amber-400 text-slate-900'
                                  : city.isJoinville
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {i + 1}
                            </span>
                            <span className={city.isJoinville ? 'font-bold text-emerald-950' : 'font-medium text-slate-700'}>
                              {city.name}
                            </span>
                          </div>
                          <span className="font-extrabold text-slate-900">{city.score.toFixed(1)}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              city.isJoinville ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                            style={{ width: `${Math.min(100, city.score)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------- ABA 2: DIAGNÓSTICO DE DISSONÂNCIAS (IA) ---------- */}
        {activeTab === 'diagnostics' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Zap className="h-5 w-5 text-amber-400" />
                  Diagnóstico Automático de Dissonâncias &amp; Oportunidades (IA)
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-3xl">
                  Comparação ativa contra <strong>{currentGroup.label}</strong>. Clique em <em>"Gerar OKR para este gap"</em> em qualquer card para enviar o indicador diretamente ao Gerador de OKRs &amp; KPIs.
                </p>
              </div>
              <span className="text-xs bg-white/10 border border-white/20 px-3 py-1.5 rounded-xl whitespace-nowrap">
                {dissonanceCards.length} diagnósticos ativos
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {dissonanceCards.map((card) => {
                const badgeStyles = {
                  amber: 'bg-amber-50 text-amber-800 border-amber-200',
                  indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
                  rose: 'bg-rose-50 text-rose-800 border-rose-200',
                  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                }[card.color];

                return (
                  <div
                    key={card.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ${badgeStyles}`}>
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {card.severity}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                          {card.metricLabel}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mb-2">{card.type}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        Alavanca: <strong className="text-slate-700">{INITIAL_INDICATORS.find((i) => i.id === card.indicatorId)?.name}</strong>
                      </span>
                      <button
                        onClick={() => handleJumpToOkr(card.indicatorId)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        {card.actionLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ---------- ABA 3: GERADOR DE OKRS & KPIS ---------- */}
        {activeTab === 'okrs' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* GERADOR */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h2 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
                  <Target className="h-5 w-5 text-indigo-600" />
                  Gerador de OKRs &amp; KPIs com IA
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Selecione um indicador crítico (Torre 1 ou Torre 2) e gere uma proposta estruturada e editável.
                </p>

                <div className="flex flex-col sm:flex-row gap-3 mb-5">
                  <select
                    value={selectedOkrIndId}
                    onChange={(e) => setSelectedOkrIndId(e.target.value)}
                    className="flex-1 text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <optgroup label="Torre 1 — Serviços Urbanos">
                      {INITIAL_INDICATORS.filter((i) => i.tower === 'TORRE_1').map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (Atual: {simValues[i.id]} {i.unit})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Torre 2 — Tecnologia & Cidades Inteligentes">
                      {INITIAL_INDICATORS.filter((i) => i.tower === 'TORRE_2').map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (Atual: {simValues[i.id]} {i.unit})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <button
                    onClick={() => handleGenerateOkr(selectedOkrIndId)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <Wand2 className="h-4 w-4" />
                    Gerar Sugestão de OKR &amp; KPIs (IA)
                  </button>
                </div>

                {draftOkr && (
                  <div className="space-y-4 border-t border-slate-100 pt-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Objetivo (O) — Editável
                      </label>
                      <textarea
                        rows={2}
                        value={draftOkr.objective}
                        onChange={(e) => setDraftOkr({ ...draftOkr, objective: e.target.value })}
                        className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] font-bold uppercase text-slate-500">Valor Atual</span>
                        <p className="text-lg font-extrabold text-slate-900">
                          {draftOkr.currentVal} {draftOkr.unit}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                        <label className="block text-[10px] font-bold uppercase text-emerald-700 mb-1">
                          Meta Alvo (conecta no What-If)
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            value={draftOkr.primaryTarget}
                            onChange={(e) =>
                              setDraftOkr({ ...draftOkr, primaryTarget: Number(e.target.value) })
                            }
                            className="w-24 text-sm font-bold bg-white border border-emerald-300 rounded-lg px-2 py-1 text-emerald-900"
                          />
                          <span className="text-sm font-bold text-emerald-800">{draftOkr.unit}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Key Results (KRs) Numéricos
                      </p>
                      <ul className="space-y-1.5">
                        {draftOkr.krs.map((kr, idx) => (
                          <li
                            key={idx}
                            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <span className="text-slate-700">{kr.label}</span>
                            <span className="font-bold text-indigo-700 whitespace-nowrap">
                              → {kr.target} {kr.unit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                        KPIs Operacionais (Leading — Mensais)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {draftOkr.kpis.map((kpi, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] font-medium bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-full"
                          >
                            {kpi}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-slate-500">Índices impactados:</span>
                      {draftOkr.indices.map((idxId) => (
                        <span
                          key={idxId}
                          className="font-bold bg-slate-900 text-white px-2 py-0.5 rounded-md"
                        >
                          {idxId}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-3 pt-2">
                      <button
                        onClick={() => handleApplyOkrToSimulator(draftOkr)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm transition-colors"
                      >
                        <ArrowRight className="h-4 w-4" />
                        Aplicar Meta no Simulador What-If
                      </button>
                      <button
                        onClick={handleSaveOkr}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                      >
                        <Plus className="h-4 w-4" />
                        Salvar OKR na Lista
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* LISTA DE OKRS SALVOS */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  OKRs Salvos na Sessão ({savedOkrs.length})
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Alterne entre Rascunho e Aprovado ou teste a meta no simulador.
                </p>

                <div className="space-y-3">
                  {savedOkrs.map((okr) => (
                    <div
                      key={okr.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-700">{okr.indicatorName}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => toggleOkrStatus(okr.id)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              okr.status === 'Aprovado'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {okr.status}
                          </button>
                          <button
                            onClick={() => deleteOkr(okr.id)}
                            className="text-slate-400 hover:text-rose-600 p-0.5"
                            title="Remover OKR"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{okr.objective}</p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                        <span className="text-[11px] font-bold text-slate-900">
                          Meta: {okr.primaryTarget} {okr.unit}
                        </span>
                        <button
                          onClick={() => handleApplyOkrToSimulator(okr)}
                          className="text-[11px] font-bold text-emerald-700 hover:underline inline-flex items-center gap-1"
                        >
                          Simular impacto <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------- ABA 4: ÁRVORE DE REAPROVEITAMENTO ---------- */}
        {activeTab === 'matrix' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Volume Bruto (7 Dashboards)
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">~410</p>
                <p className="text-xs text-slate-500 mt-1">Indicadores isolados sem reaproveitamento</p>
              </div>
              <div className="bg-emerald-50/40 rounded-2xl border border-emerald-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Indicadores Únicos Canônicos
                </p>
                <p className="text-3xl font-extrabold text-emerald-800 mt-1">~160</p>
                <p className="text-xs text-emerald-700 mt-1">122 Torre 1 + 38 Torre 2 (Tecnologia)</p>
              </div>
              <div className="bg-indigo-50/40 rounded-2xl border border-indigo-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  Redução de Coleta
                </p>
                <p className="text-3xl font-extrabold text-indigo-800 mt-1">-61%</p>
                <p className="text-xs text-indigo-700 mt-1">Média de 2,5 dashboards por indicador</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Bases Abertas Nacionais
                </p>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {['SNIS', 'DataSUS', 'Inep', 'Siconfi', 'IBGE', 'Anatel', 'RedeSIM', 'TCE-SC (IEGM)'].map((src) => (
                    <span key={src} className="bg-slate-100 text-slate-700 font-medium px-2.5 py-1 rounded-full">
                      {src}
                    </span>
                  ))}
                </div>
              </div>
              <div className="bg-indigo-50/40 rounded-2xl border border-indigo-200 p-4 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 mb-2">
                  Bases Abertas Internacionais
                </p>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {['WCCD (ISO 37120 / 37122)', 'OCDE Regions & Cities', 'UN-Habitat / U4SSC', 'IMD Smart City Index'].map((src) => (
                    <span key={src} className="bg-indigo-100 text-indigo-800 font-medium px-2.5 py-1 rounded-full">
                      {src}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ---------- ABA 5: CENTRAL DE DADOS & INGESTÃO ---------- */}
        {activeTab === 'datahub' && (
          <div className="space-y-6">
            {/* TOP KPI SUMMARY BAR */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Bases Abertas Conectadas
                </p>
                <p className="text-3xl font-extrabold text-slate-900 mt-1">8</p>
                <p className="text-xs text-slate-500 mt-1">IBGE, Siconfi, Anatel, RedeSIM + 4</p>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Última Sincronização
                </p>
                <p className="text-xl font-extrabold text-slate-900 mt-2">{lastGlobalSync}</p>
                <p className="text-xs text-emerald-600 font-medium mt-1">Pipeline Onda 1 ativo</p>
              </div>
              <div className="bg-emerald-50/50 rounded-2xl border border-emerald-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Taxa de Automação
                </p>
                <p className="text-3xl font-extrabold text-emerald-800 mt-1">~60%</p>
                <p className="text-xs text-emerald-700 mt-1">Sem coleta manual nas secretarias</p>
              </div>
              <div className="bg-amber-50/50 rounded-2xl border border-amber-200 p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                  Registros em Revisão
                </p>
                <p className="text-3xl font-extrabold text-amber-900 mt-1">{pendingReviewsCount}</p>
                <p className="text-xs text-amber-700 mt-1">Aguardando aprovação na fila</p>
              </div>
            </div>

            {/* BARRA DE AÇÃO PRINCIPAL (SIMULAÇÃO DE COLETA EM TEMPO REAL) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Database className="h-5 w-5 text-indigo-600" />
                    Conectores de Bases Abertas (Ingestão Híbrida)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Execute a coleta simulada passo a passo para atualizar os dados de Joinville e cidades pares.
                  </p>
                </div>
                <button
                  onClick={handleSyncAll}
                  disabled={isSyncingAll}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white rounded-xl shadow-sm transition-colors whitespace-nowrap ${
                    isSyncingAll
                      ? 'bg-indigo-400 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  <RefreshCw className={`h-4 w-4 ${isSyncingAll ? 'animate-spin' : ''}`} />
                  {isSyncingAll ? 'Sincronizando bases...' : 'Atualizar Dados Reais Agora'}
                </button>
              </div>

              {(isSyncingAll || syncProgress > 0) && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-700">{syncMessage}</span>
                    <span className="font-bold text-indigo-700">{syncProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${syncProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* TABELA/GRID DAS 8 BASES ABERTAS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                {dataSources.map((src) => {
                  const statusStyle =
                    src.status === 'Atualizado'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : src.status === 'Coletando...'
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200';
                  return (
                    <div
                      key={src.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <h3 className="text-sm font-bold text-slate-900">{src.name}</h3>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${statusStyle}`}
                          >
                            {src.status === 'Coletando...' && (
                              <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                            )}
                            {src.status === 'Atualizado' && (
                              <CheckCircle2 className="h-2.5 w-2.5" />
                            )}
                            {src.status === 'Aguardando' && (
                              <Clock className="h-2.5 w-2.5" />
                            )}
                            {src.status}
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-indigo-700">{src.tower}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Índices: {src.indices}
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/70 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span className="font-semibold text-slate-700">{src.type}</span>
                          <span>{src.frequency}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">{src.lastSync}</span>
                          <button
                            onClick={() => handleSyncSingle(src.id)}
                            disabled={isSyncingAll || src.status === 'Coletando...'}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 disabled:opacity-40"
                          >
                            <RefreshCw className={`h-3 w-3 ${src.status === 'Coletando...' ? 'animate-spin' : ''}`} />
                            Sincronizar
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* UPLOAD ASSISTIDO PARA SECRETARIAS (CSV / XLSX) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <UploadCloud className="h-5 w-5 text-emerald-600" />
                    Upload Assistido para Secretarias (CSV / XLSX)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Para indicadores internos (Onda 2 e Onda 3) ainda sem API automática.
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Secretaria Responsável
                  </label>
                  <select
                    value={selectedSecretaria}
                    onChange={(e) => setSelectedSecretaria(e.target.value)}
                    className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {SECRETARIA_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/30 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors">
                  <FileSpreadsheet className="h-8 w-8 text-emerald-600 mb-2" />
                  <span className="text-sm font-bold text-slate-800">
                    Clique para selecionar um arquivo (.csv ou .xlsx)
                  </span>
                  <span className="text-xs text-slate-500 mt-1">
                    Ou arraste a planilha para esta área
                  </span>
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <button
                  onClick={handleLoadSampleUpload}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Carregar Planilha Exemplo
                </button>
              </div>

              {/* FILA DE APROVAÇÃO (WORKFLOW) */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  Fila de Aprovação (Workflow)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Revise os arquivos enviados pelas secretarias antes de publicar nos painéis oficiais.
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 pr-3">Arquivo</th>
                        <th className="py-2.5 pr-3">Secretaria</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5 text-right">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {uploadQueue.map((item) => {
                        const badgeClass =
                          item.status === 'APROVADO'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : item.status === 'REJEITADO'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200';
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-3">
                              <p className="font-bold text-slate-800">{item.fileName}</p>
                              <p className="text-[10px] text-slate-400">
                                {item.rows} linhas · {item.uploadedAt}
                              </p>
                            </td>
                            <td className="py-3 pr-3 text-slate-600 font-medium">
                              {item.secretaria}
                            </td>
                            <td className="py-3 pr-3">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
                                {item.status}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              {item.status === 'EM_REVISAO' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleUpdateUploadStatus(item.id, 'APROVADO')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    Aprovar e Publicar
                                  </button>
                                  <button
                                    onClick={() => handleUpdateUploadStatus(item.id, 'REJEITADO')}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                                  >
                                    <XCircle className="h-3 w-3" />
                                    Rejeitar
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400 font-medium">
                                  Processado
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}