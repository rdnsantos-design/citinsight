/**
 * Votos em Joinville por bairro do local de votação, um arquivo por cargo, baixado só quando aberto.
 * Para refazer ou incluir outro ano: `backend/scripts/gerar_eleicoes.py`; o arquivo novo entra em `ELEICOES`.
 */

export interface Votado {
  numero: string;
  /** Nome na urna. `null` é voto só no número do partido. */
  nome: string | null;
  partido: string;
  situacao: string | null;
  /** Voto anulado, ou de quem não está no resultado do TSE, não entra na conta dos válidos. */
  valido: boolean;
  /** Por que os votos não contam. */
  aviso?: string;
  /** Na mesma ordem de `bairros`. */
  votos: number[];
}

export interface Resultado {
  ano: number;
  turno: number;
  bairros: string[];
  brancos: number[];
  nulos: number[];
  candidatos: Votado[];
}

interface Eleicao {
  id: string;
  cargo: string;
  ano: number;
  carregar: () => Promise<{ default: Resultado }>;
  nota?: string;
}

export const ELEICOES: Eleicao[] = [
  { id: '2024-prefeito', cargo: 'Prefeito', ano: 2024, carregar: () => import('./eleicoes/2024-prefeito.json') },
  { id: '2024-vereador', cargo: 'Vereador', ano: 2024, carregar: () => import('./eleicoes/2024-vereador.json') },
  { id: '2026-governador', cargo: 'Governador', ano: 2026, carregar: () => import('./eleicoes/2026-governador.json') },
  {
    id: '2026-senador',
    cargo: 'Senador',
    ano: 2026,
    carregar: () => import('./eleicoes/2026-senador.json'),
    nota: 'Cada pessoa votou em dois senadores.',
  },
  {
    id: '2026-deputado-federal',
    cargo: 'Deputado federal',
    ano: 2026,
    carregar: () => import('./eleicoes/2026-deputado-federal.json'),
  },
  {
    id: '2026-deputado-estadual',
    cargo: 'Deputado estadual',
    ano: 2026,
    carregar: () => import('./eleicoes/2026-deputado-estadual.json'),
  },
];

export const somar = (votos: number[]) => votos.reduce((soma, v) => soma + v, 0);

/** Votos no bairro, ou na cidade toda quando `bairro` é `null`. */
export const votosEm = (votos: number[], bairro: number | null) => (bairro === null ? somar(votos) : votos[bairro]);

export const validosEm = (r: Resultado, bairro: number | null) =>
  somar(r.candidatos.filter((c) => c.valido).map((c) => votosEm(c.votos, bairro)));

export const nomeDoVotado = (c: Votado) => c.nome ?? `Voto só no partido ${c.partido}`;
