import type { MunicipioBenchmark } from '../data/citinsightData';
import type { ApiMedicao } from '../services/api';
import { classificarConfiancaAmostral, type ConfiancaAmostral } from './benchmarkStats';

/**
 * Fase 2.8 — Eficiência do Gasto (Proxy REM-F).
 *
 * Cálculo próprio do CitInsight, inspirado na lógica do REM-F (entregas ÷ receita).
 * NÃO é a nota da Folha: `nota_oficial_remf` permanece sempre `null` (paywall).
 *
 * 1. Cada entrega vira uma nota de 0 a 1 em escala fixa (não depende das cidades comparadas):
 *    Educação = IDEB anos iniciais ÷ 10; Saúde = cobertura da atenção básica ÷ 100;
 *    Saneamento = esgoto ÷ 100.
 * 2. Entregas = média simples das 3 notas. Se faltar qualquer uma, o resultado é `null`.
 * 3. Eficiência = pontos de entrega (0–100) para cada R$ 1.000 de receita por habitante.
 *
 * Todas as cidades são comparadas no mesmo ano-base, o mais recente da cidade de referência.
 * O IDEB dos anos finais fica fora: tem menos cidades com dado e misturá-lo distorceria a média.
 */

export type EixoEntregaId = 'educacao' | 'saude' | 'saneamento';

interface DefinicaoEixo {
  id: EixoEntregaId;
  label: string;
  pasta: string;
  indicadorCodigo: string;
  indicadorNome: string;
  fonte: string;
  maximoEscala: number;
}

export const EIXOS_ENTREGA: readonly DefinicaoEixo[] = [
  {
    id: 'educacao',
    label: 'Educação',
    pasta: 'SED',
    indicadorCodigo: 'IDEB_ANOS_INICIAIS',
    indicadorNome: 'IDEB anos iniciais (rede municipal)',
    fonte: 'Inep/IDEB',
    maximoEscala: 10,
  },
  {
    id: 'saude',
    label: 'Saúde',
    pasta: 'SES',
    indicadorCodigo: 'COBERTURA_ATENCAO_BASICA_PCT',
    indicadorNome: 'Cobertura da atenção básica',
    fonte: 'DataSUS/e-Gestor AB',
    maximoEscala: 100,
  },
  {
    id: 'saneamento',
    label: 'Saneamento',
    pasta: 'CAJ',
    indicadorCodigo: 'COLETA_ESGOTO_PCT',
    indicadorNome: 'Cobertura de esgoto sanitário',
    fonte: 'SNIS/SINISA',
    maximoEscala: 100,
  },
];

export const CODIGO_RECEITA_PER_CAPITA = 'RECEITA_ORCAMENTARIA_PER_CAPITA';

export interface EficienciaCidade {
  codigo_ibge: string;
  nome: string;
  uf: string;
  ehBase: boolean;
  receitaPerCapita: number | null;
  notas: Record<EixoEntregaId, number | null>;
  /** Média das 3 entregas (0–1); `null` se faltar qualquer uma. */
  entregas: number | null;
  /** Pontos de entrega (0–100) por R$ 1.000 de receita/hab; `null` se faltar qualquer insumo. */
  eficiencia: number | null;
  /** Posição entre as `n` cidades com dado completo; `null` sem eficiência calculada. */
  posicao: number | null;
}

export interface EficienciaProxyResultado {
  nota_oficial_remf: null;
  /** Ano-base usado em cada insumo; `null` se a cidade de referência não tem o dado. */
  safra_referencia: { receita: number | null } & Record<EixoEntregaId, number | null>;
  /** Cidades com os 4 insumos no mesmo ano-base. */
  n: number;
  /** Cidades do grupo comparado. */
  N: number;
  confianca: ConfiancaAmostral;
  medianaEficiencia: number | null;
  medianaEntregas: number | null;
  medianaReceitaPerCapita: number | null;
  /** Medições usadas no cálculo que ainda não foram conferidas na fonte oficial. */
  medicoesAConfirmar: number;
  base: EficienciaCidade | null;
  /** Todas as cidades do grupo: calculadas primeiro (melhor → pior), depois as sem dado. */
  cidades: EficienciaCidade[];
}

function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 === 0
    ? (ordenados[meio - 1] + ordenados[meio]) / 2
    : ordenados[meio];
}

