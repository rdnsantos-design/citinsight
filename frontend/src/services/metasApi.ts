import type { AcaoPlano, IndicadorOperacionalDerivado, OkrSalvoPasta } from '../data/okrsLocalStore';
import { cabecalhoCodigoAcesso, getConfiguredApiBase } from './api';
import type { ConclusaoAchado } from './arrecadacaoApi';
import { AVISO_APRESENTACAO, modoApresentacaoAtivo } from '../utils/modoApresentacao';

// O servidor pode levar cerca de um minuto para acordar depois de um período sem uso.
const TEMPO_LIMITE_MS = 75_000;

export type MetaParaSalvar = Omit<
  OkrSalvoPasta,
  'id' | 'versao' | 'pastaNome' | 'pastaTipo' | 'criadoEm' | 'atualizadoEm'
> & { versao: number | null };

export class ErroMetas extends Error {
  constructor(
    mensagem: string,
    readonly status: number | null
  ) {
    super(mensagem);
  }
}

/** Pedido que não é consulta e, mesmo assim, não grava nada: a IA só escreve um rascunho. */
const SEM_GRAVACAO = ['/proposta'];

async function chamar<T>(caminho: string, init: RequestInit = {}, codigo?: string): Promise<T> {
  if (init.method && !SEM_GRAVACAO.includes(caminho) && modoApresentacaoAtivo()) {
    throw new ErroMetas(AVISO_APRESENTACAO, 423);
  }
  const controle = new AbortController();
  const relogio = window.setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const cabecalhos = new Headers({
      'Content-Type': 'application/json',
      ...cabecalhoCodigoAcesso(),
    });
    if (codigo) cabecalhos.set('X-Metas-Codigo', encodeURIComponent(codigo));
    const res = await fetch(`${getConfiguredApiBase()}/api/v1/metas${caminho}`, {
      ...init,
      headers: cabecalhos,
      signal: controle.signal,
    });
    if (res.ok) return (await res.json()) as T;
    const corpo = (await res.json().catch(() => null)) as { detail?: unknown } | null;
    throw new ErroMetas(
      typeof corpo?.detail === 'string'
        ? corpo.detail
        : res.status === 422
          ? 'O servidor recusou os dados. Confira o tamanho dos textos e os links.'
          : `O servidor respondeu com erro ${res.status}.`,
      res.status
    );
  } catch (erro) {
    if (erro instanceof ErroMetas) throw erro;
    throw new ErroMetas('O servidor não respondeu. Tente novamente em um minuto.', null);
  } finally {
    window.clearTimeout(relogio);
  }
}

export const listarMetasApi = () =>
  chamar<{
    edicao_disponivel: boolean;
    edicao_livre?: boolean;
    metas: OkrSalvoPasta[];
    operacionais?: IndicadorOperacionalDerivado[];
  }>('');

export const salvarOperacionalApi = (item: IndicadorOperacionalDerivado, codigo: string) => {
  const { id, criadoEm, ...dados } = item;
  return chamar<IndicadorOperacionalDerivado>(
    `/operacionais/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(dados) },
    codigo
  );
};

export const excluirOperacionalApi = (id: string, codigo: string) =>
  chamar<{ ok: boolean }>(`/operacionais/${encodeURIComponent(id)}`, { method: 'DELETE' }, codigo);

export const conferirCodigoMetasApi = (codigo: string) =>
  chamar<{ ok: boolean }>('/acesso', {}, codigo);

export const salvarMetaApi = (id: string, meta: MetaParaSalvar, codigo: string) =>
  chamar<OkrSalvoPasta>(
    `/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(meta) },
    codigo
  );

export const excluirMetaApi = (id: string, versao: number, codigo: string) =>
  chamar<{ ok: boolean }>(
    `/${encodeURIComponent(id)}?versao=${versao}`,
    { method: 'DELETE' },
    codigo
  );

