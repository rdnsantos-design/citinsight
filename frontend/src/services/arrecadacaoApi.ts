import { useEffect, useState } from 'react';
import { SERVIDOR_CONECTADO_EVENT } from '../hooks/useCitinsightData';
import { cabecalhoCodigoAcesso, fetchJson, type ApiConfiancaAmostral } from './api';

export type Tributo =
  | 'TOTAL_IMPOSTOS_TAXAS'
  | 'ISS'
  | 'IPTU'
  | 'ITBI'
  | 'IRRF'
  | 'TAXAS'
  | 'COSIP';
export type BaseValor = 'liquida' | 'bruta';
export type Precos = 'nominal' | 'real';

export interface CidadeArrecadacao {
  codigo_ibge: string;
  nome: string;
  uf: string;
  is_principal: boolean;
  populacao: number;
  ano_populacao: number;
}

export interface GrupoComparacao {
  descricao: string;
  total: number;
  inclui_cidade_base: boolean;
  ano_populacao: number;
  minimo_para_posicao: number;
}

export interface AlertaReceita {
  codigo_ibge: string;
  cidade: string;
  ano: number;
  tributo: Tributo;
  tipo: 'variacao_atipica' | 'deducao_alta' | 'soma_nao_fecha';
  texto: string;
}

export interface FonteReceita {
  conjunto?: string;
  fonte: string;
  url: string;
  coletado_em: string;
}

/** `null` significa sem dado na fonte, e nunca zero. A mediana não conta a cidade avaliada. */
interface PosicaoNoGrupo {
  /** `menor`: a posição 1 é o menor valor. Ausente: a posição 1 é o maior. */
  ordem?: 'maior' | 'menor';
  mediana: number | null;
  posicao: number | null;
  n: number;
  N: number;
  confianca: ApiConfiancaAmostral;
}

type CidadeResumida = Pick<CidadeArrecadacao, 'codigo_ibge' | 'nome' | 'uf' | 'populacao'>;

export interface QuadroTributo extends PosicaoNoGrupo {
  tributo: Tributo;
  nome: string;
  valor: number | null;
  valor_bruto: number | null;
  valor_liquido: number | null;
  por_habitante: number | null;
  motivo_ausencia: string | null;
  participacao_pct: number | null;
  participacao_mediana_pct: number | null;
  alertas: AlertaReceita[];
}

export interface ResumoReceita {
  ano: number;
  anos_disponiveis: number[];
  base: BaseValor;
  cidade: CidadeResumida;
  ano_populacao: number;
  grupo: GrupoComparacao;
  total: QuadroTributo;
  tributos: QuadroTributo[];
  cosip: QuadroTributo;
  fonte: FonteReceita;
}

export interface PontoSerie extends PosicaoNoGrupo {
  ano: number;
  valor: number | null;
  por_habitante: number | null;
  motivo_ausencia: string | null;
  populacao: number;
  ano_populacao: number;
}

export interface SerieReceita {
  tributo: Tributo;
  nome: string;
  precos: Precos;
  ano_precos: number | null;
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  pontos: PontoSerie[];
  ano_censo: number;
  alertas: AlertaReceita[];
  fonte: FonteReceita;
}

export interface ComparacaoReceita extends PosicaoNoGrupo {
  ano: number;
  tributo: Tributo;
  nome: string;
  cidade: CidadeResumida;
  ano_populacao: number;
  grupo: GrupoComparacao;
  linhas: (CidadeResumida & {
    no_grupo: boolean;
    valor: number;
    por_habitante: number;
    posicao: number | null;
    alertas: AlertaReceita[];
  })[];
  ausentes: (CidadeResumida & { no_grupo: boolean; motivo: string })[];
  fonte: FonteReceita;
}

export interface QualidadeReceita {
  anos_disponiveis: number[];
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  fontes: FonteReceita[];
  cobertura: {
    tributo: Tributo;
    nome: string;
    anos: { ano: number; n: number; N: number; ausentes: string[] }[];
  }[];
  criterios_alerta: {
    variacao_alta_pct: number;
    variacao_queda_pct: number;
    deducao_pct: number;
    diferenca_soma_pct: number;
  };
  alertas: AlertaReceita[];
}

/** Avisa as telas abertas que o caso mudou. */
export const ACHADO_REGISTRADO_EVENT = 'citinsight-achado-registrado';

