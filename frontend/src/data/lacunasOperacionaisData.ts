import {
  getIndicadoresDoIndice,
  type IndiceHomeId,
} from './indicesCatalogoHome';
import {
  calcularAlavancagemIndicador,
  type CalculoAlavancagemIndicador,
} from './pesosIndicesData';
import type {
  ApiVinculoMatrizImpacto,
  NivelImpactoOperacional,
  StatusEsteiraOperacional,
} from '../services/api';
import {
  getCompetenciaIndicador,
  type EscopoCompetencia,
} from './governancaCompetenciaData';

export type IndiceLacunaId = 'ips-2026' | 'csc-2026' | 'iegm-2024' | 'idgm-2024';
export type StatusCoberturaOperacional = 'PRONTO' | 'BACKLOG_FEPESE' | 'INEXISTENTE';

export interface VinculoOperacionalRef {
  indicador_operacional: string;
  origem: string;
  pasta_sigla: string;
  status_esteira: StatusEsteiraOperacional;
  indicador_estrategico_codigo: string;
  nivel_impacto: NivelImpactoOperacional;
}

export interface ItemLacunaOperacional {
  id: string;
  indiceId: IndiceLacunaId;
  indiceNome: string;
  codigo: string;
  nome: string;
  grupo: string;
  pastaPrincipal: string;
  pastasCorresponsaveis: string[];
  escopoCompetencia: EscopoCompetencia;
  orgaoExterno: string | null;
  status: StatusCoberturaOperacional;
  notaCobertura: string;
  alavancagem: CalculoAlavancagemIndicador;
  qtdVinculos: number;
  vinculos: VinculoOperacionalRef[];
}

export interface ResumoCoberturaGrupo {
  chave: string;
  rotulo: string;
  total: number;
  prontos: number;
  prontosPct: number;
  backlogFepese: number;
  backlogFepesePct: number;
  inexistentes: number;
  inexistentesPct: number;
  ehSitec?: boolean;
}

export interface ResultadoLacunasOperacionais {
  fonteVinculos: 'API ao vivo' | 'Escopo real FEPESE (PDF 22/12/2026)';
  totais: {
    totalAnalisado: number;
    prontos: number;
    prontosPct: number;
    backlogFepese: number;
    backlogFepesePct: number;
    inexistentes: number;
    inexistentesPct: number;
    totalVinculosBase: number;
  };
  porIndice: ResumoCoberturaGrupo[];
  porPasta: ResumoCoberturaGrupo[];
  sitecResumo: ResumoCoberturaGrupo | null;
  itens: ItemLacunaOperacional[];
  pastasDisponiveis: string[];
}

/**
 * Cópia fiel das 10 linhas estruturais de `vinculo_operacional_estrategico`
 * (backend/services/matriz_impacto.py::CATALOGO_VINCULOS_OPERACIONAIS_SEED).
 */
export const VINCULOS_OPERACIONAIS_SNAPSHOT: readonly VinculoOperacionalRef[] = [
  {
    indicador_operacional: 'Expansão e Ligações Ativas de Rede de Esgoto',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'CAJ',
    status_esteira: 'Bloqueado',
    indicador_estrategico_codigo: 'COLETA_ESGOTO_PCT',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Cronograma de Obras de Saneamento e Drenagem Urbana',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SEINFRA',
    status_esteira: 'Backlog',
    indicador_estrategico_codigo: 'COLETA_ESGOTO_PCT',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Cobertura de Equipes ESF e Agendamentos em UBSFs',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SES',
    status_esteira: 'Bloqueado',
    indicador_estrategico_codigo: 'COBERTURA_ATENCAO_BASICA_PCT',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Demanda Reprimida e Absenteísmo na Atenção Primária',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SES',
    status_esteira: 'QA',
    indicador_estrategico_codigo: 'COBERTURA_ATENCAO_BASICA_PCT',
    nivel_impacto: 'MEDIO',
  },
  {
    indicador_operacional: 'Licenciamento Ambiental para Ampliação de Rede Sanitária',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SAMA',
    status_esteira: 'Backlog',
    indicador_estrategico_codigo: 'COLETA_ESGOTO_PCT',
    nivel_impacto: 'MEDIO',
  },
  {
    indicador_operacional: 'Execução da Carteira de TI e Transformação Digital',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SITEC',
    status_esteira: 'Publicado',
    indicador_estrategico_codigo: 'PCT_DESPESA_TI_SUBFUNCAO_126',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'SLA de Viabilidade e Abertura de Empresas (Alvará Fácil)',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SDE',
    status_esteira: 'QA',
    indicador_estrategico_codigo: 'REDESIM_TEMPO_ABERTURA_HORAS',
    nivel_impacto: 'MEDIO',
  },
  {
    indicador_operacional: 'Arrecadação Própria e Eficiência de Cobrança (ISS e IPTU)',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SEFAZ',
    status_esteira: 'Publicado',
    indicador_estrategico_codigo: 'RECEITA_ORCAMENTARIA_PER_CAPITA',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Frequência Escolar e Avaliação Diagnóstica — Anos Finais',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SED',
    status_esteira: 'Backlog',
    indicador_estrategico_codigo: 'IDEB_ANOS_FINAIS',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Acompanhamento de Alfabetização e Fluxo — Anos Iniciais',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SED',
    status_esteira: 'Publicado',
    indicador_estrategico_codigo: 'IDEB_ANOS_INICIAIS',
    nivel_impacto: 'BAIXO',
  },
];