export interface IndicadorParaProposta {
  id: string;
  nome: string;
  unidade: string;
  valor: number;
  ano: string;
  sentido?: 'maior_melhor' | 'menor_melhor';
  /** O mesmo número no ano ou na edição anterior, só quando a conta é a mesma. */
  anterior?: { valor: number; ano: string } | null;
  /** Meta publicada para este número. */
  meta?: { texto: string; valor: number } | null;
  fonte: string;
  comparacao: {
    grupo: string;
    posicao: number;
    total: number;
    mediana: number;
    melhores: Array<{ cidade: string; valor: number }>;
  } | null;
  /** Por que não há posição, quando o motivo não é a falta da medida nas outras cidades. */
  sem_comparacao?: string;
  referencias: Array<{ texto: string; valor: number | null; ficha: string }>;
  observacao: string | null;
  /** Indicadores da árvore da Pasta que este valor ajuda a acompanhar. */
  arvore?: string[];
}

export interface PropostaOkr {
  indicador: IndicadorParaProposta;
  objetivo: string;
  resultados: Array<{
    descricao: string;
    unidade: string;
    valor_inicial: number | null;
    valor_alvo: number | null;
    base_do_alvo: string;
    ponto_de_partida: string | null;
  }>;
  acoes: AcaoPlano[];
  numeros_a_conferir: string[];
}

export interface PontoEvolucao {
  registradoEm: string;
  status: OkrSalvoPasta['status'];
  krs: Array<{
    id: string;
    descricao: string;
    progressoPct: number | null;
    valorAtual: number | null;
    unidadeAlvo: string | null;
    medidoEm: string | null;
  }>;
}

export const listarIndicadoresPropostaApi = (pastaSigla: string) =>
  chamar<IndicadorParaProposta[]>(`/indicadores/${encodeURIComponent(pastaSigla)}`);

export const proporMetaApi = (
  pedido: { pastaSigla: string; indicadorId: string; cicloReferencia: string },
  codigo: string
) =>
  chamar<PropostaOkr>('/proposta', { method: 'POST', body: JSON.stringify(pedido) }, codigo);

export const listarEvolucaoApi = (id: string) =>
  chamar<PontoEvolucao[]>(`/${encodeURIComponent(id)}/historico`);

export interface NovoAchado {
  conclusao: ConclusaoAchado;
  texto: string;
  fonte: string;
  conferidoPor: string | null;
  mecanismo: string | null;
  proximoPasso: string | null;
}