export type FiltrosArrecadacao = Record<string, string | number | null | undefined>;

interface Consulta<T> {
  dados: T | null;
  carregando: boolean;
  erro: boolean;
}

// Uma consulta perdida, como na troca de versão do servidor, não pode prender a pessoa no erro.
const ESPERA_NOVA_TENTATIVA_MS = 8_000;
const TENTATIVAS = 12;

/** Busca uma consulta do módulo e repete quando os filtros mudam ou o servidor volta. */
export function useArrecadacao<T>(rota: string, filtros: FiltrosArrecadacao = {}): Consulta<T> {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== null && valor !== undefined) parametros.set(chave, String(valor));
  }
  const caminho = `/api/v1/arrecadacao/${rota}?${parametros}`;
  const [estado, setEstado] = useState<Consulta<T>>({
    dados: null,
    carregando: true,
    erro: false,
  });

  useEffect(() => {
    let atual = true;
    let restantes = TENTATIVAS;
    let novaTentativa: number | undefined;
    let espera: number | undefined;
    let emCurso = false;
    let chegou = false;
    const buscar = () => {
      window.clearTimeout(espera);
      window.clearTimeout(novaTentativa);
      emCurso = true;
      // O dado anterior continua na tela, esmaecido, até a resposta chegar.
      setEstado((anterior) => ({ ...anterior, carregando: true }));
      fetchJson<T>(caminho, { headers: cabecalhoCodigoAcesso() })
        .then((dados) => {
          emCurso = false;
          chegou = true;
          if (atual) setEstado({ dados, carregando: false, erro: false });
        })
        // Sem resposta, some o número antigo: ele não corresponde mais aos filtros.
        .catch(() => {
          emCurso = false;
          chegou = false;
          if (!atual) return;
          setEstado({ dados: null, carregando: false, erro: true });
          window.clearTimeout(novaTentativa);
          restantes -= 1;
          if (restantes > 0) novaTentativa = window.setTimeout(buscar, ESPERA_NOVA_TENTATIVA_MS);
        });
    };
    // A busca em curso já serve; se ela falhar, a nova tentativa cuida do resto.
    const aoConectar = () => {
      if (!emCurso && !chegou) buscar();
    };
    // Espera a digitação da faixa de habitantes terminar antes de consultar.
    espera = window.setTimeout(buscar, 250);
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, aoConectar);
    window.addEventListener(ACHADO_REGISTRADO_EVENT, buscar);
    return () => {
      atual = false;
      window.clearTimeout(espera);
      window.clearTimeout(novaTentativa);
      window.removeEventListener(SERVIDOR_CONECTADO_EVENT, aoConectar);
      window.removeEventListener(ACHADO_REGISTRADO_EVENT, buscar);
    };
  }, [caminho]);

  return estado;
}

/** Medida da cidade ao lado do grupo. */
export interface MedidaComparada extends PosicaoNoGrupo {
  valor: number | null;
}

export interface QuadroAcumulado {
  tributo: Tributo;
  nome: string;
  acumulado: number | null;
  acumulado_anterior: number | null;
  divida_ativa: number | null;
  variacao_nominal_pct: number | null;
  variacao_real: MedidaComparada;
}

export interface ReceitaMensal {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  tributo: Tributo;
  nome: string;
  /** Nulo quando a cidade não enviou nenhum mês ao Tesouro. */
  ultimo_mes: { ano: number; mes: number } | null;
  confere_com_anual?: boolean;
  /** Fatos de 2026 que mudam a leitura do mês. Vazio nas cidades sem levantamento. */
  eventos?: { inicio: string; fim: string | null; texto: string; fonte: string; url: string }[];
  ano_conferido?: number;
  meses?: { mes: number; atual: number | null; anterior: number | null }[];
  /** Até o último mês enviado pela cidade. */
  acumulado?: QuadroAcumulado;
  /** Até o último mês que quase todo o grupo já enviou. */
  comparacao?: {
    ate: number;
    tributos: QuadroAcumulado[];
    ausentes: { cidade: string; motivo: string }[];
  };
  divida: {
    anos: {
      ano: number;
      saldo: number | null;
      variacao_atipica: boolean;
      recebido: number | null;
      recebido_sobre_saldo_inicial_pct: number | null;
    }[];
    parte_da_receita: {
      ano: number;
      tributos: (MedidaComparada & { tributo: Tributo; nome: string })[];
    };
    cidades_com_saldo: number;
    N: number;
    fontes: FonteReceita[];
  };
  fontes: FonteReceita[];
}

