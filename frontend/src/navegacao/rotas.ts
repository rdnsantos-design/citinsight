import type { IndiceHomeId } from '../data/indicesCatalogoHome';
import type { AbaIndices } from '../views/IndicesView';
import { PASTAS_JOINVILLE_CATALOGO } from '../data/okrsLocalStore';

/**
 * Endereço de cada tela. Toda tela nova entra aqui, nos dois sentidos: `lerEndereco` e `montarEndereco`.
 * Endereço publicado não muda: alguém pode ter guardado o link.
 */

/** Sem aba, é o Resumo. `arvore` é a aba Indicadores; `comparar` abre nela a comparação por cidade. */
export const ABAS_PASTA = ['arvore', 'comparar', 'consultor', 'metas'] as const;
export type AbaPasta = (typeof ABAS_PASTA)[number];

export const ABAS_ARRECADACAO = [
  'oportunidades',
  'resumo',
  'mensal',
  'evolucao',
  'comparar',
  'economia',
  'aliquotas',
  'legislacao',
  'fontes',
] as const;
export type AbaArrecadacao = (typeof ABAS_ARRECADACAO)[number];

const ABAS_COMPARAR = ['nacional', 'eficiencia', 'series', 'duas_torres'] as const;
export type AbaComparar = (typeof ABAS_COMPARAR)[number];

const ABAS_TECNICO = ['relatorio', 'auditoria', 'etl'] as const;
export type AbaTecnico = (typeof ABAS_TECNICO)[number];

/** Aba de Pastas e metas. Sem aba, é a Situação. */
export type AbaPastas = 'metas' | 'indicadores';

const ABAS_INDICES: readonly AbaIndices[] = ['ips', 'csc', 'iegm', 'matriz', 'importar'];
const INDICES: readonly IndiceHomeId[] = [
  'ips-2026',
  'csc-2026',
  'iegm-2024',
  'idgm-2024',
  'clp-2026',
  'igma',
  'remf',
];

/** Serviços com estudo; o conteúdo fica em `data/servicosCidadao.ts`. */
export const SERVICOS_CIDADAO = ['posto-de-saude', 'creche', 'iluminacao'] as const;
export type ServicoCidadao = (typeof SERVICOS_CIDADAO)[number];

/** Os outros serviços abrem pelo endereço da própria Carta, que tem sempre mais de uma palavra. */
const FICHA_DA_CARTA = /^[a-z0-9]+(-[a-z0-9]+)+$/;

export const GRUPOS_OBSERVADOS = ['todos', 'nucleo', 'aprofundados', 'selecionados'] as const;
export type GrupoNaRota = (typeof GRUPOS_OBSERVADOS)[number];

/** Sem aba, é a lista de estudos. */
const ABAS_CIDADAO = ['oportunidades', 'indicadores', 'catalogo', 'jornadas', 'percepcao'] as const;
export type AbaCidadao = (typeof ABAS_CIDADAO)[number];

/** Jornadas com página própria. */
export const JORNADAS_COM_PAGINA = ['exame-de-laboratorio', 'abordagem-social'] as const;
export type JornadaComPagina = (typeof JORNADAS_COM_PAGINA)[number];

/** Entregas propostas em Oportunidades que têm material em página própria. */
export const ENTREGAS_COM_PAGINA = ['orientar-na-entrada'] as const;
export type EntregaComPagina = (typeof ENTREGAS_COM_PAGINA)[number];

interface PastaNaRota {
  pasta?: string;
  /** Aba da página da Pasta. */
  abaPasta?: AbaPasta;
}

export type Rota =
  | ({ secao: 'prefeita'; indice?: IndiceHomeId; implantacao?: boolean; acompanhamento?: boolean } & PastaNaRota)
  | ({ secao: 'ouvidoria' } & PastaNaRota)
  // `filtro` é a Pasta escolhida na lista de metas; `pasta` é a página da Pasta; `meta`, a da meta.
  | ({ secao: 'pastas'; aba?: AbaPastas; filtro?: string; meta?: string } & PastaNaRota)
  | { secao: 'colegiado' }
  | { secao: 'banco' }
  | { secao: 'eleicoes' }
  | { secao: 'indices'; aba?: AbaIndices }
  | { secao: 'benchmarking'; aba?: AbaComparar }
  | { secao: 'arrecadacao'; aba?: AbaArrecadacao; caso?: string }
  // `ficha` é um serviço da Carta sem estudo; `grupo` filtra o catálogo.
  | {
      secao: 'cidadao';
      servico?: ServicoCidadao;
      ficha?: string;
      aba?: AbaCidadao;
      grupo?: GrupoNaRota;
      jornada?: JornadaComPagina;
      entrega?: EntregaComPagina;
    }
  | { secao: 'tecnico'; aba?: AbaTecnico }
  | { secao: 'desatualizados'; item?: string };

