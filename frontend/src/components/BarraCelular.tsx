import React from 'react';
import { Menu } from 'lucide-react';
import { LinkInterno } from '../navegacao/LinkInterno';
import { ICONE_SECAO, type NavSection } from './Sidebar';

const ATALHOS: Array<{ secao: NavSection; nome: string }> = [
  { secao: 'prefeita', nome: 'Prefeita' },
  { secao: 'pastas', nome: 'Pastas' },
  { secao: 'arrecadacao', nome: 'Arrecadação' },
];

const estilo = (ativo: boolean) =>
  `flex flex-col items-center justify-center gap-1 min-h-14 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700 ${
    ativo ? 'font-semibold text-teal-700' : 'font-medium text-slate-600'
  }`;

/** Menu do celular, no pé da tela. "Mais" abre o menu completo. */
export const BarraCelular: React.FC<{
  activeSection: NavSection | null;
  onAbrirMenu: () => void;
}> = ({ activeSection, onAbrirMenu }) => {
  const emAtalho = ATALHOS.some((a) => a.secao === activeSection);
  return (
    <nav
      aria-label="Atalhos"
      className="lg:hidden print:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
    >
      {ATALHOS.map(({ secao, nome }) => {
        const Icone = ICONE_SECAO[secao];
        const ativo = activeSection === secao;
        return (
          <LinkInterno
            key={secao}
            para={{ secao }}
            aria-current={ativo ? 'page' : undefined}
            className={estilo(ativo)}
          >
            <Icone className="w-5 h-5" />
            {nome}
          </LinkInterno>
        );
      })}
      <button
        type="button"
        onClick={onAbrirMenu}
        className={estilo(activeSection !== null && !emAtalho)}
      >
        <Menu className="w-5 h-5" aria-hidden="true" />
        Mais
      </button>
    </nav>
  );
};