export interface MedidaEconomica extends MedidaComparada {
  id: string;
  nome: string;
  unidade: 'pct' | 'numero' | 'reais';
  ano: number;
  natureza: 'oficial' | 'aproximacao';
}

export interface EconomiaCidade {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  medidas: MedidaEconomica[];
  historico: { ano: number; estabelecimentos: number; pessoas_ocupadas: number | null }[];
  fontes: FonteReceita[];
}

export interface ArrecadacaoPrefeita {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  ultimo_mes: { ano: number; mes: number } | null;
  acumulado: QuadroAcumulado | null;
  /** O mesmo acumulado até o último mês que quase todo o grupo já enviou. */
  comparacao: (QuadroAcumulado & { ate: number }) | null;
  ano: number;
  por_habitante: MedidaComparada;
  divida: MedidaComparada & { ano: number };
  diferencas: {
    tributo: Tributo;
    nome: string;
    por_habitante: number;
    mediana: number;
    posicao: number | null;
    n: number;
    N: number;
    diferenca_por_habitante: number;
    diferenca_total: number;
  }[];
  fontes: FonteReceita[];
}

export type SituacaoAliquota = 'abaixo' | 'igual' | 'acima' | 'sem_comparacao';

export interface ServicoIss {
  codigo: string;
  nome: string;
  aliquota: number | null;
  mediana: number | null;
  n: number;
  situacao: SituacaoAliquota;
}

type ResumoAliquotas = { cidades: number } & Record<SituacaoAliquota, number>;

export interface AliquotasIss {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  data_do_cadastro: string;
  N: number;
  /** Cidades com a mesma alíquota em quase todos os serviços: pode ser preenchimento padrão. */
  cidades_repetidas: string[];
  resumo: { todas: ResumoAliquotas; sem_repetidas: ResumoAliquotas };
  servicos: ServicoIss[];
  escolhido: {
    codigo: string;
    por_aliquota: { aliquota: number; cidades: string[] }[];
    ausentes: { cidade: string; motivo: string }[];
  };
  /** Estado da cidade, quando há contagem dele, e Brasil. */
  regioes: {
    sigla: string;
    nome: string;
    cidades: number;
    repetidas: number;
    resumo: Record<SituacaoAliquota, number>;
    mediana: number | null;
    n: number;
    por_aliquota: { aliquota: number; cidades: number }[];
  }[];
  /** Só existe para as cidades com as leis conferidas. */
  historico: {
    base: { ato: string; url: string; aumentos: number };
    mudancas: {
      desde: string;
      titulo: string;
      servicos: { codigo: string; nome: string; antes: number; depois: number | null }[];
      ato: string | null;
      url: string;
      observacao: string | null;
      observacao_url: string | null;
    }[];
  } | null;
  fontes: FonteReceita[];
}

export type SituacaoDaOutra = 'menor' | 'igual' | 'maior';

/** A alíquota da cidade ao lado da de uma cidade escolhida. Só serviços com alíquota única nas duas. */
export interface AliquotasDuasCidades {
  cidade: CidadeResumida;
  data_do_cadastro: string;
  opcoes: { codigo: string; nome: string }[];
  comparacao: {
    codigo: string;
    nome: string;
    n: number;
    N: number;
    resumo: Record<SituacaoDaOutra, number>;
    /** A cidade escolhida informou a mesma alíquota em quase todos os serviços. */
    repete: boolean;
    servicos: {
      codigo: string;
      nome: string;
      aliquota: number;
      outra: number;
      situacao: SituacaoDaOutra;
    }[];
    iss_por_habitante: { ano: number; cidade: number | null; outra: number | null };
  } | null;
  fontes?: FonteReceita[];
}

export type TipoTaxa =
  | 'fiscalizacao'
  | 'inspecao'
  | 'sanitaria'
  | 'ambiental'
  | 'servicos'
  | 'residuos';

