export type IpaQuadrant = 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'CEGUEIRA';

export type FatorTresFatores =
  | 'BASICO' // Falha gera insatisfação alta; presença não encanta
  | 'DESEMPENHO' // Relação linear entre entrega e satisfação
  | 'EXCITACAO'; // Gera diferenciação/salto de percepção

export interface DiagnosticoMetrica {
  label: string;
  valor: string | number | null; // Preserva null explícito
  referencia?: string; // Ex: "CLP 2026", "TCE-SC"
  status: 'critico' | 'atencao' | 'bom' | 'sem_dado';
  nota?: string;
}

export interface IpaItem {
  id: string;
  indicador: string;
  origem: string; // Ex: "CLP 2026", "FEPESE", "CSC 2026"
  quadrante: IpaQuadrant;
  fator: FatorTresFatores;
  importancia: number | null; // 0–100 (null se cegueira/sem dado)
  desempenho: number | null; // 0–100 (null se cegueira/sem dado)
  acaoRecomendada: string;
}

export interface PlaybookEixo {
  eixo: string;
  titulo: string;
  acoes: string[];
  prazoSugerido?: string;
}

export interface BenchmarkCidade {
  cidade: string;
  uf: string;
  destaque: string;
  praticaReferencia: string;
  fonte?: string;
}

export type CongressSyncStatus =
  | 'nao_vinculado'
  | 'pendente_envio'
  | 'vinculado'
  | 'erro';

export interface CongressLink {
  congressProjetoId: string | null;
  congressUrl: string | null;
  statusSincronizacao: CongressSyncStatus;
  ultimoSyncEm: string | null;
  percentualExecucaoCongress: number | null;
}

export interface OkrSugerido {
  id: string;
  quadranteOrigem: Extract<IpaQuadrant, 'Q1' | 'Q2'>;
  objetivo: string;
  keyResults: string[];
  pastaSigla: string; // Garante vínculo direto ao salvar na aba OKRs
  congressLink?: CongressLink;
}

export interface PastaConsultorData {
  /** Posição na lista de Pastas calibradas. Sem ela, a Pasta vai para o fim, por ordem de sigla. */
  ordem?: number;
  pastaSigla: string; // Ex: "SAMA", "SES", "SED"
  pastaNome: string;
  versaoSchema: string; // Ex: "1.0.0"
  atualizadoEm: string; // ISO date
  avisoCalibracao?: {
    titulo: string;
    descricao: string; // Ex: aviso sobre Ouvidoria 156 / TCE-SC
  };
  coberturaFepese: {
    totalIndicadores: number;
    semDado: number; // Ex: 17 para SAMA
    backlog: number;
    prontos: number;
  };
  diagnostico: DiagnosticoMetrica[];
  matrizIpa: IpaItem[];
  playbook: PlaybookEixo[];
  benchmarking: BenchmarkCidade[];
  okrsSugeridos: OkrSugerido[];
  /** Por id da matriz IPA, os termos (sem acento, em minúsculas) que ligam um indicador dos índices a ela. */
  termosIpa?: Record<string, string[]>;
}
