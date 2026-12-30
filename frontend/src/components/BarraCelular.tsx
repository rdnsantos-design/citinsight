import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useCidadeAtiva } from '../context/CidadeContext';
import { LinkInterno } from '../navegacao/LinkInterno';
import { CONSULTAR, MODULOS, SOBRE_OS_DADOS, type ModuloId } from '../navegacao/modulos';
import { SeletorCidade } from './SeletorCidade';
import { ItensMenu } from './Sidebar';
import { BotaoApresentacao } from './apresentacao/ModoApresentacao';

const estilo = (ativo: boolean) =>
  `flex flex-1 flex-col items-center justify-center gap-1 min-h-14 text-xs focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700 ${
    ativo ? 'font-semibold text-teal-700' : 'font-medium text-slate-600'
  }`;

/** O resto do menu do módulo, o que serve aos três módulos e a cidade. */
const FolhaMais: React.FC<{ modulo: ModuloId; ativo: string | null; onFechar: () => void }> = ({
  modulo,
  ativo,
  onFechar,
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const resto = MODULOS[modulo].menu.filter((item) => !item.atalho);
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);
  return (
    <div className="lg:hidden print:hidden fixed inset-0 z-50 flex flex-col justify-end">
      <div className="absolute inset-0 bg-slate-900/40" onClick={onFechar} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mais opções"
        className="relative max-h-[85vh] space-y-4 overflow-y-auto rounded-t-2xl bg-white px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <button
          type="button"
          autoFocus
          onClick={onFechar}
          aria-label="Fechar"
          className="absolute top-2 right-2 inline-flex h-11 w-11 items-center justify-center rounded-md text-slate-600"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        {resto.length > 0 && (
          <ItensMenu titulo={MODULOS[modulo].nome} itens={resto} ativo={ativo} onEscolher={onFechar} />
        )}
        <div className={resto.length > 0 ? 'border-t border-slate-200 pt-4' : undefined}>
          <ItensMenu titulo="Consultar" itens={CONSULTAR} ativo={ativo} onEscolher={onFechar} />
        </div>
        <div className="border-t border-slate-200 pt-4">
          <ItensMenu
            titulo="Sobre os dados"
            itens={SOBRE_OS_DADOS}
            ativo={ativo}
            discreto
            onEscolher={onFechar}
          />
        </div>
        <div className="border-t border-slate-200 px-3 pt-3">
          <p className="text-sm text-slate-600">Prefeitura de {cidadeAtiva.nome}</p>
          <SeletorCidade variant="folha" />
          <BotaoApresentacao variant="folha" />
        </div>
      </div>
    </div>
  );
};

/** Atalhos do módulo aberto, no pé da tela do celular. */
export const BarraCelular: React.FC<{ modulo: ModuloId; ativo: string | null }> = ({
  modulo,
  ativo,
}) => {
  const [aberta, setAberta] = useState(false);
  const atalhos = MODULOS[modulo].menu.filter((item) => item.atalho);
  const emMais = ativo !== null && !atalhos.some((a) => a.id === ativo);
  return (
    <>
      <nav
        aria-label="Atalhos"
        className="lg:hidden print:hidden fixed inset-x-0 bottom-0 z-30 flex bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]"
      >
        {atalhos.map(({ id, atalho, icone: Icone, para }) => (
          <LinkInterno
            key={id}
            para={para}
            aria-current={ativo === id ? 'page' : undefined}
            className={estilo(ativo === id)}
          >
            <Icone className="w-5 h-5" />
            {atalho}
          </LinkInterno>
        ))}
        <button
          type="button"
          aria-expanded={aberta}
          aria-haspopup="dialog"
          onClick={() => setAberta(true)}
          className={estilo(emMais)}
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
          Mais
        </button>
      </nav>
      {aberta && <FolhaMais modulo={modulo} ativo={ativo} onFechar={() => setAberta(false)} />}
    </>
  );
};
