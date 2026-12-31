import {
  cabecalhoCodigoAcesso,
  getGovernancaPrefeitaOverview,
  type ApiGovernancaPrefeitaOverview,
  type ApiPrefeitaSemaforoPasta,
  type SemaforoPastaStatus,
} from '../services/api';
import { comUnidade, escreverNumeroPtBr } from '../components/metas/CamposMeta';
import { versoesDasMetas } from '../data/okrsLocalStore';
import { RANKING_PRIORIDADE_INDICADORES } from './prioridadeScore';

export const ROTULO_SEMAFORO_CURTO: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'Vermelho',
  AMARELO: 'Amarelo',
  VERDE: 'Verde',
  SEM_DADOS: 'Sem dados',
};

/** Como a cor aparece na tela. A cor em palavras (acima) segue na conversa com a IA. */
export const ROTULO_SITUACAO_PASTA: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'Abaixo do alvo',
  AMARELO: 'Pede atenção',
  VERDE: 'No alvo',
  SEM_DADOS: 'Sem comparação',
};

const GABINETES = new Set(['GAP', 'GVP']);

type PastaSemCor = Pick<ApiPrefeitaSemaforoPasta, 'sigla' | 'semaforo_status' | 'numeros_proprios'>;

/** Gabinete não presta serviço ao cidadão: sem cor, fica fora da conta das Pastas sem comparação. */
export const ehGabinete = (pasta: PastaSemCor): boolean =>
  pasta.semaforo_status === 'SEM_DADOS' && GABINETES.has(pasta.sigla);

/** O número da Pasta que representa o trabalho dela. O que tem ano anterior diz mais. */
export const numeroProprio = ({ numeros_proprios: n }: PastaSemCor) => n?.find((i) => i.anterior) ?? n?.[0] ?? null;

/** false também quando o servidor ainda não informa os números próprios. */
export const semNumeroProprio = ({ numeros_proprios: n }: PastaSemCor): boolean => n?.length === 0;

/** A situação de uma Pasta em poucas palavras. Sem cor, diz o que ela tem. */
export function rotuloDaPasta(pasta: ApiPrefeitaSemaforoPasta): string {
  if (pasta.semaforo_status !== 'SEM_DADOS') return ROTULO_SITUACAO_PASTA[pasta.semaforo_status];
  if (ehGabinete(pasta)) return 'Gabinete';
  if (pasta.indicadores.some((ind) => ind.desatualizado)) return 'Número antigo';
  if (numeroProprio(pasta)) return 'Só número próprio';
  return semNumeroProprio(pasta) ? 'Sem número próprio' : ROTULO_SITUACAO_PASTA.SEM_DADOS;
}

/** Por que a Pasta não tem cor, com o número que ela tem. */
export function porQueSemCor(pasta: ApiPrefeitaSemaforoPasta): string {
  if (ehGabinete(pasta)) return 'Não é medido por indicador';
  const velho = pasta.indicadores.find((ind) => ind.desatualizado);
  if (velho?.ano_competencia) return `${velho.nome}: o número é de ${velho.ano_competencia}`;
  const proprio = numeroProprio(pasta);
  if (!proprio) {
    return semNumeroProprio(pasta) ? 'Falta um número que meça o trabalho dela' : 'Sem indicador para comparar';
  }
  const { nome, valor, unidade, ano, anterior } = proprio;
  const antes = anterior
    ? `; ${/^\d/.test(anterior.ano) ? 'em' : 'na'} ${anterior.ano}, ${escreverNumeroPtBr(anterior.valor)}${unidade === '%' ? '%' : ''}`
    : '';
  return `${nome}: ${comUnidade(valor, unidade)} em ${ano}${antes}`;
}

/** Sem resposta do servidor não se sabe a situação: não é o mesmo que Pasta sem número. */
export const SITUACAO_NAO_CARREGADA = 'A situação das Pastas ainda não carregou';

export const SITUACOES_PASTA: readonly SemaforoPastaStatus[] = [
  'VERMELHO',
  'AMARELO',
  'VERDE',
  'SEM_DADOS',
];

