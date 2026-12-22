import {
  getIndicadoresDoIndice,
  type IndiceHomeId,
} from './indicesCatalogoHome';
import type {
  ApiVinculoMatrizImpacto,
  NivelImpactoOperacional,
  StatusEsteiraOperacional,
} from '../services/api';

export type IndiceLacunaId = 'ips-2026' | 'csc-2026' | 'iegm-2024' | 'idgm-2024';
export type StatusCoberturaOperacional = 'COBERTO' | 'LACUNA';

export interface VinculoOperacionalRef {
  indicador_operacional: string;
  origem: string;
  pasta_sigla: string;
  status_esteira: StatusEsteiraOperacional;
  indicador_estrategico_codigo: string;
  nivel_impacto: NivelImpactoOperacional;
}

export interface ItemLacunaOperacional {
  id: string;
  indiceId: IndiceLacunaId;
  indiceNome: string;
  codigo: string;
  nome: string;
  grupo: string;
  pastaPrincipal: string;
  pastasCorresponsaveis: string[];
  status: StatusCoberturaOperacional;
  qtdVinculos: number;
  vinculos: VinculoOperacionalRef[];
}

export interface ResumoCoberturaGrupo {
  chave: string;
  rotulo: string;
  total: number;
  cobertos: number;
  cobertosPct: number;
  lacunas: number;
  lacunasPct: number;
  ehSitec?: boolean;
}

export interface ResultadoLacunasOperacionais {
  fonteVinculos: 'API ao vivo' | 'Catálogo estrutural (offline)';
  totais: {
    totalAnalisado: number;
    cobertos: number;
    cobertosPct: number;
    lacunas: number;
    lacunasPct: number;
    totalVinculosBase: number;
  };
  porIndice: ResumoCoberturaGrupo[];
  porPasta: ResumoCoberturaGrupo[];
  sitecResumo: ResumoCoberturaGrupo | null;
  itens: ItemLacunaOperacional[];
  pastasDisponiveis: string[];
}

/**
 * Cópia fiel das 10 linhas estruturais de `vinculo_operacional_estrategico`
 * (backend/services/matriz_impacto.py::CATALOGO_VINCULOS_OPERACIONAIS_SEED).
 * Usada apenas como fallback quando a API FastAPI não está acessível; nenhum painel FEPESE é inventado.
 */
export const VINCULOS_OPERACIONAIS_SNAPSHOT: readonly VinculoOperacionalRef[] = [
  {
    indicador_operacional: 'Expansão e Ligações Ativas de Rede de Esgoto',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'CAJ',
    status_esteira: 'Bloqueado',
    indicador_estrategico_codigo: 'COLETA_ESGOTO_PCT',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Cronograma de Obras de Saneamento e Drenagem Urbana',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SEINFRA',
    status_esteira: 'Backlog',
    indicador_estrategico_codigo: 'COLETA_ESGOTO_PCT',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Cobertura de Equipes ESF e Agendamentos em UBSFs',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SES',
    status_esteira: 'Bloqueado',
    indicador_estrategico_codigo: 'COBERTURA_ATENCAO_BASICA_PCT',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Demanda Reprimida e Absenteísmo na Atenção Primária',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SES',
    status_esteira: 'QA',
    indicador_estrategico_codigo: 'COBERTURA_ATENCAO_BASICA_PCT',
    nivel_impacto: 'MEDIO',
  },
  {
    indicador_operacional: 'Licenciamento Ambiental para Ampliação de Rede Sanitária',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SAMA',
    status_esteira: 'Backlog',
    indicador_estrategico_codigo: 'COLETA_ESGOTO_PCT',
    nivel_impacto: 'MEDIO',
  },
  {
    indicador_operacional: 'Execução da Carteira de TI e Transformação Digital',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SITEC',
    status_esteira: 'Publicado',
    indicador_estrategico_codigo: 'PCT_DESPESA_TI_SUBFUNCAO_126',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'SLA de Viabilidade e Abertura de Empresas (Alvará Fácil)',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SDE',
    status_esteira: 'QA',
    indicador_estrategico_codigo: 'REDESIM_TEMPO_ABERTURA_HORAS',
    nivel_impacto: 'MEDIO',
  },
  {
    indicador_operacional: 'Arrecadação Própria e Eficiência de Cobrança (ISS e IPTU)',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SEFAZ',
    status_esteira: 'Publicado',
    indicador_estrategico_codigo: 'RECEITA_ORCAMENTARIA_PER_CAPITA',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Frequência Escolar e Avaliação Diagnóstica — Anos Finais',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SED',
    status_esteira: 'Backlog',
    indicador_estrategico_codigo: 'IDEB_ANOS_FINAIS',
    nivel_impacto: 'ALTO',
  },
  {
    indicador_operacional: 'Acompanhamento de Alfabetização e Fluxo — Anos Iniciais',
    origem: 'FEPESE / Joinville 360',
    pasta_sigla: 'SED',
    status_esteira: 'Publicado',
    indicador_estrategico_codigo: 'IDEB_ANOS_INICIAIS',
    nivel_impacto: 'BAIXO',
  },
];

