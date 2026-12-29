import type { CandidataPrioridade } from '../services/metasApi';

const TOTAL_NA_FILA = 12;

/** Vagas de prioridade do ano: poucas, para serem acompanhadas de perto. */
export const TOTAL_PRIORIDADES = 5;

/** O que vale uma decisão: a Prefeitura controla, o cidadão percebe e o número é atual. */
const pedeDecisao = ({ nota, congelado }: CandidataPrioridade): boolean =>
  nota?.valor != null &&
  nota.municipal &&
  nota.classe !== 'Interno' &&
  !congelado &&
  !nota.quaseAtendido &&
  !nota.antiga;

/**
 * Os assuntos que a prefeita vê um por vez, da maior nota para a menor: os primeiros da lista e
 * os que têm aviso de piora ou de meta não cumprida. As candidatas já vêm em ordem do servidor.
 */
export function assuntosPrincipais(candidatas: CandidataPrioridade[]): CandidataPrioridade[] {
  const validos = candidatas.filter(pedeDecisao);
  const primeiros = new Set(validos.slice(0, TOTAL_NA_FILA));
  return validos.filter((c) => primeiros.has(c) || c.avisos?.queda || c.avisos?.metaNaoCumprida);
}