export interface TaxasPorTipo {
  ano: number;
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  tipos: (MedidaComparada & {
    tipo: TipoTaxa;
    nome: string;
    /** Conta que já contém esta: as duas não se somam. */
    dentro_de: TipoTaxa | null;
    total: number | null;
  })[];
  lixo: { cidades: number; N: number; cidade_informa: boolean };
  historico: { ano: number; fiscalizacao: number | null; servicos: number | null }[];
  /** Vazio nas cidades sem a matriz mensal coletada. */
  semestres: {
    ano: number;
    semestre: 1 | 2;
    ate: number;
    inspecao: number;
    fiscalizacao: number;
    servicos: number;
  }[];
  fontes: FonteReceita[];
}

/** Valor no começo e no fim, sem inflação. `valor`, `mediana` e `posicao` são da variação em %. */
export interface VariacaoComparada extends MedidaComparada {
  inicio: number | null;
  fim: number | null;
}

export interface BaseArrecadacao {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  ano_inicio: number;
  ano_fim: number;
  ano_precos: number;
  linhas: (VariacaoComparada & {
    tipo: string;
    nome: string;
    /** 0: tributo; 1: tipo de taxa; 2: conta dentro do tipo de taxa. */
    nivel: 0 | 1 | 2;
    base: string;
  })[];
  iss: {
    ano_fim: number;
    receita: VariacaoComparada;
    empresas: VariacaoComparada;
    por_empresa: VariacaoComparada;
  };
  fontes: FonteReceita[];
}

/** Um tributo pelos quatro ângulos. Variações em %, sem inflação, de `ano_inicio` a `ano_fim`. */
export interface AngulosDoTributo {
  tipo: string;
  nome: string;
  ano_inicio: number;
  ano_fim: number;
  regra: string | null;
  mudanca: string | null;
  ato: string | null;
  url: string | null;
  pagadores: {
    nome: string;
    nota: string;
    fontes: { ano: number; fonte: string; url: string }[];
    inicio: number;
    fim: number;
    variacao: number | null;
  } | null;
  por_pagador: { inicio: number; fim: number; variacao: number | null } | null;
  por_habitante: VariacaoComparada;
  leitura: string;
  falta: string;
}

export interface AngulosArrecadacao {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  ano_precos: number;
  linhas: AngulosDoTributo[];
  fontes: FonteReceita[];
}

/** Empresas da cidade em dois anos e a variação ao lado das cidades que não reduziram. */
export interface EmpresasComparadas {
  de: number;
  ate: number;
  inicio: number;
  fim: number;
  valor: number | null;
  mediana: number | null;
  /** Limites da metade central das outras cidades. */
  baixo: number | null;
  alto: number | null;
  posicao: number | null;
  /** Cidades comparadas, sem a avaliada. */
  n: number;
  lugar: 'acima' | 'no_meio' | 'abaixo' | null;
}

export interface ReducaoIss {
  id: string;
  titulo: string;
  desde: string;
  ato: string;
  url: string;
  aliquota_antes: number;
  aliquota_depois: number;
  equilibrio_pct: number;
  fora_da_conta: string;
  limite: string;
  depois: EmpresasComparadas;
  antes: EmpresasComparadas;
  outras_leituras: (EmpresasComparadas & { nome: string })[];
  firme: boolean;
  serie: { ano: number; fora: number; todas: number }[];
  poucas: boolean;
  conclusao: { id: string; texto: string };
  receita: {
    ano_antes: number;
    ano_depois: number;
    ano_precos: number;
    antes: number;
    depois: number;
    variacao: number;
    servicos_antes: number;
    servicos_depois: number;
    servicos_variacao: number;
    fonte: string;
    url: string;
    limite: string;
  } | null;
  estimativa_de_queda: { valor: number; texto: string; fonte: string; url: string } | null;
}

export interface ReducoesIss {
  cidade: CidadeResumida;
  minimo_de_empresas: number;
  reducoes: ReducaoIss[];
  fontes: FonteReceita[];
}

export type SituacaoCaso = 'em_investigacao' | 'falta_dado' | 'causa_confirmada' | 'descartado';

/** O que a Cláusula Pétrea CP-01 exige de cada caso. O servidor confere antes de enviar. */
export interface ContratoCp01 {
  finalidade: 'P0' | 'P1' | 'P2' | 'HABILITADORA';
  justificativa?: string;
  evidencia: 'E0' | 'E1' | 'E2' | 'E3' | 'E4';
  normalizacao: { estado: string; motivo?: string | null };
  busca: {
    fonte: string;
    responsavel_proposto: string;
    escopo: string;
    criterio: string;
  } | null;
  limites: string;
  gatilho: string;
}