const INDICES_ANALISADOS: ReadonlyArray<{ id: IndiceLacunaId; nome: string }> = [
  { id: 'ips-2026', nome: 'IPS 2026' },
  { id: 'csc-2026', nome: 'CSC 2026' },
  { id: 'iegm-2024', nome: 'IEGM' },
  { id: 'idgm-2024', nome: 'IDGM 2024' },
];

/**
 * Equivalência estrita entre IDs dos indicadores/dimensões oficiais carregados
 * e os códigos estratégicos de `vinculo_operacional_estrategico`.
 * Apenas vínculos diretos e auditáveis são relacionados; indicadores fora desta tabela
 * permanecem classificados como Lacuna Operacional (0 vínculos).
 */
const INDICADOR_PARA_CODIGOS_ESTRATEGICOS: Readonly<Record<string, readonly string[]>> = {
  // IPS 2026
  'ips-esgotamento_sanitario_adequado': ['COLETA_ESGOTO_PCT'],
  'ips-hospitalizacoes_csap': ['COBERTURA_ATENCAO_BASICA_PCT'],
  'ips-mortalidade_csap': ['COBERTURA_ATENCAO_BASICA_PCT'],
  'ips-ideb_ensino_fundamental': ['IDEB_ANOS_FINAIS', 'IDEB_ANOS_INICIAIS'],

  // CSC 2026
  'csc-csc_san_coleta_esgoto': ['COLETA_ESGOTO_PCT'],
  'csc-csc_san_tratamento_esgoto': ['COLETA_ESGOTO_PCT'],
  'csc-csc_san_separacao_esgoto_pluvial': ['COLETA_ESGOTO_PCT'],
  'csc-csc_edu_ideb_anos_finais': ['IDEB_ANOS_FINAIS'],
  'csc-csc_ino_tempo_abertura_empresas': ['REDESIM_TEMPO_ABERTURA_HORAS'],
  'csc-csc_eco_capag': ['RECEITA_ORCAMENTARIA_PER_CAPITA'],

  // IEGM TCE-SC
  'iegm-i-Amb': ['COLETA_ESGOTO_PCT'],
  'iegm-i-Saúde': ['COBERTURA_ATENCAO_BASICA_PCT'],
  'iegm-i-Educ': ['IDEB_ANOS_FINAIS', 'IDEB_ANOS_INICIAIS'],
  'iegm-i-Fiscal': ['RECEITA_ORCAMENTARIA_PER_CAPITA'],
  'iegm-i-GovTI': ['PCT_DESPESA_TI_SUBFUNCAO_126'],

  // IDGM 2024 (snapshot oficial)
  'idgm-saude': ['COBERTURA_ATENCAO_BASICA_PCT'],
  'idgm-educacao': ['IDEB_ANOS_FINAIS'],
  'idgm-demais-areas': ['COLETA_ESGOTO_PCT'],
};

function calcularPct(parte: number, total: number): number {
  if (total <= 0) return 0;
  return Number(((parte / total) * 100).toFixed(1));
}

