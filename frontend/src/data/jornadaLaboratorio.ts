import { COMPARACOES } from './comparacaoServicos';
import dados from './jornadaLaboratorio.json';
import { servicoObservado } from './servicosObservadosDetalhe';

/**
 * O caminho do exame de laboratório, do pedido ao resultado. Refeito por
 * `backend/scripts/importar_jornada_laboratorio.py`. A ordem das etapas é hipótese, e medida proposta não tem valor.
 */
export type SituacaoDaEtapa = 'numero' | 'carta' | 'fora_da_carta' | 'fora';

export interface EtapaDoExame {
  id: string;
  nome: string;
  situacao: SituacaoDaEtapa;
  sabemos: string;
  servico: string | null;
  /** O que se propõe medir. Nenhuma tem número ainda. */
  medidas: string[];
}

export interface Pergunta {
  id: string;
  quem: string[];
  texto: string;
  /** As que destravam mais coisa, na escolha nossa. */
  primeira: boolean;
}

export const COLETA = 'realizar-coleta-de-sangue-urina-ou-fezes-para-exame-laboratorial';
export const RESULTADO = 'obter-resultado-de-exame-laboratorial-de-sangue-urina-ou-fezes';

export const ETAPAS_DO_EXAME = dados.etapas as EtapaDoExame[];
export const PERGUNTAS: Pergunta[] = dados.perguntas;
export const REGRAS: string[] = dados.regras;
export const CONDICOES: string[] = dados.condicoes;
export const PESQUISA_EM = dados.data;

const numeros = new Map(servicoObservado(COLETA)!.numeros.map((n) => [n.id, n]));
const em2025 = (indicador: string, parte: string) => numeros.get(`OBS_${indicador}_${parte}_2025`)!;

/** Faltas nos dois anos da mesma página da fonte. Os de 2025 vêm da página do serviço, sem cópia. */
export const FALTAS = dados.faltas.map(({ nome, indicador, ...antes }) => ({
  nome,
  antes,
  agora: {
    ano: 2025,
    taxa: em2025(indicador, 'TAXA').valor,
    faltas: em2025(indicador, 'FALTAS').valor,
    agendamentos: em2025(indicador, 'AGEND').valor,
  },
}));
export const FONTE_DAS_FALTAS = em2025('CI47PUB_LAB_LMS', 'TAXA');

/** Exames feitos na cidade pelo SUS, já comparados na página da coleta. */
export const EXAMES_FEITOS = COMPARACOES.get(COLETA)!.linhas[0];
