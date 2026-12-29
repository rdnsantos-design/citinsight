import type { NavSection } from '../components/Sidebar';
import type { IndiceHomeId } from '../data/indicesCatalogoHome';
import type { AbaIndices } from '../views/IndicesView';
import { PASTAS_JOINVILLE_CATALOGO } from '../data/okrsLocalStore';

/**
 * Endereço de cada tela. Toda tela nova entra aqui, nos dois sentidos: `lerEndereco` e `montarEndereco`.
 * Endereço publicado não muda: alguém pode ter guardado o link.
 */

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
  'fontes',
] as const;
export type AbaArrecadacao = (typeof ABAS_ARRECADACAO)[number];

const ABAS_COMPARAR = ['nacional', 'eficiencia', 'series', 'duas_torres'] as const;
export type AbaComparar = (typeof ABAS_COMPARAR)[number];

const ABAS_TECNICO = ['relatorio', 'auditoria', 'etl'] as const;
export type AbaTecnico = (typeof ABAS_TECNICO)[number];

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

interface PastaNaRota {
  pasta?: string;
  /** Aba da página da Pasta. */
  abaPasta?: AbaPasta;
}

export type Rota =
  | ({ secao: 'prefeita'; indice?: IndiceHomeId; implantacao?: boolean } & PastaNaRota)
  | ({ secao: 'secretario' | 'ouvidoria' | 'governanca' } & PastaNaRota)
  | { secao: 'indices'; aba?: AbaIndices }
  | { secao: 'okrs'; pasta?: string }
  | { secao: 'benchmarking'; aba?: AbaComparar }
  | { secao: 'arrecadacao'; aba?: AbaArrecadacao; caso?: string }
  | { secao: 'tecnico'; aba?: AbaTecnico }
  | { secao: 'desatualizados'; item?: string };

/** Início do endereço de cada parte do menu. */
const BASE: Record<Exclude<NavSection, 'prefeita'>, string> = {
  secretario: '/secretario',
  indices: '/rankings',
  governanca: '/pastas',
  okrs: '/metas',
  ouvidoria: '/ouvidoria',
  benchmarking: '/comparar',
  arrecadacao: '/arrecadacao',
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
    case 'secretario':
    case 'ouvidoria':
      if (partes.length === 1) return { secao: inicio };
      return segundo === 'pastas' && partes.length === 3 ? comPasta({ secao: inicio }, terceiro) : null;
    case 'pastas':
      if (partes.length === 1) return { secao: 'governanca' };
      return partes.length === 2 ? comPasta({ secao: 'governanca' as const }, segundo) : null;
    case 'metas': {
      if (partes.length !== 1) return null;
      const pasta = siglaValida(url.searchParams.get('pasta'));
      return { secao: 'okrs', ...(pasta && { pasta }) };
    }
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
      return rota.implantacao ? '/implantacao' : '/';
    }
    case 'secretario':
    case 'ouvidoria':
      return rota.pasta
        ? comBusca(`${BASE[rota.secao]}/pastas/${rota.pasta}`, 'aba', rota.abaPasta)
        : BASE[rota.secao];
    case 'governanca':
      return rota.pasta
        ? comBusca(`${BASE.governanca}/${rota.pasta}`, 'aba', rota.abaPasta)
        : BASE.governanca;
    case 'okrs':
      return comBusca(BASE.okrs, 'pasta', rota.pasta);
    case 'arrecadacao':
      if (rota.caso) return `${BASE.arrecadacao}/casos/${encodeURIComponent(rota.caso)}`;
      return rota.aba ? `${BASE.arrecadacao}/${rota.aba}` : BASE.arrecadacao;
    case 'desatualizados':
      return comBusca('/dados-desatualizados', 'item', rota.item);
    default:
      return rota.aba ? `${BASE[rota.secao]}/${rota.aba}` : BASE[rota.secao];
  }
}