export type ConclusaoAchado = 'continua' | 'causa_confirmada' | 'descartado';

/** O que a equipe registrou sobre o caso. Não se altera: quem mudou de ideia registra de novo. */
export interface AchadoCaso {
  id: string;
  conclusao: ConclusaoAchado;
  texto: string;
  fonte: string;
  conferido_por: string | null;
  mecanismo: string | null;
  registrado_em: string;
}

export interface CasoArrecadacao {
  id: string;
  titulo: string;
  situacao: SituacaoCaso;
  pergunta: string;
  numeros: (MedidaComparada & {
    nome: string;
    unidade: 'reais' | 'pct' | 'numero';
    ano: number;
  })[];
  explicacoes: {
    texto: string;
    apoio: 'tem_indicio' | 'sem_dado';
    fonte?: string;
    url?: string;
    /** Só quando a explicação trata da regra do imposto, e não do trabalho da Prefeitura. */
    finalidade?: 'P2';
  }[];
  falta: string[];
  proximo_passo: string;
  caminhos: {
    tipo: 'processo' | 'gestao' | 'treinamento' | 'ferramenta';
    texto: string;
    fonte?: string;
    url?: string;
  }[];
  cuidado?: string;
  /** Campos da rodada ISS05E. Ausentes enquanto o servidor publicado for anterior. */
  codigo?: string;
  /** Caso de que este é uma linha de investigação: os dois nunca se somam. */
  parte_de?: string;
  sinal?: string | null;
  /** O que faria descartar o caso. */
  refuta?: string;
  /** Como acompanhar. */
  medida?: string;
  cidades_estudo?: string[];
  praticas_declaradas?: PerguntaDeclarada[];
  praticas_documentadas?: PraticaDocumentada[];
  meta: { objetivo: string; resultados: string[] } | null;
  /** Do mais novo ao mais antigo. Ausente enquanto o servidor publicado for anterior. */
  achados?: AchadoCaso[];
  /** Ausente enquanto o servidor publicado for anterior à cláusula. */
  cp01?: ContratoCp01;
  /** Quantos imóveis cada fonte conta. As definições mudam: nunca se subtraem. */
  contagens?: {
    nome: string;
    valor: number;
    data: string;
    fonte: string;
    url: string;
    nota: string;
  }[];
}

/** Decisão que pode atingir uma regra da cidade, até a conferência jurídica. */
export interface AlertaJuridico {
  id: string;
  tributo: string;
  titulo: string;
  situacao: string;
  decisao: string;
  alcance: string;
  nao_conclui: string[];
  fonte: string;
  url: string;
  na_cidade: { texto: string; limite: string; proximo_passo: string };
}

export interface ImovelDeExemplo {
  id: string;
  nome: string;
  uso: 'residencial' | 'servico' | 'comercio' | 'industria';
  valor_cadastro: number;
  area_construida_m2: number;
  area_terreno_m2: number;
  imposto: number | null;
  mediana: number | null;
  n: number;
  N: number;
}

/** Simulação da regra de cada cidade no mesmo valor de cadastro. Sem posição entre cidades. */
export interface IptuMesmoImovel {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  ano: number;
  avisos: string[];
  perfis: ImovelDeExemplo[];
  escolhido: {
    id: string;
    linhas: (CidadeResumida & {
      imposto: number;
      aliquota_media: number;
      iptu_por_habitante: number | null;
      url: string | null;
    })[];
    ausentes: { cidade: string; motivo: string }[];
  };
  para_estudar: string[];
  alertas: AlertaJuridico[];
  formas: { id: string; nome: string; pergunta: string; falta: string[] }[];
  fontes: FonteReceita[];
}

export interface LegislacaoTributaria {
  cidade: CidadeResumida;
  escolhida: CidadeResumida;
  cidades: CidadeResumida[];
  resumo: { tributo: string; com_texto: number; conferidas: number; n: number; N: number }[];
  /** Vazio quando a cidade está fora da pesquisa. */
  tributos: {
    id: string;
    nome: string;
    estado: string;
    datas_em_parte: boolean;
    documentos: {
      id: string;
      nome: string;
      url: string;
      espelho: boolean;
      consulta: string;
      sha256: string | null;
      estado: string;
    }[];
  }[];
  eventos: {
    tributo: string;
    ato: string;
    data: string;
    desde: string | null;
    titulo: string;
    texto: string;
    limite: string;
    url: string;
  }[];
  alertas: AlertaJuridico[];
  fontes: FonteReceita[];
}

