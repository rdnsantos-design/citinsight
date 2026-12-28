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
    const buscar = () => {
      // O dado anterior continua na tela, esmaecido, até a resposta chegar.
      setEstado((anterior) => ({ ...anterior, carregando: true }));
      fetchJson<T>(caminho)
        .then((dados) => atual && setEstado({ dados, carregando: false, erro: false }))
        // Sem resposta, some o número antigo: ele não corresponde mais aos filtros.
        .catch(() => atual && setEstado({ dados: null, carregando: false, erro: true }));
    };
    // Espera a digitação da faixa de habitantes terminar antes de consultar.
    const espera = window.setTimeout(buscar, 250);
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, buscar);
    return () => {
      atual = false;
      window.clearTimeout(espera);
      window.removeEventListener(SERVIDOR_CONECTADO_EVENT, buscar);
    };
  }, [caminho]);

  return estado;
}