/** Converte para 0–1; ausência ou valor fora da escala oficial vira `null`, nunca 0. */
export function normalizarEntrega(valor: number | null, maximoEscala: number): number | null {
  if (valor === null || !Number.isFinite(valor) || valor < 0 || valor > maximoEscala) return null;
  return valor / maximoEscala;
}

export function calcularEficienciaProxy(
  municipiosGrupo: MunicipioBenchmark[],
  medicoes: ApiMedicao[],
  codigoBase: string
): EficienciaProxyResultado {
  const codigosUsados = [CODIGO_RECEITA_PER_CAPITA, ...EIXOS_ENTREGA.map((e) => e.indicadorCodigo)];

  const porChave = new Map<string, ApiMedicao>();
  const anoBase = new Map<string, number>();
  for (const med of medicoes) {
    if (!codigosUsados.includes(med.indicador_codigo) || !Number.isFinite(med.valor)) continue;
    porChave.set(`${med.codigo_ibge}|${med.indicador_codigo}|${med.ano_referencia}`, med);
    if (med.codigo_ibge === codigoBase) {
      const atual = anoBase.get(med.indicador_codigo);
      if (atual === undefined || med.ano_referencia > atual) {
        anoBase.set(med.indicador_codigo, med.ano_referencia);
      }
    }
  }

  const buscar = (codigoIbge: string, indicador: string): ApiMedicao | null => {
    const ano = anoBase.get(indicador);
    if (ano === undefined) return null;
    return porChave.get(`${codigoIbge}|${indicador}|${ano}`) ?? null;
  };

  const linhas = municipiosGrupo.map((m): EficienciaCidade => {
    const receita = buscar(m.codigo_ibge, CODIGO_RECEITA_PER_CAPITA)?.valor ?? null;
    const receitaPerCapita = receita !== null && receita > 0 ? receita : null;

    const notas: Record<EixoEntregaId, number | null> = {
      educacao: null,
      saude: null,
      saneamento: null,
    };
    for (const eixo of EIXOS_ENTREGA) {
      notas[eixo.id] = normalizarEntrega(
        buscar(m.codigo_ibge, eixo.indicadorCodigo)?.valor ?? null,
        eixo.maximoEscala
      );
    }

    const { educacao, saude, saneamento } = notas;
    const entregas =
      educacao !== null && saude !== null && saneamento !== null
        ? (educacao + saude + saneamento) / 3
        : null;
    const eficiencia =
      entregas !== null && receitaPerCapita !== null
        ? (entregas * 100) / (receitaPerCapita / 1000)
        : null;

    return {
      codigo_ibge: m.codigo_ibge,
      nome: m.nome,
      uf: m.uf,
      ehBase: m.codigo_ibge === codigoBase,
      receitaPerCapita,
      notas,
      entregas,
      eficiencia,
      posicao: null,
    };
  });

  const calculadas = linhas
    .filter((c) => c.eficiencia !== null)
    .sort((a, b) => (b.eficiencia as number) - (a.eficiencia as number));
  calculadas.forEach((c) => {
    // Empate recebe a mesma posição.
    c.posicao = calculadas.findIndex((o) => o.eficiencia === c.eficiencia) + 1;
  });
  const semDado = linhas
    .filter((c) => c.eficiencia === null)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const medicoesAConfirmar = calculadas
    .flatMap((c) => codigosUsados.map((cod) => buscar(c.codigo_ibge, cod)))
    .filter((med) => med !== null && med.status_workflow !== 'validado').length;

  const cidades = [...calculadas, ...semDado];
  const ano = (codigo: string): number | null => anoBase.get(codigo) ?? null;

  return {
    nota_oficial_remf: null,
    safra_referencia: {
      receita: ano(CODIGO_RECEITA_PER_CAPITA),
      educacao: ano('IDEB_ANOS_INICIAIS'),
      saude: ano('COBERTURA_ATENCAO_BASICA_PCT'),
      saneamento: ano('COLETA_ESGOTO_PCT'),
    },
    n: calculadas.length,
    N: municipiosGrupo.length,
    confianca: classificarConfiancaAmostral(calculadas.length, municipiosGrupo.length),
    medianaEficiencia: mediana(calculadas.map((c) => c.eficiencia as number)),
    medianaEntregas: mediana(calculadas.map((c) => c.entregas as number)),
    medianaReceitaPerCapita: mediana(calculadas.map((c) => c.receitaPerCapita as number)),
    medicoesAConfirmar,
    base: cidades.find((c) => c.ehBase) ?? null,
    cidades,
  };
}
