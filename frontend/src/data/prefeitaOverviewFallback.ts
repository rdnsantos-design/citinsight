import type {
  ApiGovernancaPrefeitaOverview,
  ApiIndicadorGovernancaVinculo,
  ApiPrefeitaSemaforoPasta,
  ApiSecretariaDetalhe,
  ApiSecretariaResumo,
} from '../services/api';
import {
  agruparIndicadoresPorPasta,
  calcularLacunasOperacionais,
  getIndicadoresCoberturaPorPasta,
} from './lacunasOperacionaisData';
import {
  PASTAS_JOINVILLE_CATALOGO,
  carregarOkrs,
  type OkrSalvoPasta,
} from './okrsLocalStore';

export function buildPrefeitaOverviewLocalFallback(
  okrsCustom?: OkrSalvoPasta[]
): ApiGovernancaPrefeitaOverview {
  const okrs = okrsCustom ?? carregarOkrs();
  const lacunas = calcularLacunasOperacionais(null);
  const porPasta = agruparIndicadoresPorPasta(lacunas.itens);

  const mapaLacunas = new Map(porPasta.map((grupo) => [grupo.pasta, grupo]));

  const okrsPorPasta = new Map<string, OkrSalvoPasta[]>();
  for (const okr of okrs) {
    const lista = okrsPorPasta.get(okr.pastaSigla) ?? [];
    lista.push(okr);
    okrsPorPasta.set(okr.pastaSigla, lista);
  }

  let totalAlavancasBloqueadasAlto = 0;
  let totalAlavancasCriticasDestravar = 0;

  const semaforoPastas: ApiPrefeitaSemaforoPasta[] = PASTAS_JOINVILLE_CATALOGO.map((pasta) => {
    const grupo = mapaLacunas.get(pasta.sigla);
    const itensPasta = grupo?.itens ?? [];
    const okrsPasta = okrsPorPasta.get(pasta.sigla) ?? [];

    const qtdInexistente = grupo?.inexistentes ?? 0;
    const qtdBacklog = grupo?.backlogFepese ?? 0;
    const qtdPronto = grupo?.prontos ?? 0;
    const totalIndicadores = itensPasta.length;

    const bloqueadasAlto = itensPasta.filter(
      (item) => item.status === 'INEXISTENTE' && item.alavancagem.scoreAlavancagem >= 65
    ).length;
    const backlogAlto = itensPasta.filter(
      (item) => item.status === 'BACKLOG_FEPESE' && item.alavancagem.scoreAlavancagem >= 65
    ).length;

    totalAlavancasBloqueadasAlto += bloqueadasAlto;
    totalAlavancasCriticasDestravar += bloqueadasAlto + backlogAlto;

    const topAlavancas = [...itensPasta]
      .sort((a, b) => b.alavancagem.scoreAlavancagem - a.alavancagem.scoreAlavancagem)
      .slice(0, 6);

    return {
      id: pasta.id,
      sigla: pasta.sigla,
      nome: pasta.nome,
      tipo: pasta.tipo,
      // A cor só vem do servidor: outra conta aqui daria uma segunda leitura da mesma Pasta.
      semaforo_status: 'SEM_DADOS',
      semaforo_motivos: ['Aguardando os dados do servidor'],
      total_indicadores_governanca: totalIndicadores,
      total_indicadores_monitorados: qtdPronto,
      total_indicadores_abaixo_alvo: qtdInexistente + qtdBacklog,
      total_okrs: okrsPasta.length,
      total_metas_vencidas: 0,
      total_alavancas: totalIndicadores,
      alavancas_bloqueadas_alto_impacto: bloqueadasAlto,
      alavancas_backlog_alto_impacto: backlogAlto,
      indicadores: [],
      alavancas: topAlavancas.map((item, idx) => ({
        id: idx + 1,
        indicador_operacional: item.nome,
        origem: item.indiceNome,
        status_esteira:
          item.status === 'PRONTO'
            ? 'Publicado'
            : item.status === 'BACKLOG_FEPESE'
              ? 'Backlog'
              : 'Sem painel',
        nivel_impacto:
          item.alavancagem.scoreAlavancagem >= 75
            ? 'ALTO'
            : item.alavancagem.scoreAlavancagem >= 45
              ? 'MEDIO'
              : 'BAIXO',
        peso_impacto: item.alavancagem.pesoValor,
        score_prioridade: item.alavancagem.scoreAlavancagem,
        indicador_estrategico_codigo: item.id,
        indicador_estrategico_nome: `${item.indiceNome} · ${item.grupo}`,
      })),
      okrs: okrsPasta.map((okr, idx) => ({
        id: idx + 1,
        titulo: okr.objetivo,
        ciclo_referencia: okr.cicloReferencia,
        status: okr.status,
        total_key_results: okr.krs.length,
      })),
    };
  });

  const pastasComDados = semaforoPastas.filter((p) => p.total_indicadores_governanca > 0).length;
  const pastasSemDados = semaforoPastas.length - pastasComDados;
  const pastasComOkr = semaforoPastas.filter((p) => p.total_okrs > 0).length;
  const diretaList = semaforoPastas.filter((p) => p.tipo === 'DIRETA');
  const indiretaList = semaforoPastas.filter((p) => p.tipo === 'INDIRETA');

  return {
    municipio_ibge: '4209102',
    municipio_nome: 'Joinville',
    uf: 'SC',
    unidade_referencia_ti: 'SITEC',
    safra_referencia: '2025/2026',
    totais_secretarias: {
      total_ativas: semaforoPastas.length,
      direta: diretaList.length,
      indireta: indiretaList.length,
      com_indicadores_vinculados: pastasComDados,
      sem_indicadores_vinculados: pastasSemDados,
    },
    totais_indicadores: {
      total_catalogo_publico: lacunas.totais.totalAnalisado,
      total_mapeados_governanca: lacunas.totais.totalAnalisado,
      total_registros_governanca: lacunas.totais.totalAnalisado,
      total_sem_governanca: 0,
    },
    cobertura: {
      secretarias_com_indicadores_pct: Math.round((pastasComDados / semaforoPastas.length) * 100),
      indicadores_publicos_mapeados_pct: 100,
    },
    resumo_por_tipo: {
      DIRETA: {
        total: diretaList.length,
        com_indicadores: diretaList.filter((p) => p.total_indicadores_governanca > 0).length,
        sem_indicadores: diretaList.filter((p) => p.total_indicadores_governanca === 0).length,
      },
      INDIRETA: {
        total: indiretaList.length,
        com_indicadores: indiretaList.filter((p) => p.total_indicadores_governanca > 0).length,
        sem_indicadores: indiretaList.filter((p) => p.total_indicadores_governanca === 0).length,
      },
    },
    secretarias_sem_indicadores: semaforoPastas
      .filter((p) => p.total_indicadores_governanca === 0)
      .map((p) => ({ id: p.id, sigla: p.sigla, nome: p.nome, tipo: p.tipo })),
    indicadores_sem_governanca: [],
    resumo_executivo: {
      total_pastas: semaforoPastas.length,
      pastas_com_dados: pastasComDados,
      pastas_sem_dados: pastasSemDados,
      pastas_com_okr: pastasComOkr,
      total_okrs: okrs.length,
      alavancas_bloqueadas_alto_impacto: totalAlavancasBloqueadasAlto,
      alavancas_criticas_destravar: totalAlavancasCriticasDestravar,
      total_alertas_cobranca: 0,
      metas_vencidas: 0,
      semaforo_contagem: { VERMELHO: 0, AMARELO: 0, VERDE: 0, SEM_DADOS: semaforoPastas.length },
    },
    top_5_cobrancas: [],
    semaforo_pastas: semaforoPastas,
  };
}

