import React from 'react';
import {
  Briefcase,
  Building2,
  ClipboardCheck,
  Landmark,
  Layers,
  MessageSquareText,
  Scale,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import { LinkInterno } from '../navegacao/LinkInterno';
import { POPULACAO_JOINVILLE } from '../data/citinsightData';

export type NavSection =
  | 'prefeita'
  | 'secretario'
  | 'indices'
  | 'governanca'
  | 'okrs'
  | 'ouvidoria'
  | 'benchmarking'
  | 'arrecadacao'
  | 'tecnico';

interface SidebarProps {
  /** null quando nenhuma parte do menu está aberta. */
  activeSection: NavSection | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  totalMunicipios: number;
}

interface NavGroup {
  title: string;
  items: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Gestão da Cidade',
    items: [
      { id: 'prefeita', label: 'Visão da Prefeita', icon: ClipboardCheck },
      { id: 'secretario', label: 'Visão do Secretário', icon: Briefcase },
      { id: 'indices', label: 'Rankings e Temas em Comum', icon: Layers },
      { id: 'okrs', label: 'Metas e Projetos', icon: Target },
    ],
  },
  {
    title: 'Finanças',
    items: [{ id: 'arrecadacao', label: 'Arrecadação', icon: Landmark }],
  },
  {
    title: 'Consultas',
    items: [
      { id: 'governanca', label: 'Todas as Pastas (25)', icon: Building2 },
      { id: 'ouvidoria', label: 'Ouvidoria (Voz do Cidadão)', icon: MessageSquareText },
      { id: 'benchmarking', label: 'Comparar Cidades', icon: Scale },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  mobileOpen,
  onCloseMobile,
  totalMunicipios,
}) => {
  const isTecnicoActive = activeSection === 'tecnico';

  const content = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between h-16 px-6 border-b border-slate-200">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          CitInsight
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-md focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 py-4 border-b border-slate-100">
        <p className="text-xs font-medium text-slate-500">Prefeitura de Joinville</p>
        <p className="mt-0.5 text-sm font-semibold text-slate-900">Código IBGE 4209102</p>
        <p className="mt-1 text-xs text-slate-500 tabular-nums">
          {POPULACAO_JOINVILLE.toLocaleString('pt-BR')} hab · {totalMunicipios} municípios públicos
        </p>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <LinkInterno
                    key={item.id}
                    para={{ secao: item.id }}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={onCloseMobile}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
                      isActive
                        ? 'bg-teal-50 text-teal-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </LinkInterno>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Rodapé discreto: Configurações e Dados + transparência de fontes */}
      <div className="border-t border-slate-200 px-3 pt-2.5 pb-4 space-y-3">
        <LinkInterno
          para={{ secao: 'tecnico' }}
          aria-current={isTecnicoActive ? 'page' : undefined}
          onClick={onCloseMobile}
          className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
            isTecnicoActive
              ? 'bg-slate-100 text-slate-900'
              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
          }`}
        >
          <ShieldCheck
            className={`w-3.5 h-3.5 shrink-0 ${isTecnicoActive ? 'text-teal-700' : 'text-slate-400'}`}
          />
          <span className="truncate">Configurações e Dados</span>
        </LinkInterno>

        <div className="px-3 text-[11px] text-slate-500 space-y-0.5">
          <p className="font-medium text-slate-600">Apenas Dados Públicos/Abertos</p>
          <p className="leading-relaxed">
            IBGE (Tab. 6579) · Siconfi · SNIS · Inep · DataSUS · Transparência · Anatel · RedeSIM
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block print:hidden w-64 shrink-0 h-screen sticky top-0">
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