export const registrarAchadoApi = (
  casoId: string,
  id: string,
  achado: NovoAchado,
  codigo: string
) =>
  chamar<{ ok: boolean }>(
    `/investigacoes/${encodeURIComponent(casoId)}/achados/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(achado) },
    codigo
  );

export type AutorCobranca = 'PREFEITA' | 'PASTA';
/** Quem escreveu a mensagem. A IA só escreve pelo servidor, em nome da prefeita. */
export type AutorMensagem = AutorCobranca | 'IA';

export interface Cobranca {
  id: string;
  pastaSigla: string;
  assunto: string;
  metaId: string | null;
  responderAte: string | null; // AAAA-MM-DD
  situacao: 'AGUARDANDO_PASTA' | 'RESPONDIDA' | 'ENCERRADA';
  /** O prazo de resposta passou e a Pasta ainda não respondeu. */
  atrasada: boolean;
  criadaEm: string;
  encerradaEm: string | null;
  mensagens: Array<{ id: string; autor: AutorMensagem; texto: string; criadaEm: string }>;
}

export type NovaCobranca = Pick<Cobranca, 'pastaSigla' | 'assunto' | 'metaId' | 'responderAte'> & {
  texto: string;
};

const rotaCobranca = (id: string) => `/cobrancas/${encodeURIComponent(id)}`;

export const listarCobrancasApi = () => chamar<Cobranca[]>('/cobrancas');

export const criarCobrancaApi = (id: string, dados: NovaCobranca, codigo: string) =>
  chamar<Cobranca>(rotaCobranca(id), { method: 'PUT', body: JSON.stringify(dados) }, codigo);

export const enviarMensagemCobrancaApi = (
  id: string,
  mensagem: { id: string; autor: AutorCobranca; texto: string; responderAte: string | null },
  codigo: string
) =>
  chamar<Cobranca>(
    `${rotaCobranca(id)}/mensagens`,
    { method: 'POST', body: JSON.stringify(mensagem) },
    codigo
  );

export const encerrarCobrancaApi = (id: string, codigo: string) =>
  chamar<Cobranca>(`${rotaCobranca(id)}/encerrar`, { method: 'POST' }, codigo);

export const excluirCobrancaApi = (id: string, codigo: string) =>
  chamar<{ ok: boolean }>(rotaCobranca(id), { method: 'DELETE' }, codigo);

export type CasoConsulta =
  | 'JUSTICA'
  | 'IMPRENSA'
  | 'PESSOA'
  | 'TERCEIRA_COBRANCA'
  | 'ENTRE_PASTAS'
  | 'PRIMEIRA_COBRANCA';

export type ResumoPrefeita = 'SEGUNDA' | 'DIAS_UTEIS';

/** Nota de prioridade do assunto. Dado que falta vem null, nunca 0. */
export interface NotaPrioridade {
  valor: number | null;
  /** Feita sem um dos dados, listados em `falta`. */
  parcial: boolean;
  falta: string[] | null;
  distancia: number | null;
  importancia: number | null;
  /** Pontos do nível de autonomia. Falta em um servidor mais antigo. */
  autonomia?: number | null;
  /** Peso nos índices: fora da nota, só para informar, ordenar e filtrar. */
  peso: number | null;
  classe: 'Básico' | 'Desempenho' | 'Encantamento' | 'Interno' | null;
  justificativaClasse: string | null;
  medido: number | null;
  unidade: string | null;
  ano: string | null;
  posicao: number | null;
  totalCidades: number | null;
  /** Nome da medida de `medido` e `posicao`. */
  /** Cidade do meio na medida de `medido`. Ausente em servidor anterior. */
  meio?: number | null;
  medidaMostrada: string | null;
  observacao: string | null;
  /** Medição velha demais para o tema vir marcado. */
  antiga: boolean;
  /** A cobertura já é quase total: tema para manter, que não vem marcado. */
  quaseAtendido: boolean | null;
  /** O quanto a classe é segura, sem pesquisa com os cidadãos. */
  confiancaClasse: 'Alta' | 'Média' | 'Baixa' | null;
  competencia: string | null;
  /** false: a Prefeitura não controla o resultado sozinha. */
  municipal: boolean;
}

/** Quanto a Prefeitura resolve sem depender de outros. Hipótese nossa, com a base pública. */
export interface AutonomiaDoTema {
  nivel: 'Alta' | 'Média' | 'Baixa';
  motivo: string;
  /** Com quem o resultado é dividido. null na autonomia alta. */
  dependeDe: string | null;
  confianca: 'Alta' | 'Média' | 'Baixa';
  base: { texto: string; url: string | null };
}

export interface CandidataPrioridade {
  id: string;
  pastaSigla: string;
  nome: string;
  /** null: tema fora da lista de notas. */
  nota: NotaPrioridade | null;
  /** Falta em um servidor mais antigo. */
  autonomia?: AutonomiaDoTema | null;
  sugerida: boolean;
  /** Por que o assunto entrou ou não na sugestão. Falta em um servidor mais antigo. */
  motivoSugestao?: string;
  /** Dado desatualizado: não pode virar prioridade nova. */
  congelado: boolean;
  motivo: string | null;
  fonte: string;
  medicao: string | null;
  indicador: IndicadorParaProposta | null;
  /** O que a nota não considera. Falta na resposta de um servidor mais antigo. */
  avisos?: {
    queda: {
      medida: string;
      unidade: string;
      de: number;
      para: number;
      anoAntes: string;
      ano: string;
      lugarAntes: number;
      lugar: number;
      totalCidades: number;
    } | null;
    metaNaoCumprida: { texto: string; valor: number } | null;
  };
}

export interface TermosMeta {
  objetivo: string;
  prazo: string | null; // AAAA-MM-DD
  medicao: string | null;
  alvos: Array<{
    descricao: string;
    de: number | null;
    para: number | null;
    unidade: string | null;
  }>;
}

export interface PrioridadeImplantacao {
  id: string;
  metaId: string | null;
  medicao: string | null;
  enviadaEm: string | null;
  situacao:
    | 'CONGELADA'
    | 'INCOMPLETA'
    | 'PRONTA'
    | 'MUDOU'
    | 'AGUARDANDO_PASTA'
    | 'CONFIRMADA'
    | 'AJUSTE';
  /** O que falta para a meta poder ir à Pasta. */
  falta: string[];
  termos: TermosMeta | null;
  termosEnviados: TermosMeta | null;
  resposta: { situacao: 'CONFIRMADA' | 'AJUSTE'; texto: string | null; em: string } | null;
}

export interface Implantacao {
  ciclo: string;
  versao: number | null; // null: ainda não começou
  ativadaEm: string | null;
  /** Peso de cada parte da nota, em %. null quando o ano não tem notas. */
  pesosNota: Record<'distancia' | 'importancia' | 'autonomia', number> | null;
  candidatas: CandidataPrioridade[];
  prioridades: PrioridadeImplantacao[];
  /** O que a prefeita viu e não escolheu. Falta em um servidor mais antigo. */
  respostas?: Record<string, RespostaAssunto>;
  metodo?: RespostaMetodo | null;
  consultarAntes: CasoConsulta[];
  resumo: ResumoPrefeita;
}

export type RespostaAssunto = 'NAO' | 'COLEGIADO';
/** O que a prefeita disse do método que ordena os assuntos. */
export type RespostaMetodo = 'CONCORDA' | 'DISCUTIR';

export type ImplantacaoParaSalvar = Pick<Implantacao, 'versao' | 'consultarAntes' | 'resumo'> & {
  prioridades: Array<Pick<PrioridadeImplantacao, 'id' | 'metaId' | 'medicao'>>;
  /** Sem isto, o servidor mantém o que já tinha. */
  respostas?: Record<string, RespostaAssunto>;
  metodo?: RespostaMetodo | null;
};

export const lerImplantacaoApi = (ciclo: string) => chamar<Implantacao>(`/implantacao/${ciclo}`);

export const salvarImplantacaoApi = (
  ciclo: string,
  dados: ImplantacaoParaSalvar,
  codigo: string
) =>
  chamar<Implantacao>(
    `/implantacao/${ciclo}`,
    { method: 'PUT', body: JSON.stringify(dados) },
    codigo
  );

export const avancarImplantacaoApi = (
  ciclo: string,
  acao: 'enviar' | 'ativar',
  codigo: string
) => chamar<Implantacao>(`/implantacao/${ciclo}/${acao}`, { method: 'POST' }, codigo);

export const responderPrioridadeApi = (
  ciclo: string,
  id: string,
  resposta: { situacao: 'CONFIRMADA' | 'AJUSTE'; texto: string | null; termos: TermosMeta },
  codigo: string
) =>
  chamar<Implantacao>(
    `/implantacao/${ciclo}/prioridades/${encodeURIComponent(id)}/resposta`,
    { method: 'POST', body: JSON.stringify(resposta) },
    codigo
  );

export type SituacaoAcompanhamento =
  | 'CONGELADA'
  | 'SEM_CONFIRMACAO'
  | 'SEM_NUMERO'
  | 'AGUARDA_MEDICAO'
  | 'SEM_MEDICAO'
  | 'NO_RITMO'
  | 'FORA_DO_RITMO'
  | 'VENCIDA'
  | 'ALCANCADA';

/** Uma prioridade no dia do resumo. O que não foi medido vem null, nunca 0. */
export interface LinhaResumo {
  id: string;
  nome: string;
  pastaSigla: string;
  situacao: SituacaoAcompanhamento;
  resultado: string | null;
  unidade: string | null;
  partida: number | null;
  medido: number | null;
  medidoEm: string | null;
  alvo: number | null;
  prazo: string | null;
  andouPct: number | null;
  esperadoPct: number | null;
  /** Medições do ano. Vazio quando a medição não é mensal; falta em resumos antigos. */
  meses?: Array<{ mes: string; situacao: 'MEDIU' | 'ABAIXO' | 'FALTOU' }>;
}

type EnvioIA = 'PRIMEIRA' | 'SEGUNDA' | 'TERCEIRA' | 'COMPLEMENTO';

export type AcaoIA =
  | EnvioIA
  | 'FECHAMENTO'
  | 'CONFERIU'
  | 'ESPERA'
  | 'DISPENSADA'
  | 'COLEGIADO';

export interface AnaliseResposta {
  mensagemId: string;
  em: string;
  /** REGRA: a IA não respondeu e só se conferiu se há número na resposta. */
  origem: 'IA' | 'REGRA';
  completa: boolean;
  faltou: string[];
  pontos: Array<{
    disse: string;
    registro: string;
    leitura:
      | 'CONFERE'
      | 'NAO_BATE'
      | 'MUDOU_MEDIDA'
      | 'RAZAO_REPETIDA'
      | 'PRAZO_ALTERADO'
      | 'SEM_PROVA';
  }>;
  perguntas: string[];
  resumo: string | null;
}

export interface CobrancaIA {
  /** A mesma da cobrança, que só existe depois da primeira mensagem enviada. */
  chave: string;
  /** Mês (AAAA-MM) na medição e no ritmo; data do prazo no vencimento. */
  periodo: string;
  tipo: 'MEDICAO' | 'RITMO' | 'PRAZO';
  pastaSigla: string;
  nome: string;
  assunto: string;
  metaId: string | null;
  pendente: { envio: EnvioIA; texto: string; dias: number; casos: CasoConsulta[] } | null;
  analises: AnaliseResposta[];
  /** Com quem está a cobrança. */
  fase: 'PASTA' | 'CONFERINDO' | 'PREFEITA' | 'COLEGIADO' | 'CONGELADA' | 'ENCERRADA';
  motivo: 'AUTORIZAR' | 'RESPONDEU' | 'INCOMPLETA' | 'SEM_RESPOSTA' | 'MEDIU' | null;
  cobrancas: number;
}

export interface Acompanhamento {
  ciclo: string;
  quando: ResumoPrefeita;
  proximoResumo: string; // AAAA-MM-DD
  resumo: {
    data: string;
    quadro: LinhaResumo[];
    feitos: Array<{ acao: AcaoIA; em: string; chave: string; pastaSigla: string; nome: string }>;
    /** Chaves das cobranças que esperavam a prefeita quando o resumo saiu. */
    decisoes: string[];
  } | null;
  itens: CobrancaIA[];
}

export type DecisaoCobranca = 'AUTORIZAR' | 'DISPENSAR' | 'COLEGIADO' | 'VOLTAR';

export const lerAcompanhamentoApi = () => chamar<Acompanhamento | null>('/acompanhamento');

/** Pede ao servidor que faça o que as regras mandam hoje. Repetir não cobra duas vezes. */
export const rodarAcompanhamentoApi = () =>
  chamar<{ mudancas: number }>('/acompanhamento/rodar', { method: 'POST' });

export const decidirCobrancaApi = (chave: string, acao: DecisaoCobranca, codigo: string) =>
  chamar<CobrancaIA>(
    `/acompanhamento/${encodeURIComponent(chave)}/decisao`,
    { method: 'POST', body: JSON.stringify({ acao }) },
    codigo
  );
