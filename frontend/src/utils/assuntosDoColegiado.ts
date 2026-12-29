import type { Acompanhamento, CandidataPrioridade, Implantacao } from '../services/metasApi';

export interface AssuntoDoColegiado {
  chave: string;
  nome: string;
  pastaSigla: string;
  /** ESCOLHA: separado ao definir as prioridades. COBRANCA: separado ao decidir uma cobrança. */
  origem: 'ESCOLHA' | 'COBRANCA';
  tema?: CandidataPrioridade;
  /** O que estava em cobrança. */
  assunto?: string;
}

/** O que a prefeita mandou para a reunião, na implantação e no acompanhamento das metas. */
export function assuntosDoColegiado(
  implantacao: Implantacao | null,
  acompanhamento: Acompanhamento | null
): AssuntoDoColegiado[] {
  const respostas = implantacao?.respostas ?? {};
  return [
    ...(acompanhamento?.itens ?? [])
      .filter((i) => i.fase === 'COLEGIADO')
      .map((i) => ({
        chave: i.chave,
        nome: i.nome,
        pastaSigla: i.pastaSigla,
        origem: 'COBRANCA' as const,
        assunto: i.assunto,
      })),
    ...(implantacao?.candidatas ?? [])
      .filter((c) => respostas[c.id] === 'COLEGIADO')
      .map((c) => ({
        chave: c.id,
        nome: c.nome,
        pastaSigla: c.pastaSigla,
        origem: 'ESCOLHA' as const,
        tema: c,
      })),
  ];
}
