import medicoesOficiais from '../../../backend/data/medicoes_oficiais.json';
import {
  COMPARATIVO_CLP_2026,
  type ComparativoIndice,
  type IndicadorComparativo,
} from './comparativoIndicadores';
import recentesRaw from './dadosOficiaisRecentes.json';

type IndicadorRecente = IndicadorComparativo & {
  /** Telas de índice em que o indicador ajuda, porque trata do mesmo assunto. */
  indices: string[];
};

/** Dados oficiais mais novos que os dos índices. Método em docs/dados/dados-recentes.md. */
export const DADOS_OFICIAIS_RECENTES = recentesRaw as unknown as Omit<
  ComparativoIndice,
  'indicadores'
> & {
  indicadores: IndicadorRecente[];
};

const { cidades, indicadores: RECENTES } = DADOS_OFICIAIS_RECENTES;

/** Assuntos do IDGM que o CLP 2026 já traz com dado oficial recente. */
const DO_CLP_NO_IDGM = [
  'Cobertura da atenção primária',
  'Atendimento pré-natal',
  'Mortes violentas intencionais',
  'Mortalidade nos transportes',
];

const ANO_IDEB = '2025';

function idebOficial(codigo: string, nome: string): IndicadorComparativo {
  const medicoes = medicoesOficiais.medicoes as Record<
    string,
    Record<string, Record<string, number | null>>
  >;
  return {
    nome,
    descricao: 'Nota do Ideb das escolas da rede municipal, de 0 a 10.',
    dimensao: 'Educação',
    pilar: 'Educação',
    pasta: 'SED',
    polaridade: 'maior_melhor',
    unidade: 'nota de 0 a 10',
    fonte: 'Ideb (Inep)',
    ano: ANO_IDEB,
    aviso: 'Só a rede municipal. O IDGM usa a rede pública, que inclui as escolas estaduais.',
    correcoes: {},
    valores: cidades.map((c) => medicoes[c.ibge]?.[codigo]?.[ANO_IDEB] ?? null),
    anterior: null,
    semEvolucao: null,
  };
}

function doClp(nome: string): IndicadorComparativo[] {
  const indicador = COMPARATIVO_CLP_2026.indicadores.find((i) => i.nome === nome);
  if (!indicador) return [];
  const posicaoNoClp = new Map(COMPARATIVO_CLP_2026.cidades.map((c, i) => [c.ibge, i]));
  return [
    {
      ...indicador,
      fonte: `${indicador.fonte} (CLP 2026)`,
      valores: cidades.map((c) => {
        const i = posicaoNoClp.get(c.ibge);
        return i === undefined ? null : indicador.valores[i];
      }),
      anterior: null,
    },
  ];
}

function doIndice(indiceId: string): IndicadorComparativo[] {
  return RECENTES.filter((i) => i.indices.includes(indiceId));
}

export interface PainelDadosRecentes {
  titulo: string;
  descricao: string;
  dados: ComparativoIndice;
}

export const PAINEIS_DADOS_RECENTES: Record<string, PainelDadosRecentes> = {
  'idgm-2024': {
    titulo: 'Os assuntos do IDGM em dados oficiais mais novos',
    descricao:
      'O relatório aberto do IDGM não traz o valor de cada indicador de Joinville. Aqui estão os mesmos assuntos, com o dado oficial mais recente que achamos. Não são as notas da Macroplan e não mudam a nota do IDGM.',
    dados: {
      ...DADOS_OFICIAIS_RECENTES,
      indicadores: [
        ...doIndice('idgm-2024'),
        idebOficial('IDEB_ANOS_INICIAIS', 'Ideb dos anos iniciais'),
        idebOficial('IDEB_ANOS_FINAIS', 'Ideb dos anos finais'),
        ...DO_CLP_NO_IDGM.flatMap(doClp),
      ],
      omitidos:
        'Dos 15 assuntos do IDGM, falta um: mortes prematuras por doenças crônicas, sem dado aberto que pudemos ler.',
    },
  },
  'csc-2026': {
    titulo: 'Drenagem e reciclagem em dados oficiais mais novos',
    descricao:
      'O CSC publica a despesa com drenagem em uma unidade que não corresponde aos valores, e por isso ela ficou fora da tabela acima. Aqui está o dado direto do SINISA. Não muda a nota do CSC.',
    dados: { ...DADOS_OFICIAIS_RECENTES, indicadores: doIndice('csc-2026') },
  },
  'ips-2026': {
    titulo: 'Abandono no ensino médio: dado oficial mais novo',
    descricao:
      'O Inep só publica a evasão por cidade até 2021/2022. O abandono é uma medida parecida e tem dado de 2025. Não substitui a evasão nem muda a nota do IPS.',
    dados: { ...DADOS_OFICIAIS_RECENTES, indicadores: doIndice('ips-2026') },
  },
  igma: {
    titulo: 'Indicadores do IGMA direto da fonte original',
    descricao:
      'O IGMA não diz o ano dos dados. Aqui estão os indicadores mais importantes que só ele trazia, buscados no órgão que os produz, com o ano e a comparação entre cidades do mesmo porte. As mortes no trânsito entram para comparar o que os acidentes não permitem. Não mudam a nota do IGMA.',
    dados: {
      ...DADOS_OFICIAIS_RECENTES,
      indicadores: [...doIndice('igma'), ...doClp('Mortalidade nos transportes')],
    },
  },
};
