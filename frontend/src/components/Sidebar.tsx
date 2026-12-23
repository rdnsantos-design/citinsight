import React from 'react';
import {
  Briefcase,
  Building2,
  ClipboardCheck,
  Layers,
  Scale,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';

export type NavSection =
  | 'prefeita'
  | 'secretario'
  | 'indices'
  | 'governanca'
  | 'okrs'
  | 'benchmarking'
  | 'tecnico';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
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
    title: 'Gestão Executiva',
    items: [
      { id: 'prefeita', label: 'Visão da Prefeita', icon: ClipboardCheck },
      { id: 'secretario', label: 'Visão do Secretário', icon: Briefcase },
      { id: 'indices', label: 'Índices & Sobreposição', icon: Layers },
      { id: 'governanca', label: 'Governança & Alavancas', icon: Building2 },
      { id: 'okrs', label: 'OKRs por Pasta', icon: Target },
    ],
  },
  {
    title: 'Análise e Base Técnica',
    items: [
      { id: 'benchmarking', label: 'Benchmarking & Séries', icon: Scale },
      { id: 'tecnico', label: 'Central Técnica & Auditoria', icon: ShieldCheck },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  totalMunicipios,
}) => {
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
          654.888 hab · {totalMunicipios} municípios públicos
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
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      onCloseMobile();
                    }}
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
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-6 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
        <p className="font-medium text-slate-700">Apenas Dados Públicos/Abertos</p>
        <p className="leading-relaxed">
          IBGE (Tab. 6579) · Siconfi · SNIS · Inep · DataSUS · TCE-SC · Anatel · RedeSIM
        </p>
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
