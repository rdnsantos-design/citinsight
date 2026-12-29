import React from 'react';
import { navegar } from './navegador';
import { montarEndereco, type Rota } from './rotas';

interface LinkInternoProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  para: Rota;
}

/** Link entre telas. Ctrl, Cmd e o botão do meio seguem abrindo em outra guia. */
export const LinkInterno: React.FC<LinkInternoProps> = ({ para, onClick, ...resto }) => (
  <a
    {...resto}
    href={montarEndereco(para)}
    onClick={(evento) => {
      onClick?.(evento);
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      navegar(para);
    }}
  />
);