const INDICES_ANALISADOS: ReadonlyArray<{ id: IndiceLacunaId; nome: string }> = [
  { id: 'ips-2026', nome: 'IPS 2026' },
  { id: 'csc-2026', nome: 'CSC 2026' },
  { id: 'iegm-2024', nome: 'IEGM' },
  { id: 'idgm-2024', nome: 'IDGM 2024' },
];

interface IndicadorOficialIdgm2024 {
  id: string;
  codigo: string;
  nome: string;
  grupo: string;
  pastaPrincipal: string;
  pastasCorresponsaveis: string[];
  status: StatusCoberturaOperacional;
  nota: string;
  codigosVinculo?: readonly string[];
}

/**
 * 15 indicadores oficiais do IDGM 2024 (Macroplan), substituindo as 4 áreas macro
 * para apuração fiel de cobertura operacional FEPESE por Pasta (total: 154 indicadores nos 4 índices).
 */
export const INDICADORES_OFICIAIS_IDGM_2024: readonly IndicadorOficialIdgm2024[] = [
  // Educação (4 — SED)
  {
    id: 'idgm-edu-creche-0-3',
    codigo: 'IDGM_EDU_CRECHE_0_3',
    nome: 'Creche (0–3 anos)',
    grupo: 'Educação',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: [],
    status: 'BACKLOG_FEPESE',
    nota: 'SED · Pergunta mapeada em backlog na FEPESE (fila de creche 0–3 anos e vagas em CEIs)',
  },
  {
    id: 'idgm-edu-pre-escola-4-5',
    codigo: 'IDGM_EDU_PRE_ESCOLA_4_5',
    nome: 'Pré-escola (4–5 anos)',
    grupo: 'Educação',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'SED · Sem pergunta ou painel planejado pela FEPESE — precisa ser construído (Pré-escola 4–5 anos).',
  },
  {
    id: 'idgm-edu-ideb-iniciais',
    codigo: 'IDGM_EDU_IDEB_INICIAIS',
    nome: 'IDEB Anos Iniciais',
    grupo: 'Educação',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: [],
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (alfabetização, fluxo e desempenho — Anos Iniciais)',
    codigosVinculo: ['IDEB_ANOS_INICIAIS'],
  },
  {
    id: 'idgm-edu-ideb-finais',
    codigo: 'IDGM_EDU_IDEB_FINAIS',
    nome: 'IDEB Anos Finais',
    grupo: 'Educação',
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: [],
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (desempenho e fluxo escolar — Anos Finais)',
    codigosVinculo: ['IDEB_ANOS_FINAIS'],
  },

  // Saúde (4 — SES)
  {
    id: 'idgm-sau-atencao-basica',
    codigo: 'IDGM_SAU_ATENCAO_BASICA',
    nome: 'Cobertura de Atenção Básica',
    grupo: 'Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Perguntas mapeadas em backlog na FEPESE (cobertura APS, equipes ESF e filas em UBSFs)',
    codigosVinculo: ['COBERTURA_ATENCAO_BASICA_PCT'],
  },
  {
    id: 'idgm-sau-pre-natal-7',
    codigo: 'IDGM_SAU_PRE_NATAL_7',
    nome: 'Pré-natal (7+ consultas)',
    grupo: 'Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'SES (lacuna de resultado fora do escopo FEPESE) — precisa ser construído (Pré-natal 7+ consultas).',
  },
  {
    id: 'idgm-sau-mortalidade-infantil',
    codigo: 'IDGM_SAU_MORTALIDADE_INFANTIL',
    nome: 'Mortalidade infantil',
    grupo: 'Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'SES (lacuna de resultado fora do escopo FEPESE) — precisa ser construído (Mortalidade infantil).',
  },
  {
    id: 'idgm-sau-mortalidade-dcnt',
    codigo: 'IDGM_SAU_MORTALIDADE_DCNT',
    nome: 'Mortalidade prematura por DCNT (30–69 anos)',
    grupo: 'Saúde',
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'SES (lacuna de resultado fora do escopo FEPESE) — precisa ser construído (DCNT 30–69 anos).',
  },

  // Segurança (2 — SEPROT / DETRANS)
  {
    id: 'idgm-seg-homicidios',
    codigo: 'IDGM_SEG_HOMICIDIOS',
    nome: 'Homicídios',
    grupo: 'Segurança',
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: [],
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (ocorrências de segurança e violência letal)',
  },
  {
    id: 'idgm-seg-mortes-transito',
    codigo: 'IDGM_SEG_MORTES_TRANSITO',
    nome: 'Mortes no trânsito',
    grupo: 'Segurança',
    pastaPrincipal: 'DETRANS',
    pastasCorresponsaveis: [],
    status: 'PRONTO',
    nota: 'DETRANS · Painel entregue no Joinville 360 (segurança viária e óbitos no trânsito)',
  },

  // Saneamento e Sustentabilidade (5 — CAJ / SAMA)
  {
    id: 'idgm-san-abastecimento-agua',
    codigo: 'IDGM_SAN_ABASTECIMENTO_AGUA',
    nome: 'Abastecimento de água',
    grupo: 'Saneamento e Sustentabilidade',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'CAJ fora do escopo FEPESE (0 perguntas) — precisa ser construído (abastecimento de água).',
  },
  {
    id: 'idgm-san-perdas-agua',
    codigo: 'IDGM_SAN_PERDAS_AGUA',
    nome: 'Perdas de água',
    grupo: 'Saneamento e Sustentabilidade',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'CAJ fora do escopo FEPESE (0 perguntas) — precisa ser construído (perdas de água).',
  },
  {
    id: 'idgm-san-coleta-esgoto',
    codigo: 'IDGM_SAN_COLETA_ESGOTO',
    nome: 'Coleta de esgoto',
    grupo: 'Saneamento e Sustentabilidade',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: ['SEINFRA', 'SAMA'],
    status: 'INEXISTENTE',
    nota: 'CAJ fora do escopo FEPESE (0 perguntas) — precisa ser construído (coleta de esgoto).',
  },
  {
    id: 'idgm-san-tratamento-esgoto',
    codigo: 'IDGM_SAN_TRATAMENTO_ESGOTO',
    nome: 'Tratamento de esgoto',
    grupo: 'Saneamento e Sustentabilidade',
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: ['SAMA'],
    status: 'INEXISTENTE',
    nota: 'CAJ fora do escopo FEPESE (0 perguntas) — precisa ser construído (tratamento de esgoto).',
  },
  {
    id: 'idgm-san-residuos-solidos',
    codigo: 'IDGM_SAN_RESIDUOS_SOLIDOS',
    nome: 'Coleta de resíduos sólidos',
    grupo: 'Saneamento e Sustentabilidade',
    pastaPrincipal: 'SAMA',
    pastasCorresponsaveis: [],
    status: 'INEXISTENTE',
    nota: 'SAMA fora do escopo FEPESE (0 perguntas) — precisa ser construído (coleta de resíduos sólidos).',
  },
];

