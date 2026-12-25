import type { SecretariaTipo, OkrStatusApi } from '../services/api';
import type { StatusCoberturaOperacional } from './lacunasOperacionaisData';
import type { CongressLink } from '../types/pastaConsultor';

export interface PastaCatalogoItem {
  id: number;
  sigla: string;
  nome: string;
  tipo: SecretariaTipo;
}

export const PASTAS_JOINVILLE_CATALOGO: readonly PastaCatalogoItem[] = [
  // Administração Direta (21 Pastas — SITEC como unidade de referência)
  { id: 1, sigla: 'SITEC', nome: 'Secretaria de Inovação e Tecnologia', tipo: 'DIRETA' },
  { id: 2, sigla: 'SAP', nome: 'Secretaria de Administração e Planejamento', tipo: 'DIRETA' },
  { id: 3, sigla: 'SGP', nome: 'Secretaria de Gestão de Pessoas', tipo: 'DIRETA' },
  { id: 4, sigla: 'SEGOV', nome: 'Secretaria de Governo', tipo: 'DIRETA' },
  { id: 5, sigla: 'SECOM', nome: 'Secretaria de Comunicação', tipo: 'DIRETA' },
  { id: 6, sigla: 'PGM', nome: 'Procuradoria-Geral do Município', tipo: 'DIRETA' },
  { id: 7, sigla: 'CGM', nome: 'Controladoria-Geral do Município', tipo: 'DIRETA' },
  { id: 8, sigla: 'GAP', nome: 'Gabinete do Prefeito', tipo: 'DIRETA' },
  { id: 9, sigla: 'GVP', nome: 'Gabinete do Vice-Prefeito', tipo: 'DIRETA' },
  { id: 10, sigla: 'SES', nome: 'Secretaria da Saúde', tipo: 'DIRETA' },
  { id: 11, sigla: 'SED', nome: 'Secretaria de Educação', tipo: 'DIRETA' },
  { id: 12, sigla: 'SEFAZ', nome: 'Secretaria da Fazenda', tipo: 'DIRETA' },
  { id: 13, sigla: 'SEINFRA', nome: 'Secretaria de Infraestrutura Urbana', tipo: 'DIRETA' },
  { id: 14, sigla: 'SAMA', nome: 'Secretaria de Meio Ambiente', tipo: 'DIRETA' },
  { id: 15, sigla: 'SDE', nome: 'Secretaria de Desenvolvimento Econômico', tipo: 'DIRETA' },
  { id: 16, sigla: 'SEPUR', nome: 'Secretaria de Pesquisa e Planejamento Urbano', tipo: 'DIRETA' },
  { id: 17, sigla: 'SEPROT', nome: 'Secretaria de Proteção Civil e Segurança Pública', tipo: 'DIRETA' },
  { id: 18, sigla: 'SAS', nome: 'Secretaria de Assistência Social', tipo: 'DIRETA' },
  { id: 19, sigla: 'SEHAB', nome: 'Secretaria de Habitação', tipo: 'DIRETA' },
  { id: 20, sigla: 'SECULT', nome: 'Secretaria de Cultura e Turismo', tipo: 'DIRETA' },
  { id: 21, sigla: 'SESPORTE', nome: 'Secretaria de Esportes', tipo: 'DIRETA' },
  // Administração Indireta (4 entidades)
  { id: 22, sigla: 'CAJ', nome: 'Companhia Águas de Joinville', tipo: 'INDIRETA' },
  { id: 23, sigla: 'DETRANS', nome: 'Departamento de Trânsito de Joinville', tipo: 'INDIRETA' },
  { id: 24, sigla: 'HMSJ', nome: 'Hospital Municipal São José', tipo: 'INDIRETA' },
  {
    id: 25,
    sigla: 'IPREVILLE',
    nome: 'Instituto de Previdência Social dos Servidores Públicos do Município de Joinville',
    tipo: 'INDIRETA',
  },
];

export type OkrOrigemLocal =
  | 'ALAVANCA_RANKING'
  | 'CONSULTOR_PASTA'
  | 'MANUAL'
  | 'REFERENCIA_JOINVILLE';

export interface KeyResultSalvo {
  id: string;
  descricao: string;
  progressoPct: number; // 0 a 100
  metaTexto?: string;
  baselineTexto?: string | null; // Preserva null explícito quando sem baseline
}

