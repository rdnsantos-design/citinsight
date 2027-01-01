import dados from './jornadasServicos.json';
import { FICHAS } from './cartaServicos';
import type { JornadaComPagina } from '../navegacao/rotas';
import { observadoPorId } from './servicosObservados';

/**
 * Em que etapa cada um dos 94 serviços entra e o que não pode ser contado duas vezes. Refeito por
 * `backend/scripts/importar_jornadas.py`. A jornada é hipótese da pesquisa, com código próprio: não é serviço,
 * não soma e não serve para juntar casos.
 */
export interface Papel {
  nome: string;
  passos: string[];
  termina: string;
  conta: string;
  cuidado: string;
}

export interface EtapaDoServico {
  id: string;
  jornada: string;
  papel: keyof typeof dados.papeis;
  etapa: string;
  /** Falso quando o serviço só informa ou dá acesso. */
  entrega: boolean;
  canais: string[];
}

export interface Jornada {
  id: string;
  nome: string;
  cuidado: string;
  servicos: string[];
}

/** `nome` só vem quando o serviço está fora dos 94. */
interface Ponta {
  id: string;
  nome?: string;
}
export interface Relacao {
  de: Ponta;
  para: Ponta;
  texto: string;
}

export const ETAPAS = dados.servicos as EtapaDoServico[];
export const JORNADAS: Jornada[] = dados.jornadas;
export const RELACOES: Relacao[] = dados.relacoes;
export const PAGINAS_ANTIGAS = dados.paginasAntigas;
export const AVISOS: Record<string, string> = dados.avisos;
export const DESCRICOES: Record<string, string> = dados.descricoes;
export const JORNADAS_EM = dados.data;
/** Os canais são o jeito de chegar, e não um caminho: ficam à parte. */
export const JORNADA_DOS_CANAIS = 'JF_ACESSO_DIGITAL';

/** Jornada aberta etapa por etapa, em página própria. */
export const PAGINA_DA_JORNADA: Record<string, JornadaComPagina | undefined> = {
  JF_LABORATORIO: 'exame-de-laboratorio',
  JF_SEAS: 'abordagem-social',
};

export const papelDe = ({ papel }: EtapaDoServico): Papel => dados.papeis[papel];
const porId = new Map(ETAPAS.map((e) => [e.id, e]));
export const etapaDe = (id: string) => porId.get(id);
/** Jornadas de um serviço só: não são caminho, mas têm página etapa por etapa. */
export const SERVICOS_ETAPA_POR_ETAPA = ETAPAS.filter(
  (e) => PAGINA_DA_JORNADA[e.jornada] && !JORNADAS.some((j) => j.id === e.jornada)
);
export const jornadaDe = (id: string) => JORNADAS.find((j) => j.servicos.includes(id));

const nomes = new Map(FICHAS.map((f) => [f.id, f.nome]));
export const nomeDoServico = (id: string) => nomes.get(id) ?? observadoPorId(id)?.nome ?? id;
const nomeDaPonta = (p: Ponta) => p.nome ?? nomeDoServico(p.id);

/** O outro lado de cada relação do serviço. */
export const ligadosA = (id: string) =>
  RELACOES.filter((r) => r.de.id === id || r.para.id === id).map((r) => {
    const outro = r.de.id === id ? r.para : r.de;
    return { id: outro.id, nome: nomeDaPonta(outro), texto: r.texto, nos94: !outro.nome };
  });