interface ClassificacaoFepeseIndicador {
  status: Exclude<StatusCoberturaOperacional, 'INEXISTENTE'>;
  nota: string;
  codigosVinculo?: readonly string[];
}

/**
 * Classificação auditável dos indicadores oficiais contra o escopo real da FEPESE
 * (Joinville 360 — PDF 22/12/2026: 141 perguntas prontas, 11 no banco e 265 em backlog em 9 Pastas).
 * Indicadores fora desta tabela (incluindo todas as 16 Pastas fora do escopo como CAJ, SAMA, SITEC,
 * SEPUR, SEHAB, SEINFRA e as lacunas de resultado de SES) recebem explicitamente status INEXISTENTE.
 */
const CLASSIFICACAO_FEPESE_POR_INDICADOR: Readonly<
  Record<string, ClassificacaoFepeseIndicador>
> = {
  // ===== PRONTO (Entregue no dashboard FEPESE — 141 perguntas prontas em SDE, SED, SEPROT, DETRANS, SES, SGP) =====
  // SDE (55 prontas)
  'csc-csc_eco_crescimento_empregos': {
    status: 'PRONTO',
    nota: 'SDE · Painel entregue no Joinville 360 (empregos formais e mercado de trabalho)',
  },
  'csc-csc_eco_crescimento_empresas': {
    status: 'PRONTO',
    nota: 'SDE · Painel entregue no Joinville 360 (abertura e estoque de empresas)',
  },
  'csc-csc_eco_renda_media_formal': {
    status: 'PRONTO',
    nota: 'SDE · Painel entregue no Joinville 360 (renda e massa salarial formal)',
  },
  'csc-csc_ino_tempo_abertura_empresas': {
    status: 'PRONTO',
    nota: 'SDE · Painel entregue no Joinville 360 (viabilidade e tempo de abertura — Alvará Fácil)',
    codigosVinculo: ['REDESIM_TEMPO_ABERTURA_HORAS'],
  },
  'ips-empregados_ensino_superior': {
    status: 'PRONTO',
    nota: 'SDE · Painel entregue no Joinville 360 (emprego formal por escolaridade)',
  },
  'ips-mulheres_empregadas_ensino_superior': {
    status: 'PRONTO',
    nota: 'SDE · Painel entregue no Joinville 360 (emprego formal qualificado por gênero)',
  },

  // SED (45 prontas)
  'ips-ideb_ensino_fundamental': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (alfabetização, fluxo e desempenho EF)',
    codigosVinculo: ['IDEB_ANOS_INICIAIS', 'IDEB_ANOS_FINAIS'],
  },
  'ips-abandono_ensino_fundamental': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (frequência e abandono no Ensino Fundamental)',
  },
  'csc-csc_edu_pop_idade_escolar_matriculada': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (matrículas na rede municipal)',
  },
  'csc-csc_edu_pop_feminina_matriculada': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (matrículas escolares por gênero)',
  },
  'csc-csc_edu_relacao_aluno_professor': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (quadro docente e relação estudante/professor)',
  },
  'csc-csc_edu_media_alunos_turma': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (enturmação e média de alunos por turma)',
  },
  'iegm-i-Educ': {
    status: 'PRONTO',
    nota: 'SED · 45 perguntas prontas no Joinville 360 sustentando a dimensão i-Educ',
    codigosVinculo: ['IDEB_ANOS_INICIAIS', 'IDEB_ANOS_FINAIS'],
  },

  // SEPROT (23 prontas)
  'ips-homicidios': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (ocorrências de segurança e violência letal)',
  },
  'ips-assassinatos_jovens': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (monitoramento de ocorrências letais)',
  },
  'ips-assassinatos_mulheres': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (ocorrências de segurança e violência)',
  },
  'csc-csc_seg_homicidios': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (indicadores de homicídios e segurança)',
  },
  'csc-csc_seg_feminicidios': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (ocorrências de violência contra a mulher)',
  },
  'csc-csc_soc_pop_risco_ameacas_naturais': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (Defesa Civil e áreas de risco)',
  },
  'csc-csc_soc_pop_afetada_ameacas_naturais': {
    status: 'PRONTO',
    nota: 'SEPROT · Painel entregue no Joinville 360 (ocorrências e população afetada — Defesa Civil)',
  },

  // DETRANS (4 prontas)
  'ips-mortes_acidente_transporte': {
    status: 'PRONTO',
    nota: 'DETRANS · Painel entregue no Joinville 360 (sinistros e óbitos no trânsito)',
  },
  'csc-csc_mob_mortes_transito': {
    status: 'PRONTO',
    nota: 'DETRANS · Painel entregue no Joinville 360 (segurança viária e mortes no trânsito)',
  },

  // SES (3 prontas)
  'csc-csc_sau_prontuario_eletronico': {
    status: 'PRONTO',
    nota: 'SES · Painel entregue no Joinville 360 (atendimentos e prontuário eletrônico na rede)',
  },

  // ===== BACKLOG_FEPESE (Mapeado no banco ou em backlog pela FEPESE — ainda não entregue no painel) =====
  // SED (4 banco · 42 backlog)
  'csc-csc_edu_vagas_creche_infantil': {
    status: 'BACKLOG_FEPESE',
    nota: 'SED · Pergunta mapeada em backlog (fila de creche 0–3 anos e vagas em CEIs)',
  },
  'csc-csc_edu_ideb_anos_finais': {
    status: 'PRONTO',
    nota: 'SED · Painel entregue no Joinville 360 (desempenho e fluxo escolar — Anos Finais)',
    codigosVinculo: ['IDEB_ANOS_FINAIS'],
  },
  'csc-csc_edu_dispositivos_digitais': {
    status: 'BACKLOG_FEPESE',
    nota: 'SED · Pergunta mapeada em backlog (infraestrutura digital nas escolas)',
  },
  'csc-csc_edu_escolas_banda_larga': {
    status: 'BACKLOG_FEPESE',
    nota: 'SED · Pergunta mapeada em backlog (conectividade nas unidades escolares)',
  },
  'csc-csc_soc_edificios_acessiveis_pcd': {
    status: 'BACKLOG_FEPESE',
    nota: 'SED · Pergunta mapeada em backlog (acessibilidade e estrutura física escolar)',
  },

  // SES (0 banco · 31 backlog — vacinação, APS, dengue e filas; exclui mortalidade infantil/pré-natal/DCNT)
  'ips-cobertura_vacinal_polio': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (cobertura vacinal e imunização)',
  },
  'csc-csc_sau_imunizacao_total': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (cobertura vacinal / calendário completo)',
  },
  'ips-hospitalizacoes_csap': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (cobertura APS, equipes ESF e filas em UBSFs)',
    codigosVinculo: ['COBERTURA_ATENCAO_BASICA_PCT'],
  },
  'ips-mortalidade_csap': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (atenção primária, dengue e filas assistenciais)',
    codigosVinculo: ['COBERTURA_ATENCAO_BASICA_PCT'],
  },
  'csc-csc_sau_leitos_hospitalares': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (filas, regulação e capacidade de leitos)',
  },
  'csc-csc_sau_medicos_100k': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (equipes médicas e atendimento na APS)',
  },
  'csc-csc_sau_enfermagem_100k': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · Pergunta mapeada em backlog (equipes de enfermagem e atenção primária)',
  },
  'iegm-i-Saúde': {
    status: 'BACKLOG_FEPESE',
    nota: 'SES · 31 perguntas em backlog (cobertura vacinal, APS, dengue e filas)',
    codigosVinculo: ['COBERTURA_ATENCAO_BASICA_PCT'],
  },

  // SEFAZ (5 banco · 53 backlog · 0 prontas)
  'csc-csc_eco_capag': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEFAZ · Perguntas no banco/backlog (receitas próprias, LRF e capacidade de pagamento)',
    codigosVinculo: ['RECEITA_ORCAMENTARIA_PER_CAPITA'],
  },
  'csc-csc_eco_despesas_capital': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEFAZ · Perguntas no banco/backlog (execução orçamentária e despesas de capital)',
  },
  'csc-csc_eco_reserva_desastres': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEFAZ · Perguntas em backlog (execução orçamentária e reservas fiscais)',
  },
  'iegm-i-Fiscal': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEFAZ · 5 perguntas no banco e 53 em backlog (receitas próprias, LRF e execução orçamentária)',
    codigosVinculo: ['RECEITA_ORCAMENTARIA_PER_CAPITA'],
  },

  // DETRANS (0 banco · 19 backlog)
  'csc-csc_mob_automoveis_per_capita': {
    status: 'BACKLOG_FEPESE',
    nota: 'DETRANS · Perguntas em backlog (fluidez viária e volume de veículos)',
  },
  'csc-csc_mob_veiculos_baixa_emissao': {
    status: 'BACKLOG_FEPESE',
    nota: 'DETRANS · Perguntas em backlog (fluidez viária e monitoramento de frota)',
  },

  // SAS (0 banco · 22 backlog · foco violência contra a mulher / vulnerabilidade)
  'ips-violencia_mulheres': {
    status: 'BACKLOG_FEPESE',
    nota: 'SAS · 22 perguntas em backlog (foco em violência contra a mulher e rede de proteção)',
  },
  'ips-ivcad': {
    status: 'BACKLOG_FEPESE',
    nota: 'SAS · Perguntas em backlog (vulnerabilidade socioeconômica e famílias CadÚnico)',
  },
  'csc-csc_soc_atualizacao_cadunico': {
    status: 'BACKLOG_FEPESE',
    nota: 'SAS · Perguntas em backlog (vulnerabilidade social e base CadÚnico)',
  },
  'ips-familias_situacao_rua': {
    status: 'BACKLOG_FEPESE',
    nota: 'SAS · Perguntas em backlog (vulnerabilidade e atendimento socioassistencial)',
  },
  'csc-csc_hab_sem_teto': {
    status: 'BACKLOG_FEPESE',
    nota: 'SAS · Perguntas em backlog (população em situação de rua e vulnerabilidade)',
  },
  'csc-csc_soc_despesas_servicos_sociais': {
    status: 'BACKLOG_FEPESE',
    nota: 'SAS · Perguntas em backlog (proteção social e atendimento à vulnerabilidade)',
  },

  // SDE (0 banco · 37 backlog)
  'csc-csc_eco_concentracao_empregos': {
    status: 'BACKLOG_FEPESE',
    nota: 'SDE · Perguntas em backlog (diversificação setorial da economia local)',
  },
  'csc-csc_eco_produto_per_capita': {
    status: 'BACKLOG_FEPESE',
    nota: 'SDE · Perguntas em backlog (desempenho econômico e PIB municipal)',
  },
  'csc-csc_ino_economia_criativa': {
    status: 'BACKLOG_FEPESE',
    nota: 'SDE · Perguntas em backlog (empreendedorismo, inovação e economia criativa)',
  },

  // SEPROT (0 banco · 11 backlog)
  'csc-csc_eco_perdas_desastres_pib': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEPROT · Perguntas em backlog (histórico de impactos e desastres — Defesa Civil)',
  },
  'csc-csc_eco_despesas_emergencias': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEPROT · Perguntas em backlog (planejamento e resposta a emergências)',
  },
  'csc-csc_hab_propriedades_inundadas': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEPROT · Perguntas em backlog (ocorrências de alagamentos e Defesa Civil)',
  },

  // SEGOV (0 banco · 34 backlog)
  'csc-csc_gov_participacao_eleitores': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEGOV · 34 perguntas em backlog (governança institucional e participação cidadã)',
  },
  'csc-csc_gov_mulheres_eleitas': {
    status: 'BACKLOG_FEPESE',
    nota: 'SEGOV · 34 perguntas em backlog (governança e representatividade)',
  },
};