export interface OkrSalvoPasta {
  id: string;
  pastaSigla: string;
  pastaNome: string;
  pastaTipo: SecretariaTipo;
  objetivo: string;
  cicloReferencia: string;
  status: OkrStatusApi;
  origem: OkrOrigemLocal;
  indiceOrigem?: string | null;
  indicadorOrigem?: string;
  indicadorEstrategicoId?: string | null;
  indicadorOperacionalNome?: string | null;
  scoreAlavancagem?: number;
  statusFepese?: StatusCoberturaOperacional;
  indicesImpactados?: string[];
  alertaClpPilar?: string;
  congressLink?: CongressLink;
  krs: KeyResultSalvo[];
  criadoEm: string;
  atualizadoEm: string;
}

export type PeriodicidadeOperacional =
  | 'Semanal'
  | 'Quinzenal'
  | 'Mensal'
  | 'Trimestral'
  | 'Anual';

export interface IndicadorOperacionalDerivado {
  id: string;
  indicadorEstrategicoId: string;
  indicadorEstrategicoNome: string;
  indiceOrigem: string;
  pastaSigla: string;
  nome: string;
  unidade: string;
  periodicidade: PeriodicidadeOperacional;
  baseline: string | null;
  meta: string | null;
  okrIdVinculado: string | null;
  criadoEm: string;
}

export function criarCongressLinkVazio(): CongressLink {
  return {
    congressProjetoId: null,
    congressUrl: null,
    statusSincronizacao: 'nao_vinculado',
    ultimoSyncEm: null,
    percentualExecucaoCongress: null,
  };
}

export const OKRS_LOCAL_STORAGE_KEY = 'citinsight_okrs_pastas_v1';
export const OKRS_UPDATED_EVENT = 'citinsight-okrs-updated';
export const OPERACIONAIS_DERIVADOS_STORAGE_KEY = 'citinsight_operacionais_derivados_v1';
export const OPERACIONAIS_UPDATED_EVENT = 'citinsight-operacionais-updated';

export function getPastaPorSigla(sigla: string): PastaCatalogoItem {
  const normalizada = sigla.trim().toUpperCase().split('/')[0];
  return (
    PASTAS_JOINVILLE_CATALOGO.find((p) => p.sigla === normalizada) ?? {
      id: 99,
      sigla: normalizada || 'SEGOV',
      nome: normalizada || 'Pasta Municipal',
      tipo: 'DIRETA',
    }
  );
}

export function calcularProgressoOkr(okr: OkrSalvoPasta): number {
  if (okr.krs.length === 0) {
    return okr.status === 'CONCLUIDO' ? 100 : okr.status === 'EM_ANDAMENTO' ? 50 : 0;
  }
  const soma = okr.krs.reduce((acc, kr) => acc + Math.max(0, Math.min(100, kr.progressoPct)), 0);
  return Math.round(soma / okr.krs.length);
}

