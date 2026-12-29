import { useSyncExternalStore } from 'react';

const consulta = () => window.matchMedia?.('(max-width: 639px)');

function acompanhar(avisar: () => void) {
  const tela = consulta();
  tela?.addEventListener('change', avisar);
  return () => tela?.removeEventListener('change', avisar);
}

/** Celular em pé. Só para gráficos: no resto, usar as classes `sm:` e `max-sm:`. */
export const useTelaEstreita = () =>
  useSyncExternalStore(acompanhar, () => consulta()?.matches ?? false);
