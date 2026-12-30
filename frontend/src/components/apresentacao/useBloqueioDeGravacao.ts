import { useEffect } from 'react';
import { controleQueGrava, listarControlesQueGravam } from './acoesDeGravacao';

const MARCA = 'data-bloqueado';
const DICA = 'Bloqueado no modo apresentação';

function marcar(el: Element): void {
  if (el.hasAttribute(MARCA)) return;
  el.setAttribute(MARCA, '');
  el.setAttribute('aria-disabled', 'true');
  if (!el.hasAttribute('title')) el.setAttribute('title', DICA);
}

function desmarcar(el: Element): void {
  el.removeAttribute(MARCA);
  el.removeAttribute('aria-disabled');
  if (el.getAttribute('title') === DICA) el.removeAttribute('title');
}

/** Enquanto ativo, mostra como bloqueado e impede de usar todo controle que grava, em qualquer tela. */
export function useBloqueioDeGravacao(ativo: boolean): void {
  useEffect(() => {
    if (!ativo) return;
    const conferir = () => {
      const gravam = new Set(listarControlesQueGravam(document));
      document.querySelectorAll(`[${MARCA}]`).forEach((el) => {
        if (!gravam.has(el)) desmarcar(el);
      });
      gravam.forEach(marcar);
    };
    // Antes do React: a página nem fica sabendo do clique.
    const barrar = (evento: Event) => {
      if (evento instanceof KeyboardEvent && evento.key === 'Tab') return;
      if (!controleQueGrava(evento.target)) return;
      evento.preventDefault();
      evento.stopPropagation();
    };
    conferir();
    const observador = new MutationObserver(conferir);
    observador.observe(document.body, { childList: true, characterData: true, subtree: true });
    const eventos = ['click', 'mousedown', 'keydown'] as const;
    eventos.forEach((nome) => document.addEventListener(nome, barrar, true));
    return () => {
      observador.disconnect();
      eventos.forEach((nome) => document.removeEventListener(nome, barrar, true));
      document.querySelectorAll(`[${MARCA}]`).forEach(desmarcar);
    };
  }, [ativo]);
}