/** Modelos de redação, carregados só a pedido. Não representam metas pactuadas nem avanço real. */
const OKRS_MODELO: OkrSalvoPasta[] = [
  {
    id: 'seed-sitec-telecom',
    pastaSigla: 'SITEC',
    pastaNome: 'Secretaria de Inovação e Tecnologia',
    pastaTipo: 'DIRETA',
    objetivo:
      'Romper a cegueira operacional em conectividade e serviços digitais para tirar Telecomunicações (277º no CLP 2025) da zona crítica.',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Cobertura de fibra óptica, 5G e serviços públicos digitais (i-GovTI)',
    scoreAlavancagem: 92,
    statusFepese: 'INEXISTENTE',
    indicesImpactados: ['CLP 2025', 'CSC 2026', 'IPS 2026', 'IEGM'],
    alertaClpPilar: 'Telecomunicações (277º)',
    krs: [
      {
        id: 'kr-sitec-1',
        descricao:
          'Implantar painel operacional mensal na FEPESE monitorando cobertura 5G/fibra, acessos banda larga e digitalização de serviços públicos',
        progressoPct: 0,
        metaTexto: '100% dos indicadores de TI/Telecom monitorados',
      },
      {
        id: 'kr-sitec-2',
        descricao:
          'Acelerar licenciamento de antenas e digitalizar 85% dos serviços prioritários elevando o pilar Telecomunicações em +12 pts no CLP',
        progressoPct: 0,
        metaTexto: 'Sair de 277º para Top 150 no CLP',
      },
    ],
    criadoEm: '2026-01-15T10:00:00.000Z',
    atualizadoEm: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 'seed-caj-saneamento',
    pastaSigla: 'CAJ',
    pastaNome: 'Companhia Águas de Joinville',
    pastaTipo: 'INDIRETA',
    objetivo:
      'Elevar a cobertura de coleta/tratamento de esgoto e reduzir perdas hídricas com impacto simultâneo nos 5 rankings estratégicos.',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Coleta e tratamento de esgoto / Perdas na distribuição de água',
    scoreAlavancagem: 100,
    statusFepese: 'INEXISTENTE',
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2025'],
    alertaClpPilar: 'Saneamento (234º)',
    krs: [
      {
        id: 'kr-caj-1',
        descricao:
          'Integrar série mensal SNIS/CAJ de perdas hídricas e ligações de esgoto no Joinville 360 com metas por bairro',
        progressoPct: 0,
        metaTexto: 'Painel operacional ativo na CAJ',
      },
      {
        id: 'kr-caj-2',
        descricao:
          'Reduzir perdas de água em 4 p.p. e ampliar cobertura de esgoto em +6 p.p., impulsionando Saneamento (234º no CLP)',
        progressoPct: 0,
        metaTexto: '+6 p.p. esgoto / -4 p.p. perdas',
      },
    ],
    criadoEm: '2026-01-15T10:05:00.000Z',
    atualizadoEm: '2026-01-15T10:05:00.000Z',
  },
  {
    id: 'seed-sed-creches',
    pastaSigla: 'SED',
    pastaNome: 'Secretaria de Educação',
    pastaTipo: 'DIRETA',
    objetivo:
      'Destravar o acesso à educação infantil (0–3 anos) e consolidar o desempenho do IDEB para recuperar Acesso à Educação (241º no CLP).',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Taxa de matrícula em creche (0–3 anos) e tempo integral',
    scoreAlavancagem: 88,
    statusFepese: 'BACKLOG_FEPESE',
    indicesImpactados: ['IDGM 2024', 'CLP 2025', 'IPS 2026', 'IEGM'],
    alertaClpPilar: 'Acesso à educação (241º)',
    krs: [
      {
        id: 'kr-sed-1',
        descricao:
          'Publicar o painel já mapeado em backlog na FEPESE da fila nominal de creches (0–3 anos) por região',
        progressoPct: 0,
        metaTexto: 'Painel fila 0–3 anos em produção',
      },
      {
        id: 'kr-sed-2',
        descricao:
          'Ampliar em 1.800 vagas a oferta de creche (rede própria + conveniada) reduzindo o déficit de acesso em 25%',
        progressoPct: 0,
        metaTexto: '+1.800 vagas de creche',
      },
    ],
    criadoEm: '2026-01-15T10:10:00.000Z',
    atualizadoEm: '2026-01-15T10:10:00.000Z',
  },
  {
    id: 'seed-ses-atencao-basica',
    pastaSigla: 'SES',
    pastaNome: 'Secretaria da Saúde',
    pastaTipo: 'DIRETA',
    objetivo:
      'Reverter a queda em Acesso à Saúde (-178 posições no CLP 2025) fortalecendo Atenção Primária, pré-natal e cobertura vacinal.',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Cobertura de Atenção Básica, pré-natal (7+ consultas) e mortalidade infantil',
    scoreAlavancagem: 96,
    statusFepese: 'BACKLOG_FEPESE',
    indicesImpactados: ['IPS 2026', 'IDGM 2024', 'CLP 2025', 'IEGM'],
    alertaClpPilar: 'Acesso à saúde (198º)',
    krs: [
      {
        id: 'kr-ses-1',
        descricao:
          'Ativar no painel FEPESE o monitoramento semanal de cobertura de APS, vacinação e fila de pré-natal por UBSF',
        progressoPct: 0,
        metaTexto: 'Monitoramento semanal em 100% das UBSFs',
      },
      {
        id: 'kr-ses-2',
        descricao:
          'Elevar cobertura de Atenção Primária acima de 75% e atingir 88% de gestantes com 7+ consultas de pré-natal',
        progressoPct: 0,
        metaTexto: 'APS > 75% · Pré-natal 7+ >= 88%',
      },
    ],
    criadoEm: '2026-01-15T10:15:00.000Z',
    atualizadoEm: '2026-01-15T10:15:00.000Z',
  },
  {
    id: 'seed-sefaz-fiscal',
    pastaSigla: 'SEFAZ',
    pastaNome: 'Secretaria da Fazenda',
    pastaTipo: 'DIRETA',
    objetivo:
      'Fortalecer a sustentabilidade fiscal e a autonomia de receita própria para avançar acima da 100ª posição no CLP 2025 (128º).',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Sustentabilidade fiscal, autonomia de receita própria e i-Fiscal',
    scoreAlavancagem: 84,
    statusFepese: 'BACKLOG_FEPESE',
    indicesImpactados: ['CLP 2025', 'IEGM', 'CSC 2026'],
    alertaClpPilar: 'Sustentabilidade fiscal (128º)',
    krs: [
      {
        id: 'kr-sefaz-1',
        descricao:
          'Entregar os 5 indicadores fiscais já disponíveis no banco da FEPESE em painel executivo de execução orçamentária e LRF',
        progressoPct: 0,
        metaTexto: '5 painéis fiscais entregues',
      },
      {
        id: 'kr-sefaz-2',
        descricao:
          'Ampliar eficiência de arrecadação própria em +6% real e elevar taxa de investimento acima da mediana do porte',
        progressoPct: 0,
        metaTexto: '+6% arrecadação própria',
      },
    ],
    criadoEm: '2026-01-15T10:20:00.000Z',
    atualizadoEm: '2026-01-15T10:20:00.000Z',
  },
];

