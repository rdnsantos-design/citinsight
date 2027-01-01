import type { EtapaDaJornada, Pergunta } from '../components/cidadao/JornadaPorEtapas';
import dados from './jornadaSeas.json';
import { FONTES, servicoObservado } from './servicosObservadosDetalhe';

/**
 * A abordagem social, do chamado ao atendimento na rede. Refeito por `backend/scripts/importar_jornada_seas.py`.
 * A ordem das etapas é hipótese, e medida proposta não tem valor.
 */
export const ABORDAGEM = 'acionar-servico-especializado-em-abordagem-social-seas';

export const ETAPAS_DA_ABORDAGEM = dados.etapas as EtapaDaJornada[];
export const PERGUNTAS: Pergunta[] = dados.perguntas;
export const REGRAS: string[] = dados.regras;
export const CONDICOES: string[] = dados.condicoes;
export const PESQUISA_EM = dados.data;

/** Os de 2025 vêm da página do serviço, sem cópia. São só de janeiro a junho. */
const em2025 = (parte: string) =>
  servicoObservado(ABORDAGEM)!.numeros.find((n) => n.id === `OBS_CI47PUB_SEAS_${parte}`)!;
export const ABORDAGENS_2025 = em2025('ABORDAGENS');
export const PESSOAS_2025 = em2025('PESSOAS');
export const FONTE_2025 = { ...FONTES[ABORDAGENS_2025.fonte], pagina: ABORDAGENS_2025.pagina };

/** O ano de 2024, lido por nós em duas fontes públicas. Fica só nesta página. */
export const EM_2024 = dados.achados;

/** Média por mês, para comparar um ano cheio com um semestre sem estimar o que falta. */
export const ABORDAGENS_POR_MES = {
  em2024: Math.round(EM_2024.abordagens / 12),
  em2025: Math.round(ABORDAGENS_2025.valor / 6),
};
