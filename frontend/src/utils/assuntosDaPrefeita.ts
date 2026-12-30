import type { CandidataPrioridade } from '../services/metasApi';
import { posicaoDoTema } from './prioridadesDaPrefeita';

/** Vagas de prioridade do ano: poucas, para serem acompanhadas de perto. */
export const TOTAL_PRIORIDADES = 5;
const TOTAL_EM_DESTAQUE = 5;

export type Ordem = 'NOTA' | 'POSICAO' | 'MELHOR' | 'IMPACTO' | 'AUTONOMIA' | 'PESO' | 'PASTA';

export const ORDENS: ReadonlyArray<[Ordem, string]> = [
  ['NOTA', 'Os três critérios juntos'],
  ['POSICAO', 'Do pior para o melhor'],
  ['MELHOR', 'Do melhor para o pior'],
  ['IMPACTO', 'Maior impacto para o cidadão'],
  ['AUTONOMIA', 'Maior autonomia da Prefeitura'],
  ['PESO', 'Maior peso nos índices'],
  ['PASTA', 'Pasta, de A a Z'],
];

/** De 0 a 1: quanto mais perto de 1, mais no fim da fila das cidades. null: sem comparação. */
function piorLugar(tema: CandidataPrioridade): number | null {
  const { posicao, total } = posicaoDoTema(tema);
  return posicao !== null && total ? posicao / total : null;
}

/** Do maior para o menor, e o que não tem dado fica no fim. */
const decrescente =
  (valor: (c: CandidataPrioridade) => number | null | undefined) =>
  (a: CandidataPrioridade, b: CandidataPrioridade): number =>
    (valor(b) ?? -1) - (valor(a) ?? -1);

const porPosicao = decrescente(piorLugar);
/** Quem não tem comparação fica no fim também aqui: 2 passa de qualquer lugar da fila. */
const porMelhor = (a: CandidataPrioridade, b: CandidataPrioridade): number =>
  (piorLugar(a) ?? 2) - (piorLugar(b) ?? 2);
const porImpacto = decrescente((c) => c.nota?.importancia);
const porNota = decrescente((c) => c.nota?.valor);
const porAutonomia = decrescente((c) => c.nota?.autonomia);
const porPeso = decrescente((c) => c.nota?.peso);

export function ordenar(temas: CandidataPrioridade[], ordem: Ordem): CandidataPrioridade[] {
  const primeiro = {
    POSICAO: porPosicao,
    MELHOR: porMelhor,
    IMPACTO: porImpacto,
    NOTA: porNota,
    AUTONOMIA: porAutonomia,
    PESO: porPeso,
    PASTA: (a: CandidataPrioridade, b: CandidataPrioridade) => a.pastaSigla.localeCompare(b.pastaSigla),
  }[ordem];
  // Na fila das cidades, o empate se decide pelo impacto. Nas outras ordens, primeiro pela nota.
  const empate =
    ordem === 'POSICAO' || ordem === 'MELHOR' ? [porPosicao, porImpacto, porNota] : [porNota, porPosicao, porImpacto];
  return [...temas].sort((a, b) =>
    [primeiro, ...empate].reduce((lado, comparar) => lado || comparar(a, b), 0)
  );
}

/** Por que um assunto em posição ruim não vai para o destaque. null: pode ir. */
export function foraDoDestaque({ nota, congelado }: CandidataPrioridade): string | null {
  if (congelado || nota?.antiga) return 'Dado desatualizado';
  if (nota && !nota.municipal) return 'A Prefeitura não controla';
  if (nota?.quaseAtendido) return 'Quase todos já atendidos';
  if (!nota || nota.classe === 'Interno') return 'O cidadão não percebe direto';
  return null;
}

/** Com menos de cinco, o título não promete cinco. */
export const tituloDosPiores = (total: number) =>
  `Os ${total === TOTAL_EM_DESTAQUE ? '5 ' : ''}assuntos em que Joinville está mais atrás`;

/** Os cinco assuntos em que Joinville está mais atrás das cidades do mesmo porte. */
export const cincoPiores = (candidatas: CandidataPrioridade[]): CandidataPrioridade[] =>
  ordenar(
    candidatas.filter((c) => piorLugar(c) !== null && foraDoDestaque(c) === null),
    'POSICAO'
  ).slice(0, TOTAL_EM_DESTAQUE);

/** Os cinco assuntos com a maior nota, que junta atraso, impacto para o cidadão e autonomia da Prefeitura. */
export const cincoMaioresNotas = (candidatas: CandidataPrioridade[]): CandidataPrioridade[] =>
  ordenar(
    candidatas.filter((c) => c.nota?.valor != null && foraDoDestaque(c) === null),
    'NOTA'
  ).slice(0, TOTAL_EM_DESTAQUE);