function emitirAtualizacaoOkrs(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OKRS_UPDATED_EVENT));
  }
}

/** Versões antigas gravavam os modelos com progresso fictício. Descarta os que nunca foram editados. */
function ehModeloAntigoSemEdicao(okr: OkrSalvoPasta): boolean {
  const modelo = OKRS_MODELO.find((item) => item.id === okr.id);
  return (
    modelo !== undefined &&
    okr.atualizadoEm === okr.criadoEm &&
    okr.krs.some((kr) => kr.progressoPct > 0)
  );
}

export function carregarOkrsLocais(): OkrSalvoPasta[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OKRS_LOCAL_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return (parsed as OkrSalvoPasta[]).filter((okr) => !ehModeloAntigoSemEdicao(okr));
  } catch {
    return [];
  }
}

function persistirOkrsLocais(lista: OkrSalvoPasta[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OKRS_LOCAL_STORAGE_KEY, JSON.stringify(lista));
    emitirAtualizacaoOkrs();
  } catch {
    // Ignora quota/storage indisponível em modo restrito
  }
}

export interface NovoOkrInput {
  pastaSigla: string;
  objetivo: string;
  cicloReferencia?: string;
  status?: OkrStatusApi;
  origem: OkrOrigemLocal;
  indiceOrigem?: string | null;
  indicadorOrigem?: string;
  indicadorEstrategicoId?: string | null;
  indicadorOperacionalNome?: string | null;
  scoreAlavancagem?: number;
  statusFepese?: StatusCoberturaOperacional;
  indicesImpactados?: string[];
  alertaClpPilar?: string;
  congressLink?: CongressLink;
  krs: Array<{
    descricao: string;
    progressoPct?: number;
    metaTexto?: string;
    baselineTexto?: string | null;
  }>;
}

