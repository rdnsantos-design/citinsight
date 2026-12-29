import { useSyncExternalStore } from 'react';
import type { ColegiadoResposta } from '../services/api';

export interface TrocaDoColegiado {
  id: number;
  pergunta: string;
  resposta: ColegiadoResposta;
}

// Fora da tela, para a conversa continuar ali depois de abrir uma Pasta e voltar. Some ao recarregar.
let conversa: TrocaDoColegiado[] = [];
const ouvintes = new Set<() => void>();

function definir(nova: TrocaDoColegiado[]): void {
  conversa = nova;
  ouvintes.forEach((avisar) => avisar());
}

export const limparConversa = (): void => definir([]);

export function guardarTroca(pergunta: string, resposta: ColegiadoResposta): number {
  const id = (conversa.at(-1)?.id ?? 0) + 1;
  definir([...conversa, { id, pergunta, resposta }]);
  return id;
}

export function useConversa(): TrocaDoColegiado[] {
  return useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => ouvintes.delete(avisar);
    },
    () => conversa
  );
}

/** O que a IA lê da conversa: a resposta e o que cada Pasta trouxe. */
export function historicoParaIa(trocas: TrocaDoColegiado[]): { pergunta: string; resposta: string }[] {
  return trocas.slice(-4).map(({ pergunta, resposta }) => ({
    pergunta,
    resposta: [resposta.resposta, ...resposta.pastas.map((p) => `${p.sigla}: ${p.texto}`)].join(' '),
  }));
}
