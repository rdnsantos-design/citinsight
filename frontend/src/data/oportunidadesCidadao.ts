import type { EntregaComPagina, JornadaComPagina, ServicoCidadao } from '../navegacao/rotas';
import dados from './oportunidadesCidadao.json';
import { FONTES, NUMEROS } from './servicosObservadosDetalhe';

/**
 * As cinco oportunidades e as duas entregas propostas. Refeito por `backend/scripts/importar_oportunidades.py`.
 * A ordem de impacto é julgamento da pesquisa; a de execução é outra coisa. Medida proposta não tem valor.
 */
interface Oportunidade {
  id: string;
  nome: string;
  problema: string;
  numeros: string[];
  /** Nome do número aqui, quando o da página do serviço só se entende lá. */
  titulos?: Record<string, string>;
  ideia: string;
  falta: string;
  cuidado: string;
  quem: string[];
  execucao: string;
  servicos: string[];
  /** Serviço que é outra etapa do mesmo caminho. */
  ligados: string[];
  estudo?: ServicoCidadao;
  /** Por que ainda não tem entrega. */
  espera?: string;
}

export interface Entrega {
  id: string;
  oportunidade: string;
  nome: string;
  porque: string;
  agora: string[];
  antes: string[];
  tempo: string;
  parar: string;
  ponto: string;
  medidas: string[];
  jornada?: JornadaComPagina;
  /** Página com o material preparado para revisão. */
  material?: EntregaComPagina;
}

export interface NumeroDaOportunidade {
  id: string;
  titulo: string;
  valor: number;
  unidade: string;
  quando: string | null;
  cuidado: string;
  fonte: { nome: string; url: string | null };
  pagina: string | null;
}

const fontes: Record<string, { nome: string; url: string }> = dados.fontes;

/** Os que já estão na página do serviço vêm de lá, sem cópia. Os outros foram lidos por nós nas fontes. */
const numeros = new Map<string, NumeroDaOportunidade>([
  ...NUMEROS.map((n) => [n.id, { ...n, fonte: FONTES[n.fonte] }] as const),
  ...dados.achados.map((a) => [a.id, { ...a, fonte: fontes[a.fonte] }] as const),
]);

export const OPORTUNIDADES = (dados.oportunidades as Oportunidade[]).map((o) => ({
  ...o,
  numeros: o.numeros.map((id) => ({ ...numeros.get(id)!, ...(o.titulos?.[id] && { titulo: o.titulos[id] }) })),
}));
export type OportunidadeComNumeros = (typeof OPORTUNIDADES)[number];
export const ENTREGAS = dados.entregas as Entrega[];
export const REGRAS: string[] = dados.regras;
export const PESQUISA_EM = dados.data;
export const PRAZO_DA_CRECHE = { ...dados.prazo, fonte: fontes[dados.prazo.fonte] };

export const entregaDe = (oportunidade: string) => ENTREGAS.find((e) => e.oportunidade === oportunidade);
/** Oportunidade em que o serviço aparece, também quando é só a etapa ligada. */
export const oportunidadeDoServico = (id: string) =>
  OPORTUNIDADES.find((o) => o.servicos.includes(id) || o.ligados.includes(id));

/** Quando o prazo terminaria, se contasse do dia da notícia. */
export const FIM_DO_PRAZO = new Date(Date.parse(PRAZO_DA_CRECHE.publicada) + PRAZO_DA_CRECHE.dias * 86_400_000)
  .toISOString()
  .slice(0, 10);
