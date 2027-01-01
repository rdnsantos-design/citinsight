import type { ComponentType } from 'react';
import {
  BookOpenText,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  ClipboardCheck,
  Database,
  FileCheck,
  Flag,
  HeartHandshake,
  House,
  Landmark,
  Lightbulb,
  ListChecks,
  MapPinned,
  MessageSquareText,
  Percent,
  ReceiptText,
  Route,
  Scale,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Users,
  Vote,
} from 'lucide-react';
import type { AbaArrecadacao, AbaCidadao, NavSection, Rota } from './rotas';

/**
 * Os três módulos do sistema e o menu de cada um. A troca de módulo fica no alto da tela, e o menu mostra
 * só o módulo aberto. Tela nova entra aqui, além de `rotas.ts`.
 */

export type ModuloId = 'gestao' | 'arrecadacao' | 'cidadao';
type Icone = ComponentType<{ className?: string }>;

export interface ItemMenu {
  id: string;
  nome: string;
  /** Nome curto no pé do celular. Sem ele, o item fica em "Mais". */
  atalho?: string;
  icone: Icone;
  para: Rota;
}

export interface Modulo {
  nome: string;
  frase: string;
  icone: Icone;
  inicio: Rota;
  menu: ItemMenu[];
}

const doImposto = (id: AbaArrecadacao, nome: string, icone: Icone, atalho?: string): ItemMenu => ({
  id,
  nome,
  icone,
  atalho,
  para: { secao: 'arrecadacao', aba: id },
});
const daSecao = (
  secao: Exclude<NavSection, 'arrecadacao'>,
  nome: string,
  icone: Icone,
  atalho?: string
): ItemMenu => ({ id: secao, nome, icone, atalho, para: { secao } });

const doCidadao = (aba: AbaCidadao, nome: string, icone: Icone, atalho?: string): ItemMenu => ({
  id: `cidadao-${aba}`,
  nome,
  icone,
  atalho,
  para: { secao: 'cidadao', aba },
});

export const MODULOS: Record<ModuloId, Modulo> = {
  gestao: {
    nome: 'Gestão',
    frase: 'Metas, ações e cobranças',
    icone: House,
    inicio: { secao: 'prefeita' },
    menu: [
      daSecao('prefeita', 'Visão da Prefeita', House, 'Prefeita'),
      {
        id: 'prioridades',
        nome: 'Prioridades do ano',
        atalho: 'Prioridades',
        icone: Flag,
        para: { secao: 'prefeita', implantacao: true },
      },
      {
        id: 'acompanhamento',
        nome: 'Acompanhamento',
        icone: ClipboardCheck,
        para: { secao: 'prefeita', acompanhamento: true },
      },
      daSecao('pastas', 'Pastas e metas', Building2, 'Pastas'),
      daSecao('colegiado', 'Colegiado', Users, 'Colegiado'),
    ],
  },
  arrecadacao: {
    nome: 'Arrecadação',
    frase: 'Onde a receita pode melhorar',
    icone: Landmark,
    inicio: { secao: 'arrecadacao' },
    menu: [
      doImposto('oportunidades', 'Oportunidades', Search, 'Casos'),
      doImposto('resumo', 'Resumo', ReceiptText, 'Resumo'),
      doImposto('mensal', 'Mês a mês', CalendarDays),
      doImposto('evolucao', 'Evolução', TrendingUp),
      doImposto('comparar', 'Comparar impostos', Scale, 'Comparar'),
      doImposto('economia', 'Economia', BriefcaseBusiness),
      doImposto('aliquotas', 'Alíquotas', Percent),
      doImposto('legislacao', 'Legislação', BookOpenText),
      doImposto('fontes', 'Fontes e qualidade', FileCheck),
    ],
  },
  cidadao: {
    nome: 'Cidadão',
    frase: 'Como o serviço chega às pessoas',
    icone: HeartHandshake,
    inicio: { secao: 'cidadao' },
    menu: [
      daSecao('cidadao', 'Serviços', HeartHandshake, 'Serviços'),
      doCidadao('oportunidades', 'Oportunidades', Lightbulb),
      doCidadao('indicadores', 'O que tem indicador', ListChecks),
      doCidadao('catalogo', 'Catálogo de serviços', BookOpenText, 'Catálogo'),
      doCidadao('jornadas', 'Jornadas', Route),
      doCidadao('percepcao', 'Percepção da população', MapPinned, 'Percepção'),
      daSecao('ouvidoria', 'Ouvidoria', MessageSquareText, 'Ouvidoria'),
    ],
  },
};
export const IDS_MODULOS = Object.keys(MODULOS) as ModuloId[];