function calcularPct(parte: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((parte / total) * 100).toFixed(1));
}

function notaInexistenteParaPasta(pasta: string, indiceId: IndiceLacunaId, id: string): string {
  if (pasta === 'CAJ' || pasta === 'SAMA') {
    return `${pasta} fora do escopo FEPESE (0 perguntas) — precisa ser construído (água, esgoto, perdas, resíduos, GEE / i-Amb).`;
  }
  if (pasta === 'SITEC') {
    return 'SITEC fora do escopo FEPESE (0 perguntas) — precisa ser construído (banda larga, 4G/5G, serviços digitais / i-GovTI).';
  }
  if (pasta === 'SEPUR' || pasta === 'SEHAB' || pasta === 'SEINFRA' || id === 'iegm-i-Cidade') {
    return `${pasta} sem cobertura operacional FEPESE — precisa ser construído (mobilidade, habitação, obras / i-Cidade).`;
  }
  if (pasta === 'SES') {
    return 'SES (lacuna de resultado fora do escopo FEPESE) — precisa ser construído (mortalidade infantil, pré-natal ou DCNT).';
  }
  if (indiceId === 'idgm-2024') {
    return 'Sem painel integrador planejado na FEPESE — precisa ser construído.';
  }
  return `Pasta ${pasta} sem pergunta ou painel planejado pela FEPESE — precisa ser construído.`;
}