export type NavSection = Exclude<Rota['secao'], 'desatualizados'>;

/** Início do endereço de cada parte do menu. */
const BASE: Record<Exclude<NavSection, 'prefeita'>, string> = {
  indices: '/rankings',
  pastas: '/pastas',
  colegiado: '/colegiado',
  ouvidoria: '/ouvidoria',
  benchmarking: '/comparar',
  banco: '/status-do-banco',
  eleicoes: '/eleicoes',
  arrecadacao: '/arrecadacao',
  cidadao: '/cidadao',
  tecnico: '/configuracoes',
};

function umDe<T extends string>(lista: readonly T[], valor: string | null | undefined): T | undefined {
  return lista.find((item) => item === valor);
}

function siglaValida(texto: string | null | undefined): string | undefined {
  const sigla = texto?.toUpperCase();
  return PASTAS_JOINVILLE_CATALOGO.find((p) => p.sigla === sigla)?.sigla;
}

function partesDoCaminho(caminho: string): string[] | null {
  try {
    return caminho.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null; // "%" solto no endereço.
  }
}

/** Devolve null quando o endereço não corresponde a nenhuma tela. */
export function lerEndereco(endereco: string): Rota | null {
  const url = new URL(endereco, 'https://citinsight.invalid');
  const partes = partesDoCaminho(url.pathname);
  if (!partes) return null;
  const [inicio, segundo, terceiro, quarto] = partes;
  const abaPasta = umDe(ABAS_PASTA, url.searchParams.get('aba'));
  const comPasta = <R extends object>(rota: R, sigla: string | undefined): (R & PastaNaRota) | null => {
    const pasta = siglaValida(sigla);
    return pasta ? { ...rota, pasta, ...(abaPasta && { abaPasta }) } : null;
  };
  const comAba = <R extends object, A extends string>(rota: R, lista: readonly A[]) => {
    if (partes.length === 1) return rota;
    const aba = umDe(lista, segundo);
    return aba && partes.length === 2 ? { ...rota, aba } : null;
  };

  switch (inicio) {
    case undefined:
      return { secao: 'prefeita' };
    case 'implantacao':
      return partes.length === 1 ? { secao: 'prefeita', implantacao: true } : null;
    case 'acompanhamento':
      return partes.length === 1 ? { secao: 'prefeita', acompanhamento: true } : null;
    case 'prefeita':
      return segundo === 'pastas' && partes.length === 3
        ? comPasta({ secao: 'prefeita' as const }, terceiro)
        : null;
    case 'indices': {
      const indice = umDe(INDICES, segundo);
      if (!indice) return null;
      if (partes.length === 2) return { secao: 'prefeita', indice };
      return terceiro === 'pastas' && partes.length === 4
        ? comPasta({ secao: 'prefeita' as const, indice }, quarto)
        : null;
    }
    case 'secretario': // Endereço da antiga Visão do Secretário.
      if (partes.length === 1) return { secao: 'pastas' };
      return segundo === 'pastas' && partes.length === 3
        ? comPasta({ secao: 'pastas' as const }, terceiro)
        : null;
    case 'ouvidoria':
      if (partes.length === 1) return { secao: 'ouvidoria' };
      return segundo === 'pastas' && partes.length === 3
        ? comPasta({ secao: 'ouvidoria' as const }, terceiro)
        : null;
    case 'pastas':
      if (partes.length === 1) return { secao: 'pastas' };
      if (partes.length !== 2) return null;
      return segundo === 'indicadores'
        ? { secao: 'pastas', aba: 'indicadores' }
        : comPasta({ secao: 'pastas' as const }, segundo);
    case 'metas': {
      if (partes.length !== 1) return null;
      const meta = url.searchParams.get('meta');
      if (meta) return { secao: 'pastas', aba: 'metas', meta };
      const filtro = siglaValida(url.searchParams.get('pasta'));
      return { secao: 'pastas', aba: 'metas', ...(filtro && { filtro }) };
    }
    case 'colegiado':
      return partes.length === 1 ? { secao: 'colegiado' } : null;
    case 'status-do-banco':
      return partes.length === 1 ? { secao: 'banco' } : null;
    case 'eleicoes':
      return partes.length === 1 ? { secao: 'eleicoes' } : null;
    case 'rankings':
      return comAba({ secao: 'indices' as const }, ABAS_INDICES);
    case 'comparar':
      return comAba({ secao: 'benchmarking' as const }, ABAS_COMPARAR);
    case 'configuracoes':
      return comAba({ secao: 'tecnico' as const }, ABAS_TECNICO);
    case 'arrecadacao':
      if (segundo === 'casos') {
        return terceiro && partes.length === 3 ? { secao: 'arrecadacao', caso: terceiro } : null;
      }
      return comAba({ secao: 'arrecadacao' as const }, ABAS_ARRECADACAO);
    case 'cidadao': {
      if (segundo === 'jornadas' && partes.length === 3) {
        const jornada = umDe(JORNADAS_COM_PAGINA, terceiro);
        return jornada ? { secao: 'cidadao', aba: 'jornadas', jornada } : null;
      }
      if (segundo === 'oportunidades' && partes.length === 3) {
        const entrega = umDe(ENTREGAS_COM_PAGINA, terceiro);
        return entrega ? { secao: 'cidadao', aba: 'oportunidades', entrega } : null;
      }
      if (segundo !== 'servicos') {
        const grupo = umDe(GRUPOS_OBSERVADOS, url.searchParams.get('grupo'));
        return segundo === 'catalogo' && partes.length === 2 && grupo
          ? { secao: 'cidadao', aba: 'catalogo', grupo }
          : comAba({ secao: 'cidadao' as const }, ABAS_CIDADAO);
      }
      if (!terceiro || partes.length !== 3) return null;
      const servico = umDe(SERVICOS_CIDADAO, terceiro);
      if (servico) return { secao: 'cidadao', servico };
      return FICHA_DA_CARTA.test(terceiro) ? { secao: 'cidadao', ficha: terceiro } : null;
    }
    case 'dados-desatualizados': {
      const item = url.searchParams.get('item');
      return partes.length === 1 ? { secao: 'desatualizados', ...(item && { item }) } : null;
    }
    default:
      return null;
  }
}

