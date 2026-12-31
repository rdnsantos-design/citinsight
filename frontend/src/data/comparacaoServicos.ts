import { ASSUNTOS, type AssuntoDoIndice } from './caminhoDoIndice';
import {
  COMPARATIVO_CLP_2026,
  montarLinhas,
  type IndicadorComparativo,
  type LinhaComparativo,
} from './comparativoIndicadores';
import dados from './comparacaoServicos.json';
import { DADOS_OFICIAIS_RECENTES } from './dadosOficiaisRecentes';

/**
 * O que outras cidades têm sobre o assunto dos serviços do núcleo, além dos índices.
 * Os valores são refeitos por `backend/scripts/gerar_comparacao_servicos.py`; a ligação com o serviço
 * é leitura nossa. Compara o assunto, e não a qualidade do atendimento.
 */
export interface Oferta {
  id: string;
  /** Completa "24 cidades ...". */
  frase: string;
  fonte: string;
  ano: string;
  aviso: string;
  joinville: boolean | null;
  sim: number;
  responderam: number;
}

export interface ComparacaoDoServico {
  linhas: LinhaComparativo[];
  ofertas: Oferta[];
  assuntos: AssuntoDoIndice[];
}

const { cidades } = COMPARATIVO_CLP_2026;
const FOCO = cidades.findIndex((c) => c.ibge === '4209102');

const linhas = new Map(
  montarLinhas({
    ...COMPARATIVO_CLP_2026,
    indicadores: dados.medidas.map(
      (m) =>
        ({
          ...m,
          dimensao: '',
          pilar: '',
          pasta: '',
          correcoes: {},
          anterior: null,
          semEvolucao: null,
        }) as IndicadorComparativo
    ),
  }).map((linha, i) => [dados.medidas[i].id, linha])
);
for (const linha of montarLinhas(DADOS_OFICIAIS_RECENTES)) linhas.set(linha.indicador.nome, linha);

const ofertas = new Map(
  dados.ofertas.map(({ valores, ...oferta }) => {
    const doGrupo = valores.filter((v, i) => cidades[i].mesmoPorte && v !== null);
    return [
      oferta.id,
      {
        ...oferta,
        joinville: valores[FOCO],
        sim: doGrupo.filter(Boolean).length,
        responderam: doGrupo.length,
      } satisfies Oferta,
    ];
  })
);
const assuntos = new Map(ASSUNTOS.map((a) => [a.id, a]));

interface Ligadas {
  medidas?: string[];
  ofertas?: string[];
  assuntos?: string[];
}

const CAPS: Ligadas = { medidas: ['caps'] };
const ASFALTO: Ligadas = { medidas: ['asfalto'] };

const POR_SERVICO: Record<string, Ligadas> = {
  'obter-atendimento-de-emergencia-em-saude': { medidas: ['urgencia'] },
  'obter-atendimento-em-saude-mental-para-criancas-e-adolescentes-com-transtornos-mentais-graves': CAPS,
  'obter-tratamento-especializado-para-usuarios-com-prejuizos-decorrentes-do-uso-abusivo-de-alcool-e-outras-drogas':
    CAPS,
  'obter-tratamento-especializado-para-usuarios-com-sofrimento-psiquico-grave-e-persistente': CAPS,
  'obter-consulta-com-medico-especialista-na-policlinica-boa-vista': { medidas: ['especialista'] },
  'realizar-coleta-de-sangue-urina-ou-fezes-para-exame-laboratorial': { medidas: ['laboratorio'] },
  'realizar-exame-preventivo-de-cancer-de-colo-de-utero': { medidas: ['preventivo'] },
  'realizar-exame-preventivo-de-cancer-de-mamas': { medidas: ['mamografia'] },
  'solicitar-atendimento-apos-ter-sofrido-violencia-sexual-casos-agudos': { ofertas: ['violencia-sexual'] },
  'consultar-itinerarios-de-transporte-escolar': { medidas: ['transporte'] },
  'efetivar-matricula-na-educacao-de-jovens-e-adultos-eja': { medidas: ['eja'] },
  'efetuar-matricula-na-educacao-infantil-de-4-a-5-anos-para-alunos-de-fora-da-rede-municipal': {
    medidas: ['Crianças de 4 e 5 anos na pré-escola'],
    ofertas: ['matricula-internet'],
  },
  'efetuar-matricula-para-ensino-fundamental-de-1o-a-9o-ano-para-alunos-de-fora-da-rede-municipal': {
    ofertas: ['matricula-internet'],
  },
  'denunciar-suspeita-ou-violacao-de-direitos-contra-criancas-e-adolescentes': { medidas: ['violencia'] },
  'ingressar-no-cadastro-habitacional': { ofertas: ['cadastro-habitacional'] },
  'requerer-auxilio-alimentacao': { ofertas: ['beneficio-vulnerabilidade'] },
  'consultar-itinerarios-de-transporte-coletivo': { medidas: ['onibus'] },
  'reclamar-ou-sugerir-manutencao-de-arborizacao-publica': { medidas: ['Moradores em ruas com árvores'] },
  'reclamar-ou-sugerir-manutencao-de-drenagem-urbana': { medidas: ['bueiro'] },
  'reclamar-ou-sugerir-manutencao-de-iluminacao-publica': { medidas: ['luz'] },
  'reclamar-ou-sugerir-manutencao-de-rede-publica-de-esgotamento-sanitario': { assuntos: ['caj-coleta-esgoto'] },
  'reclamar-ou-sugerir-manutencao-de-via-publica-nao-pavimentada': ASFALTO,
  'reclamar-ou-sugerir-manutencao-de-via-publica-pavimentada': ASFALTO,
  'requerer-alvara-de-localizacao-e-funcionamento-para-pessoa-juridica': { ofertas: ['alvara-internet'] },
  'efetuar-pagamento-do-iptu': { ofertas: ['guia-internet'] },
  'obter-certidao-negativa-de-debitos-cnd': { ofertas: ['certidao-internet'] },
  'registrar-danos-e-ou-prejuizos-causados-por-desastres-naturais': {
    assuntos: ['nota-seprot-perdas-historicas-por-desastres-como-do-produto-da-cidade'],
  },
  'denunciar-ambientes-com-possiveis-focos-de-zoonoses': { medidas: ['dengue'] },
  'registrar-manifestacao-a-ouvidoria': { medidas: ['Resposta ao cidadão e transparência, nota da CGU'] },
};

/** Só quando procuramos, achamos e o número não serve para comparar. */
export const POR_QUE_NAO_COMPARA: Record<string, string> = {
  'obter-medicamentos-na-rede-publica-de-saude':
    'As cidades declaram ao Tesouro quanto gastam com remédios, mas cada uma registra de um jeito, e os valores não se comparam.',
};

function achar<T>(mapa: Map<string, T>, id: string): T {
  const item = mapa.get(id);
  if (!item) throw new Error(`Comparação sem par: ${id}`);
  return item;
}

export const COMPARACOES = new Map<string, ComparacaoDoServico>(
  Object.entries(POR_SERVICO).map(([servico, l]) => [
    servico,
    {
      linhas: (l.medidas ?? []).map((id) => achar(linhas, id)),
      ofertas: (l.ofertas ?? []).map((id) => achar(ofertas, id)),
      assuntos: (l.assuntos ?? []).map((id) => achar(assuntos, id)),
    },
  ])
);