export function calcularLacunasOperacionais(
  vinculosApi: ApiVinculoMatrizImpacto[] | null | undefined
): ResultadoLacunasOperacionais {
  const usaApi = Array.isArray(vinculosApi) && vinculosApi.length > 0;
  const baseVinculos: readonly VinculoOperacionalRef[] = usaApi
    ? vinculosApi.map((v) => ({
        indicador_operacional: v.indicador_operacional,
        origem: v.origem,
        pasta_sigla: v.pasta_sigla,
        status_esteira: v.status_esteira,
        indicador_estrategico_codigo: v.indicador_estrategico_codigo,
        nivel_impacto: v.nivel_impacto,
      }))
    : VINCULOS_OPERACIONAIS_SNAPSHOT;

  const vinculosPorCodigo = new Map<string, VinculoOperacionalRef[]>();
  for (const v of baseVinculos) {
    const cod = v.indicador_estrategico_codigo.trim().toUpperCase();
    const lista = vinculosPorCodigo.get(cod) ?? [];
    lista.push(v);
    vinculosPorCodigo.set(cod, lista);
  }

  const itens: ItemLacunaOperacional[] = [];
  for (const idx of INDICES_ANALISADOS) {
    if (idx.id === 'idgm-2024') {
      for (const ind of INDICADORES_OFICIAIS_IDGM_2024) {
        const vinculosEncontrados: VinculoOperacionalRef[] = [];
        const vistos = new Set<string>();
        for (const cod of ind.codigosVinculo ?? []) {
          for (const v of vinculosPorCodigo.get(cod) ?? []) {
            const chave = `${v.pasta_sigla}|${v.indicador_operacional}`;
            if (!vistos.has(chave)) {
              vistos.add(chave);
              vinculosEncontrados.push(v);
            }
          }
        }

        const compIdgm = getCompetenciaIndicador(ind.id);
        itens.push({
          id: ind.id,
          indiceId: idx.id,
          indiceNome: idx.nome,
          codigo: ind.codigo,
          nome: ind.nome,
          grupo: ind.grupo,
          pastaPrincipal: ind.pastaPrincipal,
          pastasCorresponsaveis: ind.pastasCorresponsaveis,
          escopoCompetencia: compIdgm.escopo,
          orgaoExterno: compIdgm.orgaoExterno,
          status: ind.status,
          notaCobertura: ind.nota,
          alavancagem: calcularAlavancagemIndicador({
            nome: ind.nome,
            grupo: ind.grupo,
            indiceId: idx.id,
            status: ind.status,
            pastaPrincipal: ind.pastaPrincipal,
          }),
          qtdVinculos: vinculosEncontrados.length,
          vinculos: vinculosEncontrados,
        });
      }
      continue;
    }

    const listaInd = getIndicadoresDoIndice(idx.id as IndiceHomeId);
    for (const ind of listaInd) {
      const classificacao = CLASSIFICACAO_FEPESE_POR_INDICADOR[ind.id];
      const status: StatusCoberturaOperacional = classificacao?.status ?? 'INEXISTENTE';
      const notaCobertura =
        classificacao?.nota ?? notaInexistenteParaPasta(ind.pastaPrincipal, idx.id, ind.id);

      const vinculosEncontrados: VinculoOperacionalRef[] = [];
      const vistos = new Set<string>();
      for (const cod of classificacao?.codigosVinculo ?? []) {
        for (const v of vinculosPorCodigo.get(cod) ?? []) {
          const chave = `${v.pasta_sigla}|${v.indicador_operacional}`;
          if (!vistos.has(chave)) {
            vistos.add(chave);
            vinculosEncontrados.push(v);
          }
        }
      }

      itens.push({
        id: ind.id,
        indiceId: idx.id,
        indiceNome: idx.nome,
        codigo: ind.codigo,
        nome: ind.nome,
        grupo: ind.grupo,
        pastaPrincipal: ind.pastaPrincipal,
        pastasCorresponsaveis: ind.pastasCorresponsaveis,
        escopoCompetencia: ind.escopoCompetencia,
        orgaoExterno: ind.orgaoExterno,
        status,
        notaCobertura,
        alavancagem: calcularAlavancagemIndicador({
          nome: ind.nome,
          grupo: ind.grupo,
          indiceId: idx.id,
          status,
          pastaPrincipal: ind.pastaPrincipal,
        }),
        qtdVinculos: vinculosEncontrados.length,
        vinculos: vinculosEncontrados,
      });
    }
  }

  itens.sort((a, b) => {
    if (b.alavancagem.scoreAlavancagem !== a.alavancagem.scoreAlavancagem) {
      return b.alavancagem.scoreAlavancagem - a.alavancagem.scoreAlavancagem;
    }
    if (b.alavancagem.qtdIndicesSobrepostos !== a.alavancagem.qtdIndicesSobrepostos) {
      return b.alavancagem.qtdIndicesSobrepostos - a.alavancagem.qtdIndicesSobrepostos;
    }
    const diffClp = (b.alavancagem.alertaClp ? 1 : 0) - (a.alavancagem.alertaClp ? 1 : 0);
    if (diffClp !== 0) return diffClp;
    const diffStatus = ORDEM_STATUS_CEGUEIRA[a.status] - ORDEM_STATUS_CEGUEIRA[b.status];
    if (diffStatus !== 0) return diffStatus;
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });

  const totalAnalisado = itens.length;
  const prontos = itens.filter((i) => i.status === 'PRONTO').length;
  const backlogFepese = itens.filter((i) => i.status === 'BACKLOG_FEPESE').length;
  const inexistentes = totalAnalisado - prontos - backlogFepese;

  const porIndice: ResumoCoberturaGrupo[] = INDICES_ANALISADOS.map((idx) => {
    const sub = itens.filter((i) => i.indiceId === idx.id);
    const pr = sub.filter((i) => i.status === 'PRONTO').length;
    const bk = sub.filter((i) => i.status === 'BACKLOG_FEPESE').length;
    const inx = sub.length - pr - bk;
    return {
      chave: idx.id,
      rotulo: idx.nome,
      total: sub.length,
      prontos: pr,
      prontosPct: calcularPct(pr, sub.length),
      backlogFepese: bk,
      backlogFepesePct: calcularPct(bk, sub.length),
      inexistentes: inx,
      inexistentesPct: calcularPct(inx, sub.length),
    };
  });

  const pastaMap = new Map<
    string,
    { total: number; prontos: number; backlogFepese: number }
  >();
  for (const item of itens) {
    const prev = pastaMap.get(item.pastaPrincipal) ?? {
      total: 0,
      prontos: 0,
      backlogFepese: 0,
    };
    prev.total += 1;
    if (item.status === 'PRONTO') prev.prontos += 1;
    else if (item.status === 'BACKLOG_FEPESE') prev.backlogFepese += 1;
    pastaMap.set(item.pastaPrincipal, prev);
  }

  const porPasta: ResumoCoberturaGrupo[] = Array.from(pastaMap.entries())
    .map(([pasta, stats]) => {
      const inx = stats.total - stats.prontos - stats.backlogFepese;
      return {
        chave: pasta,
        rotulo: pasta,
        total: stats.total,
        prontos: stats.prontos,
        prontosPct: calcularPct(stats.prontos, stats.total),
        backlogFepese: stats.backlogFepese,
        backlogFepesePct: calcularPct(stats.backlogFepese, stats.total),
        inexistentes: inx,
        inexistentesPct: calcularPct(inx, stats.total),
        ehSitec: pasta === 'SITEC',
      };
    })
    .sort((a, b) => {
      if (a.ehSitec && !b.ehSitec) return -1;
      if (!a.ehSitec && b.ehSitec) return 1;
      if (b.inexistentes !== a.inexistentes) return b.inexistentes - a.inexistentes;
      if (b.backlogFepese !== a.backlogFepese) return b.backlogFepese - a.backlogFepese;
      return a.rotulo.localeCompare(b.rotulo, 'pt-BR');
    });

  const sitecResumo = porPasta.find((p) => p.ehSitec) ?? null;
  const pastasDisponiveis = Array.from(pastaMap.keys()).sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  );

  return {
    fonteVinculos: usaApi ? 'API ao vivo' : 'Escopo real FEPESE (PDF 22/12/2026)',
    totais: {
      totalAnalisado,
      prontos,
      prontosPct: calcularPct(prontos, totalAnalisado),
      backlogFepese,
      backlogFepesePct: calcularPct(backlogFepese, totalAnalisado),
      inexistentes,
      inexistentesPct: calcularPct(inexistentes, totalAnalisado),
      totalVinculosBase: baseVinculos.length,
    },
    porIndice,
    porPasta,
    sitecResumo,
    itens,
    pastasDisponiveis,
  };
}