/** Servem aos três módulos: abrir uma delas não tira a pessoa do módulo em que está. */
export const CONSULTAR: ItemMenu[] = [
  daSecao('indices', 'Índices', ChartNoAxesColumn),
  daSecao('benchmarking', 'Comparar cidades', Scale),
  daSecao('eleicoes', 'Eleições', Vote),
];
/** De quem cuida do sistema: também nos três módulos, no pé do menu. */
export const SOBRE_OS_DADOS: ItemMenu[] = [
  daSecao('banco', 'Status do banco', Database),
  daSecao('tecnico', 'Dados e ajustes', SlidersHorizontal),
];

export const nomeDaSecao = (secao: NavSection): string =>
  [...Object.values(MODULOS).flatMap((m) => m.menu), ...CONSULTAR, ...SOBRE_OS_DADOS].find(
    (i) => i.id === secao
  )?.nome ??
  MODULOS.arrecadacao.nome;

/** Módulo da tela, ou null quando ela serve aos três. */
export function moduloDaRota(rota: Rota | null): ModuloId | null {
  switch (rota?.secao) {
    case 'prefeita':
    case 'pastas':
    case 'colegiado':
      return 'gestao';
    case 'arrecadacao':
    case 'cidadao':
      return rota.secao;
    case 'ouvidoria': // A página da Pasta é de Gestão, mesmo aberta pela Ouvidoria.
      return rota.pasta ? 'gestao' : 'cidadao';
    default:
      return null;
  }
}

/** Sem aba no endereço, abre a que serve à cidade: os casos foram escritos só para Joinville. */
export const abaDaArrecadacao = (
  rota: { aba?: AbaArrecadacao; caso?: string },
  ehJoinville: boolean
): AbaArrecadacao => rota.aba ?? (rota.caso || ehJoinville ? 'oportunidades' : 'resumo');

/** Item do menu que corresponde à tela aberta. */
export function itemDaRota(rota: Rota | null, ehJoinville: boolean): string | null {
  if (!rota || rota.secao === 'desatualizados') return null;
  if (rota.secao === 'arrecadacao') return abaDaArrecadacao(rota, ehJoinville);
  if (rota.secao === 'cidadao' && (rota.aba || rota.ficha)) return `cidadao-${rota.aba ?? 'catalogo'}`;
  if (rota.secao === 'ouvidoria' && rota.pasta) return 'pastas';
  if (rota.secao === 'prefeita' && rota.implantacao) return 'prioridades';
  if (rota.secao === 'prefeita' && rota.acompanhamento) return 'acompanhamento';
  return rota.secao;
}

/** Telas já trocadas para o desenho do DESIGN_SYSTEM.md. As outras entram aqui, uma de cada vez. */
export function temVisualNovo(rota: Rota, ehJoinville: boolean): boolean {
  switch (rota.secao) {
    case 'prefeita':
      return Boolean(rota.pasta) || !rota.indice;
    case 'pastas':
    case 'colegiado':
      return true;
    case 'arrecadacao':
      return ['oportunidades', 'legislacao'].includes(abaDaArrecadacao(rota, ehJoinville));
    case 'cidadao':
      return true;
    case 'ouvidoria':
      return Boolean(rota.pasta);
    default:
      return false;
  }
}
