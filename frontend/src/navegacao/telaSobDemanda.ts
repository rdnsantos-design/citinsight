import { lazy, type ComponentType } from 'react';

const CHAVE = 'citinsight-recarga-por-versao';
const INTERVALO_MINIMO_MS = 60_000;

/**
 * Depois de uma publicação, quem estava com o site aberto pede um arquivo que não existe mais, e a
 * tela não abre. Recarregar traz a versão nova. Só uma vez por minuto, para nunca ficar em círculo.
 */
function recarregarPorVersaoNova(): boolean {
  try {
    const ultima = Number(window.sessionStorage.getItem(CHAVE) ?? 0);
    if (Date.now() - ultima < INTERVALO_MINIMO_MS) return false;
    window.sessionStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    return false; // Sem onde anotar a recarga, melhor mostrar o aviso da tela.
  }
  window.location.reload();
  return true;
}

/** Tela que só é baixada quando alguém abre. */
export function telaSobDemanda<P extends object>(
  importar: () => Promise<ComponentType<P>>
) {
  return lazy(async () => {
    try {
      return { default: await importar() };
    } catch (erro) {
      // A página está recarregando: segura a tela de espera até lá.
      if (navigator.onLine && recarregarPorVersaoNova()) return new Promise<never>(() => undefined);
      throw erro;
    }
  });
}