export interface PastaEscopoFepese {
  sigla: string;
  nome: string;
  total: number;
  prontas: number;
  banco: number;
  backlog: number;
  observacao?: string;
}

export interface ItemCegueiraOperacional {
  id: string;
  pastas: string;
  statusTag: string;
  temasDescobertos: string;
  destaqueSitec?: boolean;
}

export const PANORAMA_FEPESE_REAL = {
  titulo: 'Panorama Real da FEPESE (Joinville 360 — PDF 22/12/2026)',
  pastasContempladas: 9,
  totalPastas: 25,
  pastasForaEscopo: 16,
  diretorias: 25,
  totalPerguntas: 417,
  prontas: 141,
  prontasPct: 33.8,
  banco: 11,
  bancoPct: 2.6,
  backlog: 265,
  backlogPct: 63.5,
  porPasta: [
    {
      sigla: 'SDE',
      nome: 'Desenv. Econômico e Inovação',
      total: 92,
      prontas: 55,
      banco: 0,
      backlog: 37,
    },
    {
      sigla: 'SED',
      nome: 'Educação',
      total: 91,
      prontas: 45,
      banco: 4,
      backlog: 42,
    },
    {
      sigla: 'SEFAZ',
      nome: 'Fazenda',
      total: 58,
      prontas: 0,
      banco: 5,
      backlog: 53,
    },
    {
      sigla: 'SEPROT',
      nome: 'Segurança / Defesa Civil',
      total: 34,
      prontas: 23,
      banco: 0,
      backlog: 11,
    },
    {
      sigla: 'SEGOV',
      nome: 'Governo',
      total: 34,
      prontas: 0,
      banco: 0,
      backlog: 34,
    },
    {
      sigla: 'SES',
      nome: 'Saúde',
      total: 34,
      prontas: 3,
      banco: 0,
      backlog: 31,
    },
    {
      sigla: 'SGP',
      nome: 'Gestão de Pessoas',
      total: 29,
      prontas: 11,
      banco: 2,
      backlog: 16,
    },
    {
      sigla: 'DETRANS',
      nome: 'Trânsito',
      total: 23,
      prontas: 4,
      banco: 0,
      backlog: 19,
    },
    {
      sigla: 'SAS',
      nome: 'Assistência Social',
      total: 22,
      prontas: 0,
      banco: 0,
      backlog: 22,
      observacao: 'foco em violência contra a mulher',
    },
  ] as readonly PastaEscopoFepese[],
} as const;