/** Resposta da cidade a um Tribunal de Contas, ao lado das outras do grupo. Não é auditoria. */
export interface PerguntaDeclarada {
  codigo: string;
  dimensao: 'fiscal' | 'ti';
  nome: string;
  pergunta: string;
  /** Nula quando a cidade não respondeu: nunca vira "Não". */
  resposta: string | null;
  outras: { resposta: string; cidades: string[] }[];
  n: number;
  N: number;
  diferente: boolean | null;
  /** Cidades paulistas que responderam a outro texto ou a outras opções: nunca somadas. */
  parecida: {
    pergunta: string;
    outras: { resposta: string; cidades: string[] }[];
  } | null;
  estado: { uf: string; n: number; N: number; contagem: Record<string, number> } | null;
}

export interface PraticaDocumentada {
  id: string;
  data: string | null;
  tipo: string;
  texto: string;
  limite: string;
  url: string;
  conferido_na_fonte: boolean;
  cidade: CidadeResumida;
  /** Tarefas do ISS que o documento mostra. No caso do ISS, ele aparece em "Como as cidades fazem". */
  funcoes?: string[];
}

/** Uma tarefa do trabalho com o ISS e o que há publicado em cada cidade estudada. */
export interface FuncaoDoIss {
  id: string;
  nome: string;
  caso: string;
  registros: (Omit<PraticaDocumentada, 'cidade' | 'url' | 'funcoes'> & {
    cidade: string;
    url: string | null;
  })[];
  /** Não sabemos. Não quer dizer que a cidade não faz. */
  sem_documento: string[];
}

export interface ComoFazem {
  aviso: string;
  consultado_em: string;
  cidades: CidadeResumida[];
  funcoes: FuncaoDoIss[];
  sistemas: {
    cidade: CidadeResumida;
    fornecedor: string;
    objeto: string;
    inicio: string;
    fim: string | null;
    valor: number;
    cobre: string;
    url: string;
    conferido_na_fonte: boolean;
  }[];
  cidade_em_detalhe: {
    cidade: CidadeResumida;
    ano: number;
    fonte: string;
    url: string;
    universo: { nome: string; valor: number }[];
    series: { nome: string; valores: Record<string, number> }[];
    receita_declarada: number;
    limites: string[];
    depois: string[];
  };
}

export interface FichaTecnologia {
  id: string;
  titulo: string;
  perguntas: string[];
  pasta_sugerida: string;
  situacao: 'A_CONFIRMAR' | 'CONFERIR_HOJE' | 'FALTA_DADO';
  depois_de_2024: string | null;
  limite: string;
  fontes: { fonte: string; url: string }[];
  proximo_passo: string;
  medida: string;
  refuta: string;
  meta: { objetivo: string; resultados: string[] };
}

export interface PraticasDeclaradas {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  ano: number;
  aviso: string;
  cidades_com_resposta: number;
  N: number;
  sem_resposta: string[];
  /** Código IBGE e nome das cidades do grupo. */
  nomes: Record<string, string>;
  perguntas: PerguntaDeclarada[];
  fichas: FichaTecnologia[];
  fontes: FonteReceita[];
}

export interface AliquotasARever {
  data_do_cadastro: string;
  distancia_minima: number;
  cidades_grupo: number;
  cidades_estado: number;
  cidades_pais: number;
  servicos: {
    codigo: string;
    nome: string;
    aliquota: number;
    mediana_grupo: number;
    mediana_estado: number;
    mediana_pais: number;
    /** O ISS é pago onde a obra acontece, e não na sede da empresa. */
    pago_no_local: boolean;
  }[];
}

/** Repasse do Simples ao lado do ISS total, nas cidades do grupo com o dado. */
export interface SimplesNacional {
  ano: number;
  /** Total de cidades do grupo. Ausente enquanto o servidor publicado for anterior. */
  N?: number;
  cidades: (CidadeResumida & {
    repasse_por_habitante: number;
    iss_por_habitante: number | null;
  })[];
  limites: string[];
}