export function buildSecretariasResumoLocalFallback(): ApiSecretariaResumo[] {
  const lacunas = calcularLacunasOperacionais(null);
  const porPasta = agruparIndicadoresPorPasta(lacunas.itens);
  const mapa = new Map(porPasta.map((g) => [g.pasta, g]));

  return PASTAS_JOINVILLE_CATALOGO.map((pasta) => {
    const grupo = mapa.get(pasta.sigla);
    const totalResp = grupo?.total ?? 0;
    return {
      id: pasta.id,
      sigla: pasta.sigla,
      nome: pasta.nome,
      tipo: pasta.tipo,
      ativa: true,
      created_at: null,
      total_indicadores_responsavel: totalResp,
      total_indicadores_corresponsavel: 0,
      total_indicadores_vinculados: totalResp,
    };
  });
}

export function buildSecretariaDetalheLocalFallback(
  sigla: string
): ApiSecretariaDetalhe | null {
  const normalizada = sigla.trim().toUpperCase();
  const pasta = PASTAS_JOINVILLE_CATALOGO.find((p) => p.sigla === normalizada);
  if (!pasta) return null;

  const lacunas = calcularLacunasOperacionais(null);
  const cobertura = getIndicadoresCoberturaPorPasta(lacunas, pasta.sigla);
  const indicesSet = new Set<string>();

  const vinculos: ApiIndicadorGovernancaVinculo[] = cobertura.itens.map((item, idx) => {
    for (const nomeIdx of item.alavancagem.indicesImpactados) {
      indicesSet.add(nomeIdx);
    }
    return {
      id: idx + 1,
      indicador_codigo: item.id,
      indicador_nome: item.nome,
      torre: item.grupo,
      fonte_padrao: item.indiceNome,
      municipio_ibge: '4209102',
      safra_referencia: '2025/2026',
      secretaria_responsavel_id: pasta.id,
      secretaria_responsavel_sigla: pasta.sigla,
      secretarias_corresponsaveis: [],
      observacao_metodologica: item.notaCobertura,
      updated_at: null,
      papel: 'responsavel_principal',
      indices_impactados: item.alavancagem.indicesImpactados,
    };
  });

  return {
    secretaria: {
      id: pasta.id,
      sigla: pasta.sigla,
      nome: pasta.nome,
      tipo: pasta.tipo,
      ativa: true,
      created_at: null,
    },
    municipio_ibge: '4209102',
    totais: {
      responsavel_principal: vinculos.length,
      corresponsavel: 0,
      total_vinculados: vinculos.length,
    },
    indices_impactados: Array.from(indicesSet),
    indicadores_responsavel: vinculos,
    indicadores_corresponsavel: [],
    indicadores: vinculos,
  };
}