export const CEGUEIRA_OPERACIONAL_FEPESE: readonly ItemCegueiraOperacional[] = [
  {
    id: 'caj-sama',
    pastas: 'CAJ / SAMA',
    statusTag: '0 perguntas',
    temasDescobertos:
      'Água, Perdas de água, Coleta/tratamento de esgoto, Resíduos sólidos, Emissões GEE e i-Amb (IEGM).',
  },
  {
    id: 'sitec',
    pastas: 'SITEC',
    statusTag: '0 perguntas',
    temasDescobertos:
      'Banda larga fixa, Internet móvel (4G/5G), serviços digitais, cibersegurança e i-GovTI (IEGM).',
    destaqueSitec: true,
  },
  {
    id: 'sepur-sehab-seinfra',
    pastas: 'SEPUR / SEHAB / SEINFRA',
    statusTag: '0 perguntas diretas',
    temasDescobertos:
      'Transporte coletivo, mobilidade ativa, déficit habitacional detalhado e i-Cidade (IEGM).',
  },
  {
    id: 'ses-resultado',
    pastas: 'SES',
    statusTag: 'Lacunas de resultado',
    temasDescobertos:
      'Mortalidade infantil, Pré-natal (7+ consultas) e Mortalidade prematura por DCNT.',
  },
];

export const PASTAS_DESTAQUE_CEGUEIRA = [
  'CAJ',
  'SAMA',
  'SITEC',
  'SEPUR',
  'SEHAB',
  'SEINFRA',
  'SES',
] as const;

const ORDEM_STATUS_CEGUEIRA: Record<StatusCoberturaOperacional, number> = {
  INEXISTENTE: 0,
  BACKLOG_FEPESE: 1,
  PRONTO: 2,
};

const SET_PASTAS_DESTAQUE = new Set<string>(PASTAS_DESTAQUE_CEGUEIRA);

export interface GrupoIndicadoresPasta {
  pasta: string;
  destaqueCegueira: boolean;
  ehSitec: boolean;
  total: number;
  prontos: number;
  backlogFepese: number;
  inexistentes: number;
  maiorAlavancagem: number;
  itens: ItemLacunaOperacional[];
}