export function salvarOkrLocal(input: NovoOkrInput): OkrSalvoPasta {
  const atual = carregarOkrsLocais();
  const pasta = getPastaPorSigla(input.pastaSigla);
  const agora = new Date().toISOString();
  const novo: OkrSalvoPasta = {
    id: `okr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    pastaSigla: pasta.sigla,
    pastaNome: pasta.nome,
    pastaTipo: pasta.tipo,
    objetivo: input.objetivo.trim(),
    cicloReferencia: input.cicloReferencia?.trim() || '2026-Q1/Q2',
    status: input.status ?? 'PLANEJADO',
    origem: input.origem,
    indiceOrigem: input.indiceOrigem ?? null,
    indicadorOrigem: input.indicadorOrigem,
    indicadorEstrategicoId: input.indicadorEstrategicoId ?? null,
    indicadorOperacionalNome:
      input.indicadorOperacionalNome && input.indicadorOperacionalNome.trim().length > 0
        ? input.indicadorOperacionalNome.trim()
        : null,
    scoreAlavancagem: input.scoreAlavancagem,
    statusFepese: input.statusFepese,
    indicesImpactados: input.indicesImpactados,
    alertaClpPilar: input.alertaClpPilar,
    congressLink: input.congressLink ?? criarCongressLinkVazio(),
    krs: input.krs
      .filter((kr) => kr.descricao.trim().length > 0)
      .map((kr, idx) => ({
        id: `kr-${Date.now()}-${idx}`,
        descricao: kr.descricao.trim(),
        progressoPct: Math.max(0, Math.min(100, kr.progressoPct ?? 0)),
        metaTexto: kr.metaTexto?.trim() || undefined,
        baselineTexto:
          kr.baselineTexto && kr.baselineTexto.trim().length > 0
            ? kr.baselineTexto.trim()
            : null,
      })),
    criadoEm: agora,
    atualizadoEm: agora,
  };
  persistirOkrsLocais([novo, ...atual]);
  return novo;
}

export function atualizarOkrLocal(
  id: string,
  patch: Partial<Omit<OkrSalvoPasta, 'id' | 'criadoEm'>>
): OkrSalvoPasta[] {
  const atual = carregarOkrsLocais();
  const agora = new Date().toISOString();
  const proximo = atual.map((item) => {
    if (item.id !== id) return item;
    const pasta = patch.pastaSigla ? getPastaPorSigla(patch.pastaSigla) : null;
    return {
      ...item,
      ...patch,
      pastaSigla: pasta ? pasta.sigla : item.pastaSigla,
      pastaNome: pasta ? pasta.nome : item.pastaNome,
      pastaTipo: pasta ? pasta.tipo : item.pastaTipo,
      atualizadoEm: agora,
    };
  });
  persistirOkrsLocais(proximo);
  return proximo;
}

export function excluirOkrLocal(id: string): OkrSalvoPasta[] {
  const proximo = carregarOkrsLocais().filter((item) => item.id !== id);
  persistirOkrsLocais(proximo);
  return proximo;
}

/** Acrescenta os modelos que ainda não estão na lista, sem apagar metas existentes. */
export function carregarOkrsModelo(): OkrSalvoPasta[] {
  const atuais = carregarOkrsLocais();
  const ids = new Set(atuais.map((okr) => okr.id));
  const proximo = [...atuais, ...OKRS_MODELO.filter((okr) => !ids.has(okr.id))];
  persistirOkrsLocais(proximo);
  return proximo;
}

function emitirAtualizacaoOperacionais(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPERACIONAIS_UPDATED_EVENT));
  }
}

export function carregarOperacionaisDerivados(): IndicadorOperacionalDerivado[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OPERACIONAIS_DERIVADOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IndicadorOperacionalDerivado[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistirOperacionaisDerivados(lista: IndicadorOperacionalDerivado[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OPERACIONAIS_DERIVADOS_STORAGE_KEY, JSON.stringify(lista));
    emitirAtualizacaoOperacionais();
  } catch {
    // Ignora quota/storage indisponível em modo restrito
  }
}

export interface NovoOperacionalDerivadoInput {
  indicadorEstrategicoId: string;
  indicadorEstrategicoNome: string;
  indiceOrigem: string;
  pastaSigla: string;
  nome: string;
  unidade?: string;
  periodicidade?: PeriodicidadeOperacional;
  baseline?: string | null;
  meta?: string | null;
  okrIdVinculado?: string | null;
}

export function salvarOperacionalDerivado(
  input: NovoOperacionalDerivadoInput
): IndicadorOperacionalDerivado {
  const atual = carregarOperacionaisDerivados();
  const pasta = getPastaPorSigla(input.pastaSigla);
  const novo: IndicadorOperacionalDerivado = {
    id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    indicadorEstrategicoId: input.indicadorEstrategicoId,
    indicadorEstrategicoNome: input.indicadorEstrategicoNome,
    indiceOrigem: input.indiceOrigem,
    pastaSigla: pasta.sigla,
    nome: input.nome.trim(),
    unidade: input.unidade?.trim() || 'unid.',
    periodicidade: input.periodicidade ?? 'Mensal',
    baseline:
      input.baseline && input.baseline.trim().length > 0 ? input.baseline.trim() : null,
    meta: input.meta && input.meta.trim().length > 0 ? input.meta.trim() : null,
    okrIdVinculado: input.okrIdVinculado ?? null,
    criadoEm: new Date().toISOString(),
  };
  persistirOperacionaisDerivados([novo, ...atual]);
  return novo;
}

export function excluirOperacionalDerivado(id: string): IndicadorOperacionalDerivado[] {
  const proximo = carregarOperacionaisDerivados().filter((item) => item.id !== id);
  persistirOperacionaisDerivados(proximo);
  return proximo;
}