/** Rótulo de um grupo de Pastas: "Pedem atenção, 2". */
export const rotuloSituacao = (situacao: SemaforoPastaStatus, total: number): string =>
  situacao === 'AMARELO' && total !== 1 ? 'Pedem atenção' : ROTULO_SITUACAO_PASTA[situacao];

export const COR_SITUACAO_PASTA: Record<SemaforoPastaStatus, { fundo: string; texto: string }> = {
  VERMELHO: { fundo: 'bg-rose-50', texto: 'text-rose-800' },
  AMARELO: { fundo: 'bg-amber-50', texto: 'text-amber-800' },
  VERDE: { fundo: 'bg-emerald-50', texto: 'text-emerald-800' },
  SEM_DADOS: { fundo: 'bg-slate-100', texto: 'text-slate-700' },
};

export const COR_TEXTO_SEMAFORO: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'text-rose-700 font-semibold',
  AMARELO: 'text-amber-700 font-semibold',
  VERDE: 'text-emerald-700 font-semibold',
  SEM_DADOS: 'text-slate-500 font-medium',
};

export const REGRA_SEMAFORO =
  'O alvo é o nível das 20% melhores cidades do mesmo porte. Abaixo do alvo: algum número está pior que o da cidade do meio, ou uma ação de alto impacto está parada. Pede atenção: perto do alvo, meta com prazo vencido ou prioridade crítica. No alvo: nenhum desses avisos. Número desatualizado não conta.';

const PRIORIDADE_CRITICA = 'Prioridade crítica: ';

/** Número que os índices já trazem para a prioridade. Um teste confere com o IPS 2026. */
export const NUMERO_DA_PRIORIDADE: Record<string, string> = {
  'Coleta regular de resíduos sólidos': '97,29% das famílias do Cadastro Único atendidas, 6º de 33 cidades',
};

function lerPasta(pasta: ApiPrefeitaSemaforoPasta): ApiPrefeitaSemaforoPasta {
  const motivos = pasta.semaforo_motivos ?? [];
  const criticas = RANKING_PRIORIDADE_INDICADORES.filter(
    (item) => item.pastaSigla === pasta.sigla && item.faixaPrioridade === 'CRITICA'
  );
  if (criticas.length === 0) return { ...pasta, semaforo_motivos: motivos };
  const semMedida = pasta.semaforo_status === 'SEM_DADOS';
  const foraDaCor = pasta.indicadores.some((ind) => ind.desatualizado);
  return {
    ...pasta,
    semaforo_status: pasta.semaforo_status === 'VERMELHO' ? 'VERMELHO' : 'AMARELO',
    semaforo_motivos: [
      ...criticas.map((item) => `${PRIORIDADE_CRITICA}${item.indicador}`),
      ...(semMedida && !foraDaCor ? ['Ainda sem indicador medido para comparar com outras cidades'] : motivos),
    ],
  };
}

export type IndicadorDaPasta = ApiPrefeitaSemaforoPasta['indicadores'][number];

/** Nomes curtos para as listas. Indicador que não está aqui aparece com o nome completo. */
const NOME_CURTO: Record<string, string> = {
  'SAS-SITUACAO-DE-RUA': 'famílias em situação de rua',
  'SES-MORTALIDADE-SUICIDIO': 'mortes por suicídio',
  'CAJ-COLETA-ESGOTO': 'coleta de esgoto',
  'SEINFRA-ENERGIA-COM-MEDIDOR': 'energia com medidor próprio',
  REDESIM_TEMPO_ABERTURA_HORAS: 'tempo para abrir empresa',
  'SED-EDUCACAO-INFANTIL': 'vagas na educação infantil',
  'SED-ALFABETIZACAO': 'alfabetização',
  RECEITA_ORCAMENTARIA_PER_CAPITA: 'receita por habitante',
  INVESTIMENTO_PER_CAPITA: 'investimento por habitante',
  PCT_DESPESA_TI_SUBFUNCAO_126: 'gasto com tecnologia',
};

