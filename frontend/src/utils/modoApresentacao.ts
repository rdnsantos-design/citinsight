import { useSyncExternalStore } from 'react';

const CHAVE = 'citinsight-modo-apresentacao';
export const AVISO_APRESENTACAO =
  'Bloqueado: o modo apresentação está ligado. Nada foi gravado nem enviado.';

const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((ouvinte) => ouvinte());

function lerGuardado(): boolean {
  try {
    return window.localStorage.getItem(CHAVE) === 'sim';
  } catch {
    return false;
  }
}

let ativo = lerGuardado();

/** Vale para todas as abas deste navegador: um link aberto em outra aba continua protegido. */
window.addEventListener('storage', (evento) => {
  if (evento.key !== CHAVE && evento.key !== null) return;
  ativo = lerGuardado();
  avisar();
});

export const modoApresentacaoAtivo = (): boolean => ativo;

export function mudarModoApresentacao(ligar: boolean): void {
  ativo = ligar;
  try {
    if (ligar) window.localStorage.setItem(CHAVE, 'sim');
    else window.localStorage.removeItem(CHAVE);
  } catch {
    // Sem armazenamento, o modo vale só enquanto a página estiver aberta.
  }
  avisar();
}

export function useModoApresentacao(): boolean {
  return useSyncExternalStore((ouvinte) => {
    ouvintes.add(ouvinte);
    return () => ouvintes.delete(ouvinte);
  }, modoApresentacaoAtivo);
}
