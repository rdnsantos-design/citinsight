export type EscopoCompetencia = 'MUNICIPAL' | 'COMPARTILHADA' | 'EXTERNA';

export interface CompetenciaGovernanca {
  escopo: EscopoCompetencia;
  orgaoExterno: string | null;
}

export interface SaneamentoVinculoPasta {
  pastaPrincipal?: string;
  pastasCorresponsaveis?: readonly string[];
}

/**
 * Saneamento cirúrgico de vinculações Pasta Titular / Corresponsáveis auditadas.
 * Mantém preservadas as exceções específicas de Joinville (ex.: agricultura urbana em SDE/SAMA,
 * IFDM em SAP) para deliberação isolada posterior.
 */
const SANEAMENTO_VINCULO_POR_ID: Readonly<Record<string, SaneamentoVinculoPasta>> = {
  // SECULT: remover co-responsabilidade deslocada em Direitos de Minorias
  'ips-acoes_direitos_minorias': {
    pastaPrincipal: 'SAS',
    pastasCorresponsaveis: ['SEGOV'],
  },

  // Segurança & Violência: titularidade SEPROT e remover SES de homicídios/trânsito
  'ips-violencia_mulheres': {
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
  },
  'ips-violencia_indigenas': {
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
  },
  'ips-violencia_negros': {
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
  },
  'ips-assassinatos_jovens': {
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
  },
  'ips-assassinatos_mulheres': {
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
  },
  'ips-homicidios': {
    pastaPrincipal: 'SEPROT',
    pastasCorresponsaveis: ['SAS'],
  },
  'csc-csc_mob_mortes_transito': {
    pastaPrincipal: 'DETRANS',
    pastasCorresponsaveis: ['SEPROT'],
  },

  // HMSJ (hospital de urgência/alta complexidade adulto): remover de vacinação e mortalidade <5 anos
  'csc-csc_sau_mortalidade_menores_5': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['CAJ'],
  },
  'ips-mortalidade_infantil_5_anos': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SAS'],
  },
  'csc-csc_sau_imunizacao_total': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
  },
  'ips-cobertura_vacinal_polio': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: [],
  },

  // SED: remover de Ensino Superior, P&D e indicadores clínicos/epidemiológicos de Saúde
  'ips-empregados_ensino_superior': {
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SITEC'],
  },
  'ips-mulheres_empregadas_ensino_superior': {
    pastaPrincipal: 'SDE',
    pastasCorresponsaveis: ['SAS'],
  },
  'csc-csc_ino_forca_trabalho_edu_pd': {
    pastaPrincipal: 'SITEC',
    pastasCorresponsaveis: ['SDE'],
  },
  'ips-obesidade': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SESPORTE'],
  },
  'ips-consumo_ultraprocessados': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SAS'],
  },
  'ips-gravidez_adolescencia': {
    pastaPrincipal: 'SES',
    pastasCorresponsaveis: ['SAS'],
  },

  // SITEC: remover de proficiência IDEB e de estações de carregamento VE
  'csc-csc_edu_ideb_anos_finais': {
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: [],
  },
  'ips-ideb_ensino_fundamental': {
    pastaPrincipal: 'SED',
    pastasCorresponsaveis: [],
  },
  'csc-csc_ene_estacoes_ve': {
    pastaPrincipal: 'SEINFRA',
    pastasCorresponsaveis: ['DETRANS'],
  },

  // CGM: remover de congestionamento de processos do Poder Judiciário
  'ips-congestionamento_processos': {
    pastaPrincipal: 'PGM',
    pastasCorresponsaveis: [],
  },

  // CAJ vs SAMA/SEINFRA: manter CAJ exclusiva em abastecimento/perdas/consumo de água
  // (preserva SAMA e SEINFRA como corresponsáveis apenas em coleta/tratamento de esgoto e drenagem)
  'csc-csc_san_abastecimento_agua': {
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
  },
  'csc-csc_san_perdas_agua': {
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
  },
  'csc-csc_san_consumo_agua_per_capita': {
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
  },
  'ips-abastecimento_agua_rede': {
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
  },
  'ips-indice_abastecimento_agua': {
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
  },
  'ips-perdas_agua_distribuicao': {
    pastaPrincipal: 'CAJ',
    pastasCorresponsaveis: [],
  },
};