export const nomeCurto = (ind: IndicadorDaPasta): string => NOME_CURTO[ind.indicador_codigo] ?? ind.nome;

const ALVO_DA_COR: Partial<Record<SemaforoPastaStatus, IndicadorDaPasta['status_alvo']>> = {
  VERMELHO: 'ABAIXO_DO_ALVO',
  AMARELO: 'PROXIMO',
  VERDE: 'ACIMA_DO_ALVO',
};

const maiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

/** O que pesou na situação da Pasta, em uma linha. A lista completa fica na página dela. */
export function motivoCurto(pasta: ApiPrefeitaSemaforoPasta): string {
  if (pasta.semaforo_status === 'SEM_DADOS') return porQueSemCor(pasta);
  const partes: string[] = [];
  const vencidas = pasta.total_metas_vencidas;
  if (vencidas > 0) partes.push(`${vencidas} ${vencidas > 1 ? 'metas vencidas' : 'meta vencida'}`);
  const alvo = ALVO_DA_COR[pasta.semaforo_status];
  const porPosicao = new Map<string, string[]>();
  for (const ind of pasta.indicadores) {
    if (!alvo || ind.status_alvo !== alvo || ind.desatualizado) continue;
    const posicao = ind.posicao ? `, ${ind.posicao}º de ${ind.n_municipios_calculo} cidades` : '';
    porPosicao.set(posicao, [...(porPosicao.get(posicao) ?? []), nomeCurto(ind)]);
  }
  for (const [posicao, nomes] of porPosicao) partes.push(`${nomes.join(' e ')}${posicao}`);
  if (partes.length === 0) {
    const critica = pasta.semaforo_motivos.find((m) => m.startsWith(PRIORIDADE_CRITICA));
    if (critica) {
      const nome = critica.slice(PRIORIDADE_CRITICA.length);
      const numero = NUMERO_DA_PRIORIDADE[nome];
      return `${nome} é prioridade${numero ? `: ${numero}` : ', ainda sem número para comparar'}`;
    }
    partes.push(...pasta.semaforo_motivos);
  }
  return maiuscula(partes.join('; '));
}

let leituraEmCurso: { chave: string; resposta: Promise<ApiGovernancaPrefeitaOverview> } | null = null;

/**
 * A página da Pasta e a lista atrás dela abrem juntas e dividem a mesma consulta. Meta gravada ou
 * código informado no meio do caminho pedem uma consulta nova.
 */
export function carregarLeituraPastas(): Promise<ApiGovernancaPrefeitaOverview> {
  const chave = JSON.stringify([versoesDasMetas(), cabecalhoCodigoAcesso()]);
  if (leituraEmCurso?.chave === chave) return leituraEmCurso.resposta;
  const resposta = lerPastasDoServidor().finally(() => {
    if (leituraEmCurso?.resposta === resposta) leituraEmCurso = null;
  });
  leituraEmCurso = { chave, resposta };
  return resposta;
}

/**
 * Leitura única de cada Pasta para o painel da prefeita, a página da Pasta e a IA.
 * O servidor junta indicadores, alavancas e metas vencidas; aqui entram as prioridades críticas,
 * porque a nota de prioridade é calculada no navegador. Prioridade crítica impede o verde.
 */
async function lerPastasDoServidor(): Promise<ApiGovernancaPrefeitaOverview> {
  const visao = await getGovernancaPrefeitaOverview();
  const pastas = (visao.semaforo_pastas ?? []).map(lerPasta);
  const contagem: Record<SemaforoPastaStatus, number> = {
    VERMELHO: 0,
    AMARELO: 0,
    VERDE: 0,
    SEM_DADOS: 0,
  };
  for (const pasta of pastas) contagem[pasta.semaforo_status] += 1;
  return {
    ...visao,
    semaforo_pastas: pastas,
    resumo_executivo: visao.resumo_executivo && {
      ...visao.resumo_executivo,
      pastas_com_dados: pastas.length - contagem.SEM_DADOS,
      pastas_sem_dados: contagem.SEM_DADOS,
      semaforo_contagem: contagem,
    },
  };
}