export function agruparIndicadoresPorPasta(
  itens: readonly ItemLacunaOperacional[]
): GrupoIndicadoresPasta[] {
  const mapa = new Map<string, ItemLacunaOperacional[]>();
  for (const item of itens) {
    const lista = mapa.get(item.pastaPrincipal) ?? [];
    lista.push(item);
    mapa.set(item.pastaPrincipal, lista);
  }

  return Array.from(mapa.entries())
    .map(([pasta, lista]) => {
      const ordenados = [...lista].sort((a, b) => {
        if (b.alavancagem.scoreAlavancagem !== a.alavancagem.scoreAlavancagem) {
          return b.alavancagem.scoreAlavancagem - a.alavancagem.scoreAlavancagem;
        }
        const diffStatus = ORDEM_STATUS_CEGUEIRA[a.status] - ORDEM_STATUS_CEGUEIRA[b.status];
        if (diffStatus !== 0) return diffStatus;
        if (a.indiceNome !== b.indiceNome) return a.indiceNome.localeCompare(b.indiceNome, 'pt-BR');
        return a.nome.localeCompare(b.nome, 'pt-BR');
      });
      const prontos = ordenados.filter((i) => i.status === 'PRONTO').length;
      const backlogFepese = ordenados.filter((i) => i.status === 'BACKLOG_FEPESE').length;
      const inexistentes = ordenados.length - prontos - backlogFepese;
      const maiorAlavancagem = ordenados[0]?.alavancagem.scoreAlavancagem ?? 0;
      return {
        pasta,
        destaqueCegueira: SET_PASTAS_DESTAQUE.has(pasta),
        ehSitec: pasta === 'SITEC',
        total: ordenados.length,
        prontos,
        backlogFepese,
        inexistentes,
        maiorAlavancagem,
        itens: ordenados,
      };
    })
    .sort((a, b) => {
      if (b.maiorAlavancagem !== a.maiorAlavancagem) {
        return b.maiorAlavancagem - a.maiorAlavancagem;
      }
      const aPrioridade = a.destaqueCegueira && a.inexistentes > 0;
      const bPrioridade = b.destaqueCegueira && b.inexistentes > 0;
      if (aPrioridade && !bPrioridade) return -1;
      if (!aPrioridade && bPrioridade) return 1;
      if (b.inexistentes !== a.inexistentes) return b.inexistentes - a.inexistentes;
      if (b.backlogFepese !== a.backlogFepese) return b.backlogFepese - a.backlogFepese;
      return a.pasta.localeCompare(b.pasta, 'pt-BR');
    });
}

export interface ItemCoberturaPastaDetalhe extends ItemLacunaOperacional {
  papelNaPasta: 'Titular' | 'Corresponsável';
}

export interface CoberturaIndicadoresDaPasta {
  sigla: string;
  destaqueCegueira: boolean;
  total: number;
  qtdTitular: number;
  qtdCorresponsavel: number;
  qtdCompartilhados: number;
  prontos: number;
  backlogFepese: number;
  inexistentes: number;
  top3MaiorImpacto: ItemCoberturaPastaDetalhe[];
  itens: ItemCoberturaPastaDetalhe[];
  itensExternos: ItemCoberturaPastaDetalhe[];
}

export function getIndicadoresCoberturaPorPasta(
  resultado: ResultadoLacunasOperacionais,
  sigla: string
): CoberturaIndicadoresDaPasta {
  const siglaNorm = sigla.trim().toUpperCase();
  const internos: ItemCoberturaPastaDetalhe[] = [];
  const externos: ItemCoberturaPastaDetalhe[] = [];

  for (const item of resultado.itens) {
    let papel: 'Titular' | 'Corresponsável' | null = null;
    if (item.pastaPrincipal === siglaNorm) {
      papel = 'Titular';
    } else if (item.pastasCorresponsaveis.includes(siglaNorm)) {
      papel = 'Corresponsável';
    }
    if (!papel) continue;

    const detalhe: ItemCoberturaPastaDetalhe = { ...item, papelNaPasta: papel };
    if (item.escopoCompetencia === 'EXTERNA') {
      externos.push(detalhe);
    } else {
      internos.push(detalhe);
    }
  }

  const ordenar = (a: ItemCoberturaPastaDetalhe, b: ItemCoberturaPastaDetalhe) => {
    if (b.alavancagem.scoreAlavancagem !== a.alavancagem.scoreAlavancagem) {
      return b.alavancagem.scoreAlavancagem - a.alavancagem.scoreAlavancagem;
    }
    if (a.papelNaPasta !== b.papelNaPasta) return a.papelNaPasta === 'Titular' ? -1 : 1;
    const diffStatus = ORDEM_STATUS_CEGUEIRA[a.status] - ORDEM_STATUS_CEGUEIRA[b.status];
    if (diffStatus !== 0) return diffStatus;
    if (a.indiceNome !== b.indiceNome) return a.indiceNome.localeCompare(b.indiceNome, 'pt-BR');
    return a.nome.localeCompare(b.nome, 'pt-BR');
  };

  internos.sort(ordenar);
  externos.sort(ordenar);

  const prontos = internos.filter((i) => i.status === 'PRONTO').length;
  const backlogFepese = internos.filter((i) => i.status === 'BACKLOG_FEPESE').length;
  const inexistentes = internos.length - prontos - backlogFepese;
  const qtdTitular = internos.filter((i) => i.papelNaPasta === 'Titular').length;
  const qtdCorresponsavel = internos.length - qtdTitular;
  const qtdCompartilhados = internos.filter((i) => i.escopoCompetencia === 'COMPARTILHADA').length;

  return {
    sigla: siglaNorm,
    destaqueCegueira: SET_PASTAS_DESTAQUE.has(siglaNorm),
    total: internos.length,
    qtdTitular,
    qtdCorresponsavel,
    qtdCompartilhados,
    prontos,
    backlogFepese,
    inexistentes,
    top3MaiorImpacto: internos.slice(0, 3),
    itens: internos,
    itensExternos: externos,
  };
}


