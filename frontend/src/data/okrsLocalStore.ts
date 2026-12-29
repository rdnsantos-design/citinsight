import type { SecretariaTipo, OkrStatusApi } from '../services/api';
import type { StatusCoberturaOperacional } from './lacunasOperacionaisData';
import type { CongressLink } from '../types/pastaConsultor';
import {
  ErroMetas,
  conferirCodigoMetasApi,
  excluirMetaApi,
  excluirOperacionalApi,
  listarMetasApi,
  proporMetaApi,
  salvarMetaApi,
  salvarOperacionalApi,
  type MetaParaSalvar,
  type PropostaOkr,
} from '../services/metasApi';
import { definirCodigoEdicaoMetas } from '../services/api';

export interface PastaCatalogoItem {
  id: number;
  sigla: string;
  nome: string;
  tipo: SecretariaTipo;
}

export const PASTAS_JOINVILLE_CATALOGO: readonly PastaCatalogoItem[] = [
  // Administração Direta (21 Pastas — SITEC como unidade de referência)
  { id: 1, sigla: 'SITEC', nome: 'Pasta de Inovação e Tecnologia', tipo: 'DIRETA' },
  { id: 2, sigla: 'SAP', nome: 'Pasta de Administração e Planejamento', tipo: 'DIRETA' },
  { id: 3, sigla: 'SGP', nome: 'Pasta de Gestão de Pessoas', tipo: 'DIRETA' },
  { id: 4, sigla: 'SEGOV', nome: 'Pasta de Governo', tipo: 'DIRETA' },
  { id: 5, sigla: 'SECOM', nome: 'Pasta de Comunicação', tipo: 'DIRETA' },
  { id: 6, sigla: 'PGM', nome: 'Procuradoria-Geral do Município', tipo: 'DIRETA' },
  { id: 7, sigla: 'CGM', nome: 'Controladoria-Geral do Município', tipo: 'DIRETA' },
  { id: 8, sigla: 'GAP', nome: 'Gabinete do Prefeito', tipo: 'DIRETA' },
  { id: 9, sigla: 'GVP', nome: 'Gabinete do Vice-Prefeito', tipo: 'DIRETA' },
  { id: 10, sigla: 'SES', nome: 'Pasta da Saúde', tipo: 'DIRETA' },
  { id: 11, sigla: 'SED', nome: 'Pasta de Educação', tipo: 'DIRETA' },
  { id: 12, sigla: 'SEFAZ', nome: 'Pasta da Fazenda', tipo: 'DIRETA' },
  { id: 13, sigla: 'SEINFRA', nome: 'Pasta de Infraestrutura Urbana', tipo: 'DIRETA' },
  { id: 14, sigla: 'SAMA', nome: 'Pasta de Meio Ambiente', tipo: 'DIRETA' },
  { id: 15, sigla: 'SDE', nome: 'Pasta de Desenvolvimento Econômico', tipo: 'DIRETA' },
  { id: 16, sigla: 'SEPUR', nome: 'Pasta de Pesquisa e Planejamento Urbano', tipo: 'DIRETA' },
  { id: 17, sigla: 'SEPROT', nome: 'Pasta de Proteção Civil e Segurança Pública', tipo: 'DIRETA' },
  { id: 18, sigla: 'SAS', nome: 'Pasta de Assistência Social', tipo: 'DIRETA' },
  { id: 19, sigla: 'SEHAB', nome: 'Pasta de Habitação', tipo: 'DIRETA' },
  { id: 20, sigla: 'SECULT', nome: 'Pasta de Cultura e Turismo', tipo: 'DIRETA' },
  { id: 21, sigla: 'SESPORTE', nome: 'Pasta de Esportes', tipo: 'DIRETA' },
  // Administração Indireta (3 entidades)
  { id: 22, sigla: 'CAJ', nome: 'Companhia Águas de Joinville', tipo: 'INDIRETA' },
  { id: 23, sigla: 'DETRANS', nome: 'Departamento de Trânsito de Joinville', tipo: 'INDIRETA' },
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
  progressoPct: number | null; // 0 a 100; null quando não há como calcular
  metaTexto?: string | null;
  baselineTexto?: string | null; // Preserva null explícito quando sem baseline
  valorAlvo?: number | null;
  unidadeAlvo?: string | null;
  valorInicial?: number | null;
  valorAtual?: number | null;
  medidoEm?: string | null; // AAAA-MM-DD
}

