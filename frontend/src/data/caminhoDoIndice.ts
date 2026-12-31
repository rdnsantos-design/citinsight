import dados from './caminhoDoIndice.json';

/**
 * Cada assunto medido pelos índices, com as perguntas da FEPESE ligadas a ele.
 * Refeito por `backend/scripts/gerar_caminho_indice.py`. Arquivo grande: só as telas que o usam importam.
 */
export type SituacaoOperacional = 'PRONTO' | 'DEFINIDO' | 'MAPEADO';
export type SituacaoAssunto = SituacaoOperacional | 'SEM_OPERACIONAL';
/** Automática só entra quando a FEPESE confirmar uma. */
export type Coleta = 'AUTOMATICA' | 'A_CONFIRMAR' | 'PLANILHA' | 'SEM_ACESSO' | 'ORIGEM_A_DEFINIR';

export interface PerguntaFepese {
  texto: string;
  situacao: SituacaoOperacional;
  /** null: ainda não se sabe de onde o dado sai. */
  origem: string | null;
  coleta: Coleta;
}

export interface AssuntoDoIndice {
  id: string;
  assunto: string;
  pasta: string;
  indices: string[];
  /** A Prefeitura controla o resultado, sozinha ou com outros. */
  municipal: boolean;
  congelado: boolean;
  medida: {
    nome: string | null;
    valor: number | null;
    unidade: string | null;
    ano: string | null;
    posicao: number | null;
    total: number | null;
    /** Com quem se compara, quando não são as cidades do mesmo porte. */
    grupo?: string;
  };
  situacao: SituacaoAssunto;
  /** Perguntas que medem o próprio assunto; as outras só ajudam a mover o resultado. */
  mede: string[];
  /** Códigos das perguntas, da situação melhor para a pior. */
  perguntas: string[];
  medicao: string | null;
  /** Indicador que propomos, quando nenhuma pergunta da FEPESE trata do assunto. */
  sugestao: string | null;
  /** Por que só acompanhar o índice, sem propor indicador. */
  motivo: string | null;
  indicadorId: string | null;
}

export const ASSUNTOS = dados.assuntos as AssuntoDoIndice[];
export const PERGUNTAS = dados.perguntas as Record<string, PerguntaFepese>;
export const LIDO_EM = dados.lidoEm;

export const INDICES_DO_CAMINHO = ['CLP', 'IPS', 'CSC', 'IDGM', 'IEGM'] as const;
export const PASTAS_DO_CAMINHO = [...new Set(ASSUNTOS.map((a) => a.pasta))].sort();

export const ORDEM_SITUACAO: readonly SituacaoAssunto[] = ['PRONTO', 'DEFINIDO', 'MAPEADO', 'SEM_OPERACIONAL'];

export const NOME_SITUACAO: Record<SituacaoAssunto, string> = {
  PRONTO: 'Pronto na FEPESE',
  DEFINIDO: 'Definido, falta construir',
  MAPEADO: 'Só mapeado',
  SEM_OPERACIONAL: 'Sem indicador operacional',
};

export const NOME_COLETA: Record<Coleta, string> = {
  AUTOMATICA: 'Sim',
  A_CONFIRMAR: 'A confirmar com a FEPESE',
  PLANILHA: 'Não, depende de planilha',
  SEM_ACESSO: 'Não, ainda sem acesso ao dado',
  ORIGEM_A_DEFINIR: 'A definir com a Pasta',
};

export const contarAssuntos = (situacao: SituacaoAssunto, lista: AssuntoDoIndice[] = ASSUNTOS) =>
  lista.filter((a) => a.situacao === situacao).length;

export const COM_OPERACIONAL = ASSUNTOS.filter((a) => a.perguntas.length > 0).length;

/** "CLP, IPS e CSC" */
export const listar = (itens: string[]) => itens.join(', ').replace(/, ([^,]*)$/, ' e $1');