/**
 * Classificação de competência governamental por indicador:
 * - EXTERNA: indicador fora do controle direto do Executivo Municipal (deve ser exibido em bloco separado,
 *   indicando explicitamente o órgão/poder responsável).
 * - COMPARTILHADA: indicador dividido entre a Prefeitura e um órgão externo / concessionária / esfera estadual ou federal.
 * - MUNICIPAL (padrão): competência direta da Administração Municipal.
 */
const COMPETENCIA_POR_ID: Readonly<Record<string, CompetenciaGovernanca>> = {
  // ===== EXTERNA (Fora do controle direto da Prefeitura) =====
  // Poder Judiciário (TJSC / CNJ)
  'ips-atendimento_demanda_justica': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Poder Judiciário (TJSC / CNJ)',
  },
  'ips-resposta_processos_familiares': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Poder Judiciário (TJSC / CNJ)',
  },
  'ips-congestionamento_processos': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Poder Judiciário (TJSC / CNJ)',
  },
  // Justiça Federal / INSS
  'ips-resposta_processos_previdenciarios': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Justiça Federal / INSS (CNJ)',
  },
  // Poder Legislativo / Justiça Eleitoral
  'ips-paridade_genero_camara': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Poder Legislativo (Câmara Municipal) / Justiça Eleitoral (TRE-SC)',
  },
  'ips-paridade_negros_camara': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Poder Legislativo (Câmara Municipal) / Justiça Eleitoral (TRE-SC)',
  },
  'csc-csc_gov_mulheres_eleitas': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Justiça Eleitoral (TRE-SC / TSE)',
  },
  'csc-csc_gov_participacao_eleitores': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Justiça Eleitoral (TRE-SC / TSE)',
  },
  // Rede Estadual de Ensino Médio (SED-SC) e Exame Nacional (INEP/MEC)
  'ips-abandono_ensino_medio': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Governo do Estado de SC (SED-SC — Ensino Médio)',
  },
  'ips-distorcao_idade_serie_em': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Governo do Estado de SC (SED-SC — Ensino Médio)',
  },
  'ips-evasao_ensino_medio': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Governo do Estado de SC (SED-SC — Ensino Médio)',
  },
  'ips-reprovacao_ensino_medio': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Governo do Estado de SC (SED-SC — Ensino Médio)',
  },
  'ips-nota_enem': {
    escopo: 'EXTERNA',
    orgaoExterno: 'Governo Federal (INEP / MEC) e Rede Estadual (SED-SC)',
  },

  // ===== COMPARTILHADA (Prefeitura + Órgão Externo) =====
  // Segurança Pública (Estado: SSP-SC / PMSC / Polícia Civil)
  'ips-homicidios': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / PMSC / Polícia Civil)',
  },
  'idgm-seg-homicidios': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / PMSC / Polícia Civil)',
  },
  'csc-csc_seg_homicidios': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / PMSC / Polícia Civil)',
  },
  'csc-csc_seg_feminicidios': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / PMSC / Polícia Civil)',
  },
  'ips-assassinatos_jovens': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / PMSC / Polícia Civil)',
  },
  'ips-assassinatos_mulheres': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / PMSC / Polícia Civil)',
  },
  'ips-violencia_mulheres': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / Polícia Civil)',
  },
  'ips-violencia_indigenas': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC) / FUNAI',
  },
  'ips-violencia_negros': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo do Estado de SC (SSP-SC / Polícia Civil)',
  },

  // Telecomunicações (Anatel / Operadoras privadas)
  'csc-csc_tel_zona_branca': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'csc-csc_tel_cobertura_5g': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'csc-csc_tel_acessos_internet': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'csc-csc_tel_telefonia_movel': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'ips-cobertura_internet_movel': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'ips-densidade_banda_larga_fixa': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'ips-qualidade_internet_movel': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },
  'ips-densidade_telefonia_movel': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Anatel / Operadoras de Telecomunicações',
  },

  // Energia elétrica / Mobilidade elétrica (Celesc / ANEEL / Setor Privado)
  'csc-csc_ene_consumo_per_capita': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Celesc / ANEEL e Setor Privado',
  },
  'csc-csc_ene_geracao_descentralizada': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Celesc / ANEEL e Setor Privado',
  },
  'csc-csc_ene_estacoes_ve': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Celesc / Iniciativa Privada',
  },
  'ips-iluminacao_eletrica_adequada': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Celesc / ANEEL',
  },

  // Trânsito / Frota (Detran-SC / Senatran)
  'csc-csc_mob_veiculos_baixa_emissao': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Detran-SC / Senatran',
  },
  'csc-csc_mob_automoveis_per_capita': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Detran-SC / Senatran',
  },

  // Saúde: Rede hospitalar / Recursos humanos (SUS Estadual SES-SC + Rede Privada)
  'csc-csc_sau_leitos_hospitalares': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'SUS Estadual (SES-SC) / Rede Privada',
  },
  'csc-csc_sau_medicos_100k': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'SUS Estadual (SES-SC) / Rede Privada',
  },
  'csc-csc_sau_enfermagem_100k': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'SUS Estadual (SES-SC) / Rede Privada',
  },

  // Assistência Social / Cadastro Único (Governo Federal MDS)
  'csc-csc_soc_atualizacao_cadunico': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo Federal (MDS — Cadastro Único)',
  },
  'ips-ivcad': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo Federal (MDS — Cadastro Único)',
  },

  // Meio Ambiente / Clima (IMA-SC / IBAMA / CBMSC)
  'ips-supressao_vegetacao': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'IMA-SC / IBAMA',
  },
  'ips-focos_calor': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Corpo de Bombeiros Militar (CBMSC) / INPE',
  },
  'csc-csc_amb_emissao_gee': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'IMA-SC / Setor Produtivo (SEEG)',
  },
  'ips-emissoes_co2e_hab': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'IMA-SC / Setor Produtivo (SEEG)',
  },

  // Economia / Trabalho / Inovação / Ensino Superior (Setor Privado / Governo Federal / IES)
  'csc-csc_eco_produto_per_capita': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Setor Privado / IBGE',
  },
  'csc-csc_eco_concentracao_empregos': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Setor Privado / Ministério do Trabalho (RAIS/CAGED)',
  },
  'csc-csc_eco_crescimento_empregos': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Setor Privado / Ministério do Trabalho (CAGED)',
  },
  'csc-csc_eco_renda_media_formal': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Setor Privado / Ministério do Trabalho (RAIS)',
  },
  'csc-csc_eco_crescimento_empresas': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Receita Federal / JUCESC / Setor Privado',
  },
  'csc-csc_ino_tempo_abertura_empresas': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'JUCESC / RedeSIM (Receita Federal)',
  },
  'csc-csc_ino_economia_criativa': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Setor Privado / Ecossistema Criativo',
  },
  'csc-csc_ino_startups': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Ecossistema de Inovação / Setor Privado',
  },
  'csc-csc_ino_forca_trabalho_tic': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Setor Privado / Ministério do Trabalho (RAIS)',
  },
  'csc-csc_ino_forca_trabalho_edu_pd': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'MEC / Instituições de Ensino Superior e Setor Privado',
  },
  'ips-empregados_ensino_superior': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'MEC / Instituições de Ensino Superior e Setor Privado',
  },
  'ips-mulheres_empregadas_ensino_superior': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'MEC / Instituições de Ensino Superior e Setor Privado',
  },

  // Obras federais (OGU/FGTS)
  'csc-csc_gov_obras_ogu_fgts': {
    escopo: 'COMPARTILHADA',
    orgaoExterno: 'Governo Federal (Caixa / Ministérios — OGU/FGTS)',
  },
};

export function aplicarSaneamentoVinculoPasta(
  indicadorId: string,
  pastaPrincipal: string,
  pastasCorresponsaveis: readonly string[]
): { pastaPrincipal: string; pastasCorresponsaveis: string[] } {
  const ajuste = SANEAMENTO_VINCULO_POR_ID[indicadorId];
  if (!ajuste) {
    return {
      pastaPrincipal,
      pastasCorresponsaveis: [...pastasCorresponsaveis],
    };
  }
  const titular = ajuste.pastaPrincipal ?? pastaPrincipal;
  const corresp = (ajuste.pastasCorresponsaveis ?? pastasCorresponsaveis).filter(
    (p) => p !== titular
  );
  return {
    pastaPrincipal: titular,
    pastasCorresponsaveis: [...corresp],
  };
}

export function getCompetenciaIndicador(indicadorId: string): CompetenciaGovernanca {
  return (
    COMPETENCIA_POR_ID[indicadorId] ?? {
      escopo: 'MUNICIPAL',
      orgaoExterno: null,
    }
  );
}