/** Ação proposta para mover o indicador. A execução fica no sistema de projetos. */
export interface AcaoPlano {
  acao: string;
  fontes: Array<{ titulo: string; url: string; situacao: 'aguardando_revisao' | 'revisada' }>;
}

export interface OkrSalvoPasta {
  id: string;
  versao?: number | null; // null: meta criada fora desta tela, só para consulta
  pastaSigla: string;
  pastaNome: string;
  pastaTipo: SecretariaTipo;
  objetivo: string;
  cicloReferencia: string;
  responsavel?: string | null;
  prazo?: string | null; // AAAA-MM-DD
  status: OkrStatusApi;
  origem: OkrOrigemLocal;
  indiceOrigem?: string | null;
  indicadorOrigem?: string | null;
  indicadorEstrategicoId?: string | null;
  indicadorOperacionalNome?: string | null;
  scoreAlavancagem?: number;
  statusFepese?: StatusCoberturaOperacional;
  indicesImpactados?: string[];
  alertaClpPilar?: string | null;
  congressLink?: CongressLink;
  krs: KeyResultSalvo[];
  planoAcao?: AcaoPlano[] | null;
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

/** Metas gravadas só neste navegador por versões antigas. Servem apenas para envio ao servidor. */
const METAS_ANTIGAS_STORAGE_KEY = 'citinsight_okrs_pastas_v1';
/** Última leitura do servidor, usada enquanto ele não responde. */
const METAS_CACHE_STORAGE_KEY = 'citinsight_metas_servidor_v1';
const METAS_CODIGO_SESSION_KEY = 'citinsight_metas_codigo';
export const OKRS_UPDATED_EVENT = 'citinsight-okrs-updated';
/** Indicadores operacionais gravados só neste navegador por versões antigas. */
const OPERACIONAIS_ANTIGOS_STORAGE_KEY = 'citinsight_operacionais_derivados_v1';
const OPERACIONAIS_CACHE_STORAGE_KEY = 'citinsight_operacionais_servidor_v1';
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

/** Média dos resultados-chave com progresso informado. Sem nenhum, devolve null em vez de estimar. */
export function calcularProgressoOkr(okr: OkrSalvoPasta): number | null {
  const valores = okr.krs
    .map((kr) => kr.progressoPct)
    .filter((valor): valor is number => valor !== null)
    .map((valor) => Math.max(0, Math.min(100, valor)));
  if (valores.length === 0) return null;
  return Math.round(valores.reduce((acc, valor) => acc + valor, 0) / valores.length);
}

export function calcularProgressoMedio(okrs: OkrSalvoPasta[]): number | null {
  const valores = okrs.map(calcularProgressoOkr).filter((valor): valor is number => valor !== null);
  if (valores.length === 0) return null;
  return Math.round(valores.reduce((acc, valor) => acc + valor, 0) / valores.length);
}

/** Só conclui quando todos os resultados foram medidos e chegaram ao alvo. */
export function statusPeloProgresso(krs: KeyResultSalvo[]): OkrStatusApi {
  // Número acompanhado sem alvo não tem a que chegar, então não segura a conclusão.
  const comAlvo = krs.filter((kr) => typeof kr.valorAlvo === 'number' || !kr.unidadeAlvo);
  if (comAlvo.length > 0 && comAlvo.every((kr) => kr.progressoPct === 100)) return 'CONCLUIDO';
  return krs.some((kr) => (kr.progressoPct ?? 0) > 0 || typeof kr.valorAtual === 'number')
    ? 'EM_ANDAMENTO'
    : 'PLANEJADO';
}

/** Semestre em que a meta será trabalhada: no último mês de um semestre, já sugere o próximo. */
export function cicloPadrao(hoje = new Date()): string {
  const data = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
  return `${data.getFullYear()}-${data.getMonth() < 6 ? 'Q1/Q2' : 'Q3/Q4'}`;
}

/** Último dia do ciclo padrão (AAAA-MM-DD). */
export function fimDoCicloPadrao(): string {
  const [ano, semestre] = cicloPadrao().split('-');
  return `${ano}-${semestre === 'Q1/Q2' ? '06-30' : '12-31'}`;
}

/** Modelos de redação, usados só para preencher o formulário. Não representam metas pactuadas nem avanço real. */
const OKRS_MODELO: OkrSalvoPasta[] = [
  {
    id: 'seed-sitec-telecom',
    pastaSigla: 'SITEC',
    pastaNome: 'Pasta de Inovação e Tecnologia',
    pastaTipo: 'DIRETA',
    objetivo:
      'Romper a cegueira operacional em conectividade e serviços digitais para tirar Telecomunicações (253º no CLP 2026) da zona crítica.',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Cobertura de fibra óptica, 5G e serviços públicos digitais (i-GovTI)',
    scoreAlavancagem: 92,
    statusFepese: 'INEXISTENTE',
    indicesImpactados: ['CLP 2026', 'CSC 2026', 'IPS 2026', 'IEGM'],
    alertaClpPilar: 'Telecomunicações (253º)',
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
        metaTexto: 'Sair de 253º para Top 150 no CLP',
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
    indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2026'],
    alertaClpPilar: 'Saneamento (214º)',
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
          'Reduzir perdas de água em 4 p.p. e ampliar cobertura de esgoto em +6 p.p., impulsionando Saneamento (214º no CLP)',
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
    pastaNome: 'Pasta de Educação',
    pastaTipo: 'DIRETA',
    objetivo:
      'Destravar o acesso à educação infantil (0–3 anos) e consolidar o desempenho do IDEB para recuperar Acesso à Educação (254º no CLP).',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Taxa de matrícula em creche (0–3 anos) e tempo integral',
    scoreAlavancagem: 88,
    statusFepese: 'BACKLOG_FEPESE',
    indicesImpactados: ['IDGM 2024', 'CLP 2026', 'IPS 2026', 'IEGM'],
    alertaClpPilar: 'Acesso à educação (254º)',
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
    pastaNome: 'Pasta da Saúde',
    pastaTipo: 'DIRETA',
    objetivo:
      'Consolidar a recuperação em Acesso à Saúde (71º no CLP 2026, +127 posições) fortalecendo Atenção Primária, pré-natal e cobertura vacinal.',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Cobertura de Atenção Básica, pré-natal (7+ consultas) e mortalidade infantil',
    scoreAlavancagem: 96,
    statusFepese: 'BACKLOG_FEPESE',
    indicesImpactados: ['IPS 2026', 'IDGM 2024', 'CLP 2026', 'IEGM'],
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
    pastaNome: 'Pasta da Fazenda',
    pastaTipo: 'DIRETA',
    objetivo:
      'Fortalecer a sustentabilidade fiscal e a autonomia de receita própria para manter a posição conquistada no CLP 2026 (38º).',
    cicloReferencia: '2026-Q1/Q2',
    status: 'PLANEJADO',
    origem: 'REFERENCIA_JOINVILLE',
    indicadorOrigem: 'Sustentabilidade fiscal, autonomia de receita própria e i-Fiscal',
    scoreAlavancagem: 84,
    statusFepese: 'BACKLOG_FEPESE',
    indicesImpactados: ['CLP 2026', 'IEGM', 'CSC 2026'],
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
          'Aumentar a dívida ativa recebida por habitante, com alvo definido pela Pasta depois de explicar a alta do saldo em 2025',
        progressoPct: 0,
        metaTexto: 'Alvo a definir pela Pasta',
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
    okr.krs.some((kr) => (kr.progressoPct ?? 0) > 0)
  );
}

function lerLista<T = OkrSalvoPasta>(chave: string): T[] | null {
  try {
    const raw = window.localStorage.getItem(chave);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function gravarLista(chave: string, lista: unknown[]): void {
  try {
    window.localStorage.setItem(chave, JSON.stringify(lista));
  } catch {
    // Sem armazenamento, a lista vale só enquanto a página estiver aberta.
  }
}

export type SituacaoMetas = 'carregando' | 'atualizada' | 'indisponivel' | 'sem_codigo';

export interface EstadoMetas {
  situacao: SituacaoMetas;
  /** false quando nenhuma leitura do servidor chegou a este navegador. */
  conhecidas: boolean;
  /** false quando o servidor ainda não tem o código da equipe central. */
  edicaoDisponivel: boolean;
  podeEditar: boolean;
  /** true quando o servidor não exige código; null antes da primeira resposta. */
  edicaoLivre: boolean | null;
}

function lerOperacionais(chave: string): IndicadorOperacionalDerivado[] {
  return lerLista<IndicadorOperacionalDerivado>(chave) ?? [];
}

let operacionais = lerOperacionais(OPERACIONAIS_CACHE_STORAGE_KEY);
let metas: OkrSalvoPasta[] | null = lerLista(METAS_CACHE_STORAGE_KEY);
let situacao: SituacaoMetas = 'carregando';
let edicaoDisponivel = true;
let edicaoLivre: boolean | null = null;
let codigo = lerCodigoDaSessao();
definirCodigoEdicaoMetas(codigo);
let gravacoes = 0;
let sincronizacaoEmCurso: Promise<void> | null = null;

function lerCodigoDaSessao(): string | null {
  try {
    return window.sessionStorage.getItem(METAS_CODIGO_SESSION_KEY);
  } catch {
    return null;
  }
}

function guardarCodigo(novo: string | null): void {
  codigo = novo;
  definirCodigoEdicaoMetas(novo);
  try {
    if (novo) window.sessionStorage.setItem(METAS_CODIGO_SESSION_KEY, novo);
    else window.sessionStorage.removeItem(METAS_CODIGO_SESSION_KEY);
  } catch {
    // Sem armazenamento, o código vale só enquanto a página estiver aberta.
  }
}

window.addEventListener('storage', (evento) => {
  if (evento.key !== METAS_CACHE_STORAGE_KEY) return;
  metas = lerLista(METAS_CACHE_STORAGE_KEY);
  emitirAtualizacaoOkrs();
});

function definirMetas(lista: OkrSalvoPasta[]): void {
  metas = lista;
  gravarLista(METAS_CACHE_STORAGE_KEY, lista);
  emitirAtualizacaoOkrs();
}

export function carregarOkrs(): OkrSalvoPasta[] {
  return metas ?? [];
}

/** Muda quando alguma meta entra, sai ou é gravada, e não quando a lista é só relida. */
export function versoesDasMetas(): string {
  return JSON.stringify(carregarOkrs().map((meta) => [meta.id, meta.versao]));
}

export function lerEstadoMetas(): EstadoMetas {
  return {
    situacao,
    conhecidas: metas !== null,
    edicaoDisponivel,
    podeEditar: codigo !== null || edicaoLivre === true,
    edicaoLivre,
  };
}

async function lerDoServidor(): Promise<void> {
  situacao = 'carregando';
  emitirAtualizacaoOkrs();
  try {
    let antes: number;
    let resposta: Awaited<ReturnType<typeof listarMetasApi>>;
    do {
      // Uma gravação feita durante a leitura deixaria a resposta desatualizada.
      antes = gravacoes;
      resposta = await listarMetasApi();
    } while (antes !== gravacoes);
    situacao = 'atualizada';
    edicaoDisponivel = resposta.edicao_disponivel;
    edicaoLivre = resposta.edicao_livre ?? false;
    definirOperacionais(resposta.operacionais ?? []);
    definirMetas(resposta.metas);
  } catch (erro) {
    if (erro instanceof ErroMetas && erro.status === 401) {
      situacao = 'sem_codigo';
      edicaoLivre = false;
      esquecerMetas();
    } else {
      situacao = 'indisponivel';
    }
    emitirAtualizacaoOkrs();
  }
}

/** Sem código, a cópia guardada neste navegador também não pode aparecer. */
function esquecerMetas(): void {
  metas = null;
  operacionais = [];
  try {
    window.localStorage.removeItem(OPERACIONAIS_CACHE_STORAGE_KEY);
    window.localStorage.removeItem(METAS_CACHE_STORAGE_KEY);
  } catch {
    // Sem armazenamento, não há cópia para apagar.
  }
}

export function sincronizarMetas(): Promise<void> {
  sincronizacaoEmCurso ??= lerDoServidor().finally(() => {
    sincronizacaoEmCurso = null;
  });
  return sincronizacaoEmCurso;
}

/** Lê de novo depois que um código foi informado, sem aproveitar uma leitura feita sem ele. */
export async function sincronizarComCodigo(): Promise<void> {
  await sincronizacaoEmCurso;
  await sincronizarMetas();
}

/** Confere o código no servidor e o mantém só nesta aba do navegador. */
export async function entrarComoEquipeCentral(informado: string): Promise<void> {
  const limpo = informado.trim();
  await conferirCodigoMetasApi(limpo);
  guardarCodigo(limpo);
  emitirAtualizacaoOkrs();
  if (situacao === 'sem_codigo') void sincronizarComCodigo();
}

export function sairDaEquipeCentral(): void {
  guardarCodigo(null);
  emitirAtualizacaoOkrs();
}

/** Grava com o código da equipe central, quando ele é exigido. */
export async function gravar<T>(operacao: (codigoAtual: string) => Promise<T>): Promise<T> {
  if (!codigo && !edicaoLivre) {
    throw new ErroMetas('Só a equipe central grava. Informe o código para salvar.', 401);
  }
  try {
    return await operacao(codigo ?? '');
  } catch (erro) {
    const status = erro instanceof ErroMetas ? erro.status : null;
    if (status === 401) {
      edicaoLivre = false;
      sairDaEquipeCentral();
    }
    // Conflito, meta excluída ou resposta perdida: mostra o que está de fato no servidor.
    if (status === 409 || status === 404 || status === null) void sincronizarMetas();
    throw erro;
  } finally {
    gravacoes += 1;
  }
}

function paraSalvar(okr: OkrSalvoPasta, versao: number | null): MetaParaSalvar {
  const { id, pastaNome, pastaTipo, criadoEm, atualizadoEm, ...dados } = okr;
  return { ...dados, versao };
}

export function mensagemDeErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : 'Não foi possível salvar.';
}

export interface NovoOkrInput {
  pastaSigla: string;
  objetivo: string;
  cicloReferencia?: string;
  responsavel?: string;
  prazo?: string;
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
    progressoPct?: number | null;
    metaTexto?: string | null;
    baselineTexto?: string | null;
    valorAlvo?: number | null;
    unidadeAlvo?: string | null;
    valorInicial?: number | null;
  }>;
  planoAcao?: AcaoPlano[];
}

/** Rascunho feito pela IA. Nada é gravado até a pessoa conferir e salvar. */
export function proporOkrComIA(
  pastaSigla: string,
  indicadorId: string,
  cicloReferencia: string
): Promise<PropostaOkr> {
  return gravar((c) => proporMetaApi({ pastaSigla, indicadorId, cicloReferencia }, c));
}

export async function salvarOkr(input: NovoOkrInput): Promise<OkrSalvoPasta> {
  const pasta = getPastaPorSigla(input.pastaSigla);
  const agora = new Date().toISOString();
  const novo: OkrSalvoPasta = {
    id: `okr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    pastaSigla: pasta.sigla,
    pastaNome: pasta.nome,
    pastaTipo: pasta.tipo,
    objetivo: input.objetivo.trim(),
    cicloReferencia: input.cicloReferencia?.trim() || cicloPadrao(),
    responsavel: input.responsavel?.trim() || null,
    prazo: input.prazo || null,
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
        progressoPct: kr.progressoPct ?? null,
        metaTexto: kr.metaTexto?.trim() || undefined,
        baselineTexto:
          kr.baselineTexto && kr.baselineTexto.trim().length > 0
            ? kr.baselineTexto.trim()
            : null,
        valorAlvo: kr.valorAlvo ?? null,
        unidadeAlvo: kr.unidadeAlvo?.trim() || null,
        ...(kr.valorInicial === null || kr.valorInicial === undefined
          ? {}
          : { valorInicial: kr.valorInicial }),
      })),
    ...(input.planoAcao?.length ? { planoAcao: input.planoAcao } : {}),
    criadoEm: agora,
    atualizadoEm: agora,
  };
  const salva = await gravar((c) => salvarMetaApi(novo.id, paraSalvar(novo, null), c));
  definirMetas([salva, ...carregarOkrs().filter((item) => item.id !== salva.id)]);
  return salva;
}

export async function atualizarOkr(
  id: string,
  patch: Partial<Omit<OkrSalvoPasta, 'id' | 'versao' | 'criadoEm'>>,
  versaoLida?: number | null
): Promise<void> {
  const atual = carregarOkrs().find((item) => item.id === id);
  if (!atual) throw new ErroMetas('Esta meta foi excluída.', 404);
  const versao = versaoLida ?? atual.versao;
  if (!versao) throw new ErroMetas('Esta meta só pode ser consultada nesta tela.', null);
  const salva = await gravar((c) => salvarMetaApi(id, paraSalvar({ ...atual, ...patch }, versao), c));
  definirMetas(carregarOkrs().map((item) => (item.id === id ? salva : item)));
}

export async function excluirOkr(id: string): Promise<void> {
  const versao = carregarOkrs().find((item) => item.id === id)?.versao;
  if (!versao) throw new ErroMetas('Esta meta só pode ser consultada nesta tela.', null);
  await gravar((c) => excluirMetaApi(id, versao, c));
  definirMetas(carregarOkrs().filter((item) => item.id !== id));
}

/** Modelo de redação para preencher o formulário. Nada é gravado até a equipe central salvar. */
export function obterModeloOkr(pastaSigla: string): OkrSalvoPasta | null {
  return OKRS_MODELO.find((okr) => okr.pastaSigla === pastaSigla) ?? null;
}

/** Metas que ficaram só neste navegador, sem os exemplos que nunca foram editados. */
export function listarMetasDoNavegador(): OkrSalvoPasta[] {
  return (lerLista(METAS_ANTIGAS_STORAGE_KEY) ?? []).filter((okr) => !ehModeloAntigoSemEdicao(okr));
}

/** Envia uma meta do navegador ao servidor e só então a retira daqui. */
export async function enviarMetaDoNavegador(id: string): Promise<void> {
  const meta = listarMetasDoNavegador().find((item) => item.id === id);
  if (!meta) return;
  try {
    const salva = await gravar((c) => salvarMetaApi(id, paraSalvar(meta, null), c));
    definirMetas([salva, ...carregarOkrs()]);
  } catch (erro) {
    // 409 aqui significa que um envio anterior já chegou ao servidor.
    if (!(erro instanceof ErroMetas) || erro.status !== 409) throw erro;
  }
  gravarLista(
    METAS_ANTIGAS_STORAGE_KEY,
    listarMetasDoNavegador().filter((item) => item.id !== id)
  );
  emitirAtualizacaoOkrs();
}

function emitirAtualizacaoOperacionais(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPERACIONAIS_UPDATED_EVENT));
  }
}

function definirOperacionais(lista: IndicadorOperacionalDerivado[]): void {
  operacionais = lista;
  gravarLista(OPERACIONAIS_CACHE_STORAGE_KEY, lista);
  emitirAtualizacaoOperacionais();
}

export function carregarOperacionaisDerivados(): IndicadorOperacionalDerivado[] {
  return operacionais;
}

/** Os que nunca chegaram ao servidor. A pessoa escolhe enviar ou apagar cada um. */
export function listarOperacionaisDoNavegador(): IndicadorOperacionalDerivado[] {
  return lerOperacionais(OPERACIONAIS_ANTIGOS_STORAGE_KEY);
}

export function apagarOperacionalDoNavegador(id: string): void {
  gravarLista(
    OPERACIONAIS_ANTIGOS_STORAGE_KEY,
    listarOperacionaisDoNavegador().filter((item) => item.id !== id)
  );
  emitirAtualizacaoOperacionais();
}

export async function enviarOperacionalDoNavegador(id: string): Promise<void> {
  const item = listarOperacionaisDoNavegador().find((op) => op.id === id);
  if (!item) return;
  const salvo = await gravar((c) => salvarOperacionalApi(item, c));
  definirOperacionais([salvo, ...operacionais.filter((op) => op.id !== id)]);
  apagarOperacionalDoNavegador(id);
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

export async function salvarOperacionalDerivado(
  input: NovoOperacionalDerivadoInput
): Promise<void> {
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
  const salvo = await gravar((c) => salvarOperacionalApi(novo, c));
  definirOperacionais([salvo, ...operacionais]);
}

export async function excluirOperacionalDerivado(id: string): Promise<void> {
  await gravar((c) => excluirOperacionalApi(id, c));
  definirOperacionais(operacionais.filter((item) => item.id !== id));
}