function comBusca(caminho: string, campo: string, valor: string | undefined): string {
  return valor ? `${caminho}?${campo}=${encodeURIComponent(valor)}` : caminho;
}

export function montarEndereco(rota: Rota): string {
  switch (rota.secao) {
    case 'prefeita': {
      if (rota.pasta) {
        const antes = rota.indice ? `/indices/${rota.indice}` : '/prefeita';
        return comBusca(`${antes}/pastas/${rota.pasta}`, 'aba', rota.abaPasta);
      }
      if (rota.indice) return `/indices/${rota.indice}`;
      if (rota.acompanhamento) return '/acompanhamento';
      return rota.implantacao ? '/implantacao' : '/';
    }
    case 'ouvidoria':
      return rota.pasta
        ? comBusca(`${BASE.ouvidoria}/pastas/${rota.pasta}`, 'aba', rota.abaPasta)
        : BASE.ouvidoria;
    case 'pastas':
      if (rota.pasta) return comBusca(`${BASE.pastas}/${rota.pasta}`, 'aba', rota.abaPasta);
      if (rota.meta) return comBusca('/metas', 'meta', rota.meta);
      if (rota.aba === 'metas') return comBusca('/metas', 'pasta', rota.filtro);
      return rota.aba ? `${BASE.pastas}/${rota.aba}` : BASE.pastas;
    case 'arrecadacao':
      if (rota.caso) return `${BASE.arrecadacao}/casos/${encodeURIComponent(rota.caso)}`;
      return rota.aba ? `${BASE.arrecadacao}/${rota.aba}` : BASE.arrecadacao;
    case 'cidadao':
      if (rota.servico ?? rota.ficha) return `${BASE.cidadao}/servicos/${rota.servico ?? rota.ficha}`;
      if (rota.aba === 'catalogo') return comBusca(`${BASE.cidadao}/catalogo`, 'grupo', rota.grupo);
      if (rota.jornada) return `${BASE.cidadao}/jornadas/${rota.jornada}`;
      if (rota.entrega) return `${BASE.cidadao}/oportunidades/${rota.entrega}`;
      return rota.aba ? `${BASE.cidadao}/${rota.aba}` : BASE.cidadao;
    case 'colegiado':
    case 'banco':
    case 'eleicoes':
      return BASE[rota.secao];
    case 'desatualizados':
      return comBusca('/dados-desatualizados', 'item', rota.item);
    default:
      return rota.aba ? `${BASE[rota.secao]}/${rota.aba}` : BASE[rota.secao];
  }
}