export interface Investigacoes {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  escrito_em: string;
  /** Vazio nas cidades sem casos escritos. */
  /** Versão da diretriz permanente do módulo, como "CP-01 v1.0". */
  diretriz?: string;
  casos: CasoArrecadacao[];
  aliquotas_a_rever: AliquotasARever | null;
  /** Ausente enquanto o servidor publicado for anterior. */
  simples_nacional?: SimplesNacional | null;
  cidades_em_estudo?: {
    ano: number;
    aviso: string;
    cidades: (CidadeResumida & {
      iss_por_habitante: number | null;
      principal_por_habitante: number | null;
      rotina_de_queda: string | null;
    })[];
  } | null;
  /** Ano do questionário e nome das cidades do grupo, para ler as respostas declaradas. */
  ano_das_respostas?: number;
  nomes?: Record<string, string>;
  /** Ausente enquanto o servidor publicado for anterior. */
  alertas?: AlertaJuridico[];
  /** Há registro da equipe, e falta o código para ler. */
  achados_ocultos?: boolean;
  fontes: FonteReceita[];
}

export type UnidadeMatriz = 'estabelecimento' | 'empresa_servicos' | 'ocupado';
export type TributoMatriz = 'ISS' | 'IPTU' | 'ITBI' | 'TAXAS';
export type Quadrante =
  | 'MAIS_HABITANTE_MENOS_UNIDADE'
  | 'MAIS_HABITANTE_MAIS_UNIDADE'
  | 'MENOS_HABITANTE_MENOS_UNIDADE'
  | 'MENOS_HABITANTE_MAIS_UNIDADE'
  | 'LIMIAR';

export interface PontoMatriz extends CidadeResumida {
  por_habitante: number;
  por_unidade: number;
  unidades_por_mil_habitantes: number;
  diferenca_habitante_pct: number | null;
  diferenca_unidade_pct: number | null;
  posicao_habitante: number | null;
  posicao_unidade: number | null;
  quadrante: Quadrante | null;
}

export interface Posicionamento {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  tributo: TributoMatriz;
  nome: string;
  unidade: { id: UnidadeMatriz; nome: string; rotulo: string; por: string; explica: string };
  unidades: { id: UnidadeMatriz; nome: string }[];
  quadrantes: Record<Quadrante, { titulo: string; leitura: string }>;
  aviso: string;
  /** Nulo quando falta a contagem de quem paga o tributo. */
  matriz: {
    ano: number;
    n: number;
    N: number;
    mediana_habitante: number | null;
    mediana_unidade: number | null;
    pontos: PontoMatriz[];
    sem_dado: string[];
  } | null;
  motivo_sem_matriz: string | null;
  fontes: FonteReceita[];
}

type ParteDoImposto = 'total' | 'principal' | 'multas_e_juros' | 'divida_ativa';

export interface PrincipalETotal {
  cidade: CidadeResumida;
  grupo: GrupoComparacao;
  tributo: Tributo;
  nome: string;
  ano: number;
  medidas: Record<ParteDoImposto, MedidaComparada>;
  linhas: (CidadeResumida &
    Record<ParteDoImposto, number> & { parte_principal_pct: number | null })[];
  sem_dado: { cidade: string; motivo: string }[];
  fontes: FonteReceita[];
}

export interface CondicoesIguais {
  cidade: CidadeResumida;
  ano: number;
  cidades_prontas: number;
  N: number;
  requisitos: {
    id: 'regra' | 'total' | 'base' | 'devido' | 'pago' | 'pagadores';
    nome: string;
    estado: 'pronto' | 'parcial' | 'falta';
    n: number;
    nota: string;
  }[];
  /** Leituras do ISS lado a lado. Ausente enquanto o servidor publicado for anterior. */
  leituras?: {
    id: string;
    nome: string;
    situacao: 'pronto' | 'aproximado' | 'falta';
    nota: string;
    ano: number | null;
    valor: number | null;
    mediana: number | null;
    posicao: number | null;
    ordem: 'maior' | 'menor' | null;
    n: number;
    N: number;
  }[];
  piloto?: { servicos: number; cidades: number; combinacoes: number; prontas: number };
  regras_que_mudaram_depois: {
    desde: string;
    ato: string | null;
    url: string;
    servicos: { codigo: string; nome: string }[];
  }[];
  fontes: FonteReceita[];
}
