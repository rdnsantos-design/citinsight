import React from 'react';
import {
  Building2,
  ChartNoAxesColumn,
  Database,
  HeartHandshake,
  House,
  Landmark,
  MessageSquareText,
  Scale,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { useCidadeAtiva } from '../context/CidadeContext';
import { LinkInterno } from '../navegacao/LinkInterno';
import { SeletorCidade } from './SeletorCidade';

export type NavSection =
  | 'prefeita'
  | 'pastas'
  | 'colegiado'
  | 'arrecadacao'
  | 'cidadao'
  | 'indices'
  | 'benchmarking'
  | 'ouvidoria'
  | 'banco'
  | 'tecnico';

export const ROTULO_SECAO: Record<NavSection, string> = {
  prefeita: 'Visão da Prefeita',
  pastas: 'Pastas e metas',
  colegiado: 'Colegiado',
  arrecadacao: 'Arrecadação',
  cidadao: 'Cidadão',
  indices: 'Índices',
  benchmarking: 'Comparar cidades',
  ouvidoria: 'Ouvidoria',
  banco: 'Status do banco',
  tecnico: 'Dados e ajustes',
};

export const ICONE_SECAO: Record<NavSection, React.ComponentType<{ className?: string }>> = {
  prefeita: House,
  pastas: Building2,
  colegiado: Users,
  arrecadacao: Landmark,
  cidadao: HeartHandshake,
  indices: ChartNoAxesColumn,
  benchmarking: Scale,
  ouvidoria: MessageSquareText,
  banco: Database,
  tecnico: SlidersHorizontal,
};

const GRUPOS: Array<{ titulo: string; secoes: NavSection[] }> = [
  { titulo: 'Gestão', secoes: ['prefeita', 'pastas', 'colegiado'] },
  { titulo: 'Finanças', secoes: ['arrecadacao'] },
  { titulo: 'Serviços', secoes: ['cidadao'] },
  { titulo: 'Consultas', secoes: ['indices', 'benchmarking', 'ouvidoria', 'banco'] },
];

interface SidebarProps {
  /** null quando nenhuma parte do menu está aberta. */
  activeSection: NavSection | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeSection, mobileOpen, onCloseMobile }) => {
  const { cidadeAtiva } = useCidadeAtiva();

  const item = (secao: NavSection) => {
    const Icone = ICONE_SECAO[secao];
    const ativo = activeSection === secao;
    return (
      <LinkInterno
        key={secao}
        para={{ secao }}
        aria-current={ativo ? 'page' : undefined}
        onClick={onCloseMobile}
        className={`flex items-center gap-3 min-h-11 px-3 text-base font-medium rounded-lg whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
          ativo ? 'bg-teal-100 text-teal-900 font-semibold' : 'text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Icone className={`w-5 h-5 shrink-0 ${ativo ? 'text-teal-800' : 'text-slate-500'}`} />
        {ROTULO_SECAO[secao]}
      </LinkInterno>
    );
  };

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="px-6 pt-6 pb-2">
        <div className="flex items-start justify-between">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900">
            CitInsight
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fechar menu"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 -mt-2 -mr-3 text-slate-600 hover:text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-sm text-slate-600">Prefeitura de {cidadeAtiva.nome}</p>
        <SeletorCidade variant="menu" />
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <nav aria-label="Navegação principal" className="space-y-4 pt-2">
          {GRUPOS.map(({ titulo, secoes }) => (
            <div key={titulo}>
              <p className="px-3 mb-1 text-sm font-medium text-slate-600">{titulo}</p>
              {secoes.map(item)}
            </div>
          ))}
        </nav>
        <div className="mt-4 pt-3 border-t border-slate-200">
          {item('tecnico')}
          <p className="px-3 pt-3 text-xs leading-relaxed text-slate-600">Só dados públicos.</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block print:hidden w-64 shrink-0 h-screen sticky top-0 z-40">
        {content}
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden print:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full">{content}</aside>
        </div>
      )}
    </>
  );
};
