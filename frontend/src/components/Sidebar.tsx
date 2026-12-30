import React from 'react';
import { LinkInterno } from '../navegacao/LinkInterno';
import { CONSULTAR, MODULOS, SOBRE_OS_DADOS, type ItemMenu, type ModuloId } from '../navegacao/modulos';

/** Itens do menu, no computador e na folha "Mais" do celular. */
export const ItensMenu: React.FC<{
  titulo: string;
  itens: ItemMenu[];
  /** null quando nenhuma parte do menu está aberta. */
  ativo: string | null;
  /** Letra menor, para o que só quem cuida do sistema usa. */
  discreto?: boolean;
  onEscolher?: () => void;
}> = ({ titulo, itens, ativo, discreto = false, onEscolher }) => (
  <nav aria-label={titulo}>
    <p className={`mb-1 px-3 font-semibold text-slate-600 ${discreto ? 'text-xs' : 'text-sm'}`}>{titulo}</p>
    {itens.map(({ id, nome, icone: Icone, para }) => (
      <LinkInterno
        key={id}
        para={para}
        aria-current={ativo === id ? 'page' : undefined}
        onClick={onEscolher}
        className={`flex min-h-11 items-center gap-3 rounded-lg px-3 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 ${
          discreto ? 'lg:min-h-9 text-sm' : 'text-base'
        } ${
          ativo === id
            ? 'bg-teal-100 font-semibold text-teal-900'
            : 'font-medium text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Icone className={`shrink-0 ${discreto ? 'h-4 w-4' : 'h-5 w-5'} ${ativo === id ? 'text-teal-800' : 'text-slate-500'}`} />
        {nome}
      </LinkInterno>
    ))}
  </nav>
);

/** Menu do computador: só o módulo aberto e, embaixo, o que serve aos três. "Sobre os dados" fica no pé. */
export const Sidebar: React.FC<{ modulo: ModuloId; ativo: string | null }> = ({ modulo, ativo }) => (
  <aside className="hidden lg:flex print:hidden sticky top-18 h-[calc(100vh-4.5rem)] w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-slate-200 bg-white px-3 py-4">
    <ItensMenu titulo={MODULOS[modulo].nome} itens={MODULOS[modulo].menu} ativo={ativo} />
    <div className="border-t border-slate-200 pt-4">
      <ItensMenu titulo="Consultar" itens={CONSULTAR} ativo={ativo} />
    </div>
    <div className="mt-auto border-t border-slate-200 pt-4">
      <ItensMenu titulo="Sobre os dados" itens={SOBRE_OS_DADOS} ativo={ativo} discreto />
      <p className="px-3 pt-3 text-xs text-slate-600">Só dados públicos.</p>
    </div>
  </aside>
);