export function calcularLacunasOperacionais(
  vinculosApi: ApiVinculoMatrizImpacto[] | null | undefined
): ResultadoLacunasOperacionais {
  const usaApi = Array.isArray(vinculosApi) && vinculosApi.length > 0;
  const baseVinculos: readonly VinculoOperacionalRef[] = usaApi
    ? vinculosApi.map((v) => ({
        indicador_operacional: v.indicador_operacional,
        origem: v.origem,
        pasta_sigla: v.pasta_sigla,
        status_esteira: v.status_esteira,
        indicador_estrategico_codigo: v.indicador_estrategico_codigo,
        nivel_impacto: v.nivel_impacto,
      }))
    : VINCULOS_OPERACIONAIS_SNAPSHOT;

  const vinculosPorCodigo = new Map<string, VinculoOperacionalRef[]>();
  for (const v of baseVinculos) {
    const cod = v.indicador_estrategico_codigo.trim().toUpperCase();
    const lista = vinculosPorCodigo.get(cod) ?? [];
    lista.push(v);
    vinculosPorCodigo.set(cod, lista);
  }

  const itens: ItemLacunaOperacional[] = [];
  for (const idx of INDICES_ANALISADOS) {
    const listaInd = getIndicadoresDoIndice(idx.id as IndiceHomeId);
    for (const ind of listaInd) {
      const codigosMatch = INDICADOR_PARA_CODIGOS_ESTRATEGICOS[ind.id] ?? [];
      const vinculosEncontrados: VinculoOperacionalRef[] = [];
      const vistos = new Set<string>();
      for (const cod of codigosMatch) {
        for (const v of vinculosPorCodigo.get(cod) ?? []) {
          const chave = `${v.pasta_sigla}|${v.indicador_operacional}`;
          if (!vistos.has(chave)) {
            vistos.add(chave);
            vinculosEncontrados.push(v);
          }
        }
      }

      itens.push({
        id: ind.id,
        indiceId: idx.id,
        indiceNome: idx.nome,
        codigo: ind.codigo,
        nome: ind.nome,
        grupo: ind.grupo,
        pastaPrincipal: ind.pastaPrincipal,
        pastasCorresponsaveis: ind.pastasCorresponsaveis,
        status: vinculosEncontrados.length >= 1 ? 'COBERTO' : 'LACUNA',
        qtdVinculos: vinculosEncontrados.length,
        vinculos: vinculosEncontrados,
      });
    }
  }

  const totalAnalisado = itens.length;
  const cobertos = itens.filter((i) => i.status === 'COBERTO').length;
  const lacunas = totalAnalisado - cobertos;

  const porIndice: ResumoCoberturaGrupo[] = INDICES_ANALISADOS.map((idx) => {
    const sub = itens.filter((i) => i.indiceId === idx.id);
    const cob = sub.filter((i) => i.status === 'COBERTO').length;
    const lac = sub.length - cob;
    return {
      chave: idx.id,
      rotulo: idx.nome,
      total: sub.length,
      cobertos: cob,
      cobertosPct: calcularPct(cob, sub.length),
      lacunas: lac,
      lacunasPct: calcularPct(lac, sub.length),
    };
  });

  const pastaMap = new Map<string, { total: number; cobertos: number }>();
  for (const item of itens) {
    const prev = pastaMap.get(item.pastaPrincipal) ?? { total: 0, cobertos: 0 };
    prev.total += 1;
    if (item.status === 'COBERTO') prev.cobertos += 1;
    pastaMap.set(item.pastaPrincipal, prev);
  }

  const porPasta: ResumoCoberturaGrupo[] = Array.from(pastaMap.entries())
    .map(([pasta, stats]) => {
      const lac = stats.total - stats.cobertos;
      return {
        chave: pasta,
        rotulo: pasta,
        total: stats.total,
        cobertos: stats.cobertos,
        cobertosPct: calcularPct(stats.cobertos, stats.total),
        lacunas: lac,
        lacunasPct: calcularPct(lac, stats.total),
        ehSitec: pasta === 'SITEC',
      };
    })
    .sort((a, b) => {
      if (a.ehSitec && !b.ehSitec) return -1;
      if (!a.ehSitec && b.ehSitec) return 1;
      if (b.lacunas !== a.lacunas) return b.lacunas - a.lacunas;
      return a.rotulo.localeCompare(b.rotulo, 'pt-BR');
    });

  const sitecResumo = porPasta.find((p) => p.ehSitec) ?? null;
  const pastasDisponiveis = Array.from(pastaMap.keys()).sort((a, b) =>
    a.localeCompare(b, 'pt-BR')
  );

  return {
    fonteVinculos: usaApi ? 'API ao vivo' : 'Catálogo estrutural (offline)',
    totais: {
      totalAnalisado,
      cobertos,
      cobertosPct: calcularPct(cobertos, totalAnalisado),
      lacunas,
      lacunasPct: calcularPct(lacunas, totalAnalisado),
      totalVinculosBase: baseVinculos.length,
    },
    porIndice,
    porPasta,
    sitecResumo,
    itens,
    pastasDisponiveis,
  };
}
