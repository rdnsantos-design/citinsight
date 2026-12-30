import apoio from './apoioBase.json';

/**
 * Percepção da população por bairro: três medidas independentes, sem nota única.
 * O apoio base não entra em semáforo, prioridade, meta nem nas perguntas à IA.
 * Para refazer: `backend/scripts/gerar_apoio_base.py`.
 */

export interface ApoioDoBairro {
  bairro: string;
  locais: number;
  votos: number;
  validos: number;
}

/** Totais por bairro. Nunca trazer nome, contato, endereço nem o texto do registro: o repositório é público. */
export interface OuvidoriaDoBairro {
  bairro: string;
  manifestacoes: number;
  /** Assunto com mais registros no bairro. */
  principalAssunto: string | null;
}

export interface PesquisaDoBairro {
  bairro: string;
  respostas: number;
  /** Quantas pessoas se disseram satisfeitas ou muito satisfeitas. */
  satisfeitos: number;
}

interface PorBairro<T> {
  ano: number;
  bairros: T[];
}

export const APOIO_BASE: PorBairro<ApoioDoBairro> = apoio;
/** Os relatórios anuais da Ouvidoria não trazem bairro. */
export const OUVIDORIA_POR_BAIRRO: PorBairro<OuvidoriaDoBairro> | null = null;
/** A pesquisa ainda não começou. */
export const PESQUISA_POR_BAIRRO: PorBairro<PesquisaDoBairro> | null = null;

const parte = (n: number, total: number) => (total > 0 ? (n / total) * 100 : null);
const somar = (lista: ApoioDoBairro[], campo: 'votos' | 'validos' | 'locais') =>
  lista.reduce((soma, b) => soma + b[campo], 0);

export const APOIO_NA_CIDADE = {
  votos: somar(APOIO_BASE.bairros, 'votos'),
  validos: somar(APOIO_BASE.bairros, 'validos'),
  locais: somar(APOIO_BASE.bairros, 'locais'),
  percentual: parte(somar(APOIO_BASE.bairros, 'votos'), somar(APOIO_BASE.bairros, 'validos')),
};

export const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export interface LinhaDoBairro {
  bairro: string;
  apoio: number | null;
  votos: number | null;
  manifestacoes: number | null;
  principalAssunto: string | null;
  satisfacao: number | null;
  respostas: number | null;
}

/** Junta as três medidas pelo nome do bairro. Bairro que falta em uma delas fica com `null` nela. */
export function juntarBairros(
  apoioBase: ApoioDoBairro[],
  ouvidoria: OuvidoriaDoBairro[] = [],
  pesquisa: PesquisaDoBairro[] = []
): LinhaDoBairro[] {
  const linhas = new Map<string, LinhaDoBairro>();
  const linhaDe = (bairro: string): LinhaDoBairro => {
    const chave = semAcento(bairro);
    const linha = linhas.get(chave) ?? {
      bairro,
      apoio: null,
      votos: null,
      manifestacoes: null,
      principalAssunto: null,
      satisfacao: null,
      respostas: null,
    };
    linhas.set(chave, linha);
    return linha;
  };
  for (const b of apoioBase) Object.assign(linhaDe(b.bairro), { apoio: parte(b.votos, b.validos), votos: b.votos });
  for (const { bairro, manifestacoes, principalAssunto } of ouvidoria) {
    Object.assign(linhaDe(bairro), { manifestacoes, principalAssunto });
  }
  for (const b of pesquisa) {
    Object.assign(linhaDe(b.bairro), { satisfacao: parte(b.satisfeitos, b.respostas), respostas: b.respostas });
  }
  return [...linhas.values()];
}
