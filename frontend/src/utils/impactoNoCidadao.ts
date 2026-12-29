import type { NotaPrioridade } from '../services/metasApi';

type Classe = NonNullable<NotaPrioridade['classe']>;

/** Teoria dos três fatores (modelo de Kano). "Interno" é acréscimo do CitInsight. */
export const IMPACTO: Record<Classe, { rotulo: string; fator: string; explicacao: string; nivel: number }> = {
  Básico: { rotulo: 'Alto', fator: 'básico', explicacao: 'a falta revolta', nivel: 3 },
  Desempenho: {
    rotulo: 'Médio',
    fator: 'desempenho',
    explicacao: 'quanto melhor, mais satisfação',
    nivel: 2,
  },
  Encantamento: {
    rotulo: 'Baixo',
    fator: 'encantamento',
    explicacao: 'um extra, que não faz falta',
    nivel: 1,
  },
  Interno: {
    rotulo: 'Indireto',
    fator: 'interno',
    explicacao: 'o cidadão percebe só o resultado',
    nivel: 1,
  },
};
