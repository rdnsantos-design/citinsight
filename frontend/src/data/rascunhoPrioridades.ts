import type { RespostaAssunto, RespostaMetodo } from '../services/metasApi';

/** O que a prefeita já respondeu e ainda não foi gravado no servidor. */
export interface Rascunho {
  respostas: Record<string, 'SIM' | RespostaAssunto>;
  metodo: RespostaMetodo | null;
}

const chave = (ciclo: string) => `citinsight-rascunho-prioridades-${ciclo}`;

/** Só vale para a mesma versão: se alguém gravou depois, o servidor manda. */
export function lerRascunho(ciclo: string, versao: number | null): Rascunho | null {
  try {
    const lido = JSON.parse(localStorage.getItem(chave(ciclo)) ?? 'null');
    return lido?.versao === versao && lido.respostas
      ? { respostas: lido.respostas, metodo: lido.metodo ?? null }
      : null;
  } catch {
    return null;
  }
}

export function guardarRascunho(ciclo: string, versao: number | null, rascunho: Rascunho): void {
  try {
    localStorage.setItem(chave(ciclo), JSON.stringify({ versao, ...rascunho }));
  } catch {
    // Sem espaço ou com o armazenamento bloqueado, as respostas valem só nesta página aberta.
  }
}

export function apagarRascunho(ciclo: string): void {
  try {
    localStorage.removeItem(chave(ciclo));
  } catch {
    // Nada a apagar.
  }
}
