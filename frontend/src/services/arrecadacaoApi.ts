import { useEffect, useState } from 'react';
import { SERVIDOR_CONECTADO_EVENT } from '../hooks/useCitinsightData';
import { fetchJson, type ApiConfiancaAmostral } from './api';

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

/** `null` significa sem dado na fonte, e nunca zero. */
interface PosicaoNoGrupo {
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
    const buscar = () => {
      window.clearTimeout(novaTentativa);
      // O dado anterior continua na tela, esmaecido, até a resposta chegar.
      setEstado((anterior) => ({ ...anterior, carregando: true }));
      fetchJson<T>(caminho)
        .then((dados) => atual && setEstado({ dados, carregando: false, erro: false }))
        // Sem resposta, some o número antigo: ele não corresponde mais aos filtros.
        .catch(() => {
          if (!atual) return;
          setEstado({ dados: null, carregando: false, erro: true });
          window.clearTimeout(novaTentativa);
          restantes -= 1;
          if (restantes > 0) novaTentativa = window.setTimeout(buscar, ESPERA_NOVA_TENTATIVA_MS);
        });
    };
    // Espera a digitação da faixa de habitantes terminar antes de consultar.
    const espera = window.setTimeout(buscar, 250);
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, buscar);
    return () => {
      atual = false;
      window.clearTimeout(espera);
      window.clearTimeout(novaTentativa);
      window.removeEventListener(SERVIDOR_CONECTADO_EVENT, buscar);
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
  meta: { objetivo: string; resultados: string[] } | null;
  /** Ausente enquanto o servidor publicado for anterior à cláusula. */
  cp01?: ContratoCp01;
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
  fontes: FonteReceita[];
}
