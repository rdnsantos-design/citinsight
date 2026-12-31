import carta from './cartaServicos.json';
import { ASSUNTOS, type AssuntoDoIndice, type SituacaoOperacional } from './caminhoDoIndice';
import { COMPARACOES, type ComparacaoDoServico } from './comparacaoServicos';
import ligacoes from './ligacoesCarta.json';
import type { ServicoCidadao } from '../navegacao/rotas';

/**
 * Carta de Serviços pública, refeita por `backend/scripts/gerar_carta_servicos.py`.
 * `ligacoesCarta.json` é leitura nossa: liga serviço, pergunta da FEPESE e assunto dos índices.
 * Arquivos grandes: só a tela da Carta importa este módulo.
 */
export type SituacaoPrazo = 'INFORMA' | 'NAO_INFORMA' | 'VARIA';

export interface Ficha {
  id: string;
  nome: string;
  descricao: string;
  pastas: string[];
  temas: string[];
  prazo: string | null;
  situacaoPrazo: SituacaoPrazo;
  atualizada: string | null;
}

export interface PerguntaLigada {
  texto: string;
  situacao: SituacaoOperacional;
}

export interface Ligacao {
  ficha: Ficha;
  perguntas: string[];
  assuntos: AssuntoDoIndice[];
  /** Dados oficiais do mesmo assunto em outras cidades, fora dos índices. */
  outras: Pick<ComparacaoDoServico, 'linhas' | 'ofertas'>;
  estudo: ServicoCidadao | null;
}

export const FICHAS = carta.fichas as Ficha[];
export const CARTA_LIDA_EM = carta.lidoEm;
export const PERGUNTAS_LIGADAS = ligacoes.perguntas as Record<string, PerguntaLigada>;

export const enderecoDaFicha = (ficha: Ficha) => `${carta.fonte}${ficha.id}/`;

const porId = <T extends { id: string }>(lista: T[]) => new Map(lista.map((x) => [x.id, x]));
const fichas = porId(FICHAS);
const assuntos = porId(ASSUNTOS);

function achar<T>(mapa: Map<string, T>, id: string): T {
  const item = mapa.get(id);
  if (!item) throw new Error(`Ligação da Carta sem par: ${id}`);
  return item;
}

const lidas = new Map(ligacoes.ligacoes.map((l) => [l.ficha, l]));

export const LIGACOES: Ligacao[] = [...new Set([...lidas.keys(), ...COMPARACOES.keys()])].map((id) => {
  const lida = lidas.get(id);
  const comparacao = COMPARACOES.get(id);
  return {
    ficha: achar(fichas, id),
    perguntas: lida?.perguntas ?? [],
    assuntos: [
      ...(lida?.assuntos ?? []).map((assunto) => achar(assuntos, assunto)),
      ...(comparacao?.assuntos ?? []),
    ],
    outras: { linhas: comparacao?.linhas ?? [], ofertas: comparacao?.ofertas ?? [] },
    estudo: (lida?.estudo ?? null) as ServicoCidadao | null,
  };
});

export const temComparacao = ({ assuntos: a, outras }: Ligacao) =>
  a.length + outras.linhas.length + outras.ofertas.length > 0;

export const ligacaoDe = (id: string) => LIGACOES.find((l) => l.ficha.id === id);

export const NOME_PRAZO: Record<SituacaoPrazo, string> = {
  INFORMA: 'Diz quanto tempo leva',
  NAO_INFORMA: 'Não informa o tempo',
  VARIA: 'Diz que varia ou não dá um tempo',
};

export const contarPrazo = (situacao: SituacaoPrazo, lista: Ficha[] = FICHAS) =>
  lista.filter((f) => f.situacaoPrazo === situacao).length;

export interface ResumoTema {
  tema: string;
  servicos: number;
  semTempo: number;
  comPergunta: number;
  comComparacao: number;
}

/** Um serviço pode estar em mais de um tema. */
export const RESUMO_POR_TEMA: ResumoTema[] = [...new Set(FICHAS.flatMap((f) => f.temas))]
  .map((tema) => {
    const doTema = FICHAS.filter((f) => f.temas.includes(tema));
    const ligadas = LIGACOES.filter((l) => l.ficha.temas.includes(tema));
    return {
      tema,
      servicos: doTema.length,
      semTempo: contarPrazo('NAO_INFORMA', doTema),
      comPergunta: ligadas.filter((l) => l.perguntas.length > 0).length,
      comComparacao: ligadas.filter(temComparacao).length,
    };
  })
  .sort((a, b) => b.semTempo / b.servicos - a.semTempo / a.servicos);
