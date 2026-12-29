import type { OkrSalvoPasta } from './okrsLocalStore';

export interface OuvidoriaResumoOficial {
  anoReferencia: number;
  fonteOficial: string;
  municipio: string;
  codigoIbge: string;
  totalProcessos: number;
  respondidos: number;
  respondidosPct: number;
  emAberto: number;
  emAbertoPct: number;
  dataCorte: string;
  recortePorBairro: null;
  top3PastasConcentracao: {
    pastas: readonly ['SEINFRA', 'SAMA', 'SES'];
    totalProcessos: number;
    percentualTotal: number;
  };
}

export interface OuvidoriaTipoManifestacao {
  id: string;
  tipo: string;
  quantidade: number;
  percentual: number;
  detalhe?: string;
}

export interface OuvidoriaVolumePasta {
  sigla: string;
  rotulo: string;
  quantidade: number;
  percentual: number;
  ehPastaMunicipal: boolean;
  /** Por que a linha não abre uma Pasta. Sem motivo, vale o texto padrão da tela. */
  motivoSemPasta?: string;
}

export interface OuvidoriaItemRanking {
  id: string;
  assunto: string;
  quantidade: number;
  percentual: number;
  pastaSigla: string | null;
}

export interface OuvidoriaElogioPasta {
  pastaSigla: string;
  quantidade: number;
  percentual: number;
}

export interface DemandaParaIndicador {
  id: string;
  tipo: 'Reclamação' | 'Denúncia';
  demanda: string;
  quantidade: number;
  percentualCategoria: number;
  pesoOuvidoria: number; // 0-100 proporcional ao maior volume de reclamação (7.803 = 100)
  indicadorEstrategico: string;
  indicesReferencia: string[];
  pastaSigla: string;
  palavrasChaveOkr: string[];
}

export const OUVIDORIA_2025_RESUMO: OuvidoriaResumoOficial = {
  anoReferencia: 2025,
  fonteOficial: 'Relatório de Manifestações à Ouvidoria 2025 — Prefeitura de Joinville',
  municipio: 'Joinville/SC',
  codigoIbge: '4209102',
  totalProcessos: 75577,
  respondidos: 71958,
  respondidosPct: 95.21,
  emAberto: 3619,
  emAbertoPct: 4.79,
  dataCorte: '20/01',
  recortePorBairro: null,
  top3PastasConcentracao: {
    pastas: ['SEINFRA', 'SAMA', 'SES'],
    totalProcessos: 21871 + 17492 + 10428, // 49.791
    percentualTotal: 65.88, // exibido como 65,9%
  },
};

export const OUVIDORIA_2025_TIPOS: readonly OuvidoriaTipoManifestacao[] = [
  { id: 'reclamacao', tipo: 'Reclamação', quantidade: 31113, percentual: 41.17 },
  { id: 'outros', tipo: 'Outros', quantidade: 17157, percentual: 22.7 },
  { id: 'denuncia', tipo: 'Denúncia', quantidade: 12495, percentual: 16.53 },
  {
    id: 'informacao',
    tipo: 'Informação',
    quantidade: 7439,
    percentual: 9.84,
    detalhe: 'Orientação: 4.664 · LAI: 2.775',
  },
  { id: 'sugestao', tipo: 'Sugestão', quantidade: 5016, percentual: 6.64 },
  { id: 'elogio', tipo: 'Elogio', quantidade: 1332, percentual: 1.76 },
  { id: 'indefinidos', tipo: 'Indefinidos', quantidade: 1025, percentual: 1.36 },
];

export const OUVIDORIA_2025_POR_PASTA: readonly OuvidoriaVolumePasta[] = [
  { sigla: 'SEINFRA', rotulo: 'SEINFRA', quantidade: 21871, percentual: 28.94, ehPastaMunicipal: true },
  { sigla: 'SAMA', rotulo: 'SAMA', quantidade: 17492, percentual: 23.14, ehPastaMunicipal: true },
  {
    sigla: 'NAO_COMPETE',
    rotulo: 'Incompleta / não compete',
    quantidade: 10568,
    percentual: 13.98,
    ehPastaMunicipal: false,
  },
  { sigla: 'SES', rotulo: 'SES', quantidade: 10428, percentual: 13.8, ehPastaMunicipal: true },
  { sigla: 'DETRANS', rotulo: 'DETRANS', quantidade: 4280, percentual: 5.71, ehPastaMunicipal: true },
  { sigla: 'SED', rotulo: 'SED', quantidade: 3050, percentual: 4.04, ehPastaMunicipal: true },
  { sigla: 'SEFAZ', rotulo: 'SEFAZ', quantidade: 1558, percentual: 2.06, ehPastaMunicipal: true },
  {
    sigla: 'HOSPITAL_SAO_JOSE',
    rotulo: 'Hospital São José',
    quantidade: 1450,
    percentual: 1.92,
    ehPastaMunicipal: false,
    motivoSemPasta: 'Deixou de ser Pasta no CitInsight; fica aqui para o total de 2025 fechar',
  },
  { sigla: 'PGM', rotulo: 'PGM', quantidade: 1231, percentual: 1.63, ehPastaMunicipal: true },
  { sigla: 'SEPROT', rotulo: 'SEPROT', quantidade: 771, percentual: 1.02, ehPastaMunicipal: true },
  { sigla: 'CGM', rotulo: 'CGM', quantidade: 552, percentual: 0.73, ehPastaMunicipal: true },
  { sigla: 'SGP', rotulo: 'SGP', quantidade: 543, percentual: 0.72, ehPastaMunicipal: true },
  { sigla: 'SAS', rotulo: 'SAS', quantidade: 519, percentual: 0.69, ehPastaMunicipal: true },
  { sigla: 'SEPUR', rotulo: 'SEPUR', quantidade: 280, percentual: 0.37, ehPastaMunicipal: true },
  { sigla: 'SECULT', rotulo: 'SECULT', quantidade: 262, percentual: 0.35, ehPastaMunicipal: true },
  { sigla: 'SAP', rotulo: 'SAP', quantidade: 242, percentual: 0.32, ehPastaMunicipal: true },
  { sigla: 'SESPORTE', rotulo: 'SESPORTE', quantidade: 180, percentual: 0.24, ehPastaMunicipal: true },
  { sigla: 'SEHAB', rotulo: 'SEHAB', quantidade: 105, percentual: 0.14, ehPastaMunicipal: true },
  { sigla: 'SDE', rotulo: 'SDE', quantidade: 102, percentual: 0.13, ehPastaMunicipal: true },
  { sigla: 'SECOM', rotulo: 'SECOM', quantidade: 33, percentual: 0.04, ehPastaMunicipal: true },
  { sigla: 'SEGOV', rotulo: 'SEGOV', quantidade: 27, percentual: 0.04, ehPastaMunicipal: true },
  { sigla: 'IPREVILLE', rotulo: 'IPREVILLE', quantidade: 17, percentual: 0.02, ehPastaMunicipal: true },
  { sigla: 'GAP', rotulo: 'GAP', quantidade: 16, percentual: 0.02, ehPastaMunicipal: true },
];

export const OUVIDORIA_2025_TOP_RECLAMACOES: readonly OuvidoriaItemRanking[] = [
  { id: 'rec-lampada', assunto: 'Troca de lâmpada', quantidade: 7803, percentual: 25.08, pastaSigla: 'SEINFRA' },
  { id: 'rec-asfalto', assunto: 'Manutenção em asfalto', quantidade: 2991, percentual: 9.61, pastaSigla: 'SEINFRA' },
  { id: 'rec-boca-lobo', assunto: 'Manutenção em boca de lobo', quantidade: 2413, percentual: 7.76, pastaSigla: 'SEINFRA' },
  { id: 'rec-patrolamento', assunto: 'Patrolamento / saibramento', quantidade: 1768, percentual: 5.68, pastaSigla: 'SEINFRA' },
  { id: 'rec-qualidade-ses', assunto: 'Qualidade do serviço SES', quantidade: 1459, percentual: 4.69, pastaSigla: 'SES' },
  { id: 'rec-consulta-esp', assunto: 'Demora em consulta especializada', quantidade: 1269, percentual: 4.08, pastaSigla: 'SES' },
  { id: 'rec-erosao', assunto: 'Manutenção de erosão', quantidade: 902, percentual: 2.9, pastaSigla: 'SEINFRA' },
  { id: 'rec-sinalizacao', assunto: 'Manutenção em sinalização / placas', quantidade: 653, percentual: 2.1, pastaSigla: 'DETRANS' },
  { id: 'rec-qualidade-sed', assunto: 'Qualidade do serviço SED', quantidade: 571, percentual: 1.84, pastaSigla: 'SED' },
  { id: 'rec-coleta-lixo', assunto: 'Falha na coleta de lixo orgânico', quantidade: 519, percentual: 1.67, pastaSigla: 'SAMA' },
];

export const OUVIDORIA_2025_TOP_DENUNCIAS: readonly OuvidoriaItemRanking[] = [
  { id: 'den-maus-tratos', assunto: 'Maus-tratos a animais', quantidade: 1614, percentual: 12.92, pastaSigla: 'SAMA' },
  { id: 'den-asseio-imovel', assunto: 'Falta de asseio em imóvel particular', quantidade: 1478, percentual: 11.83, pastaSigla: 'SAMA' },
  { id: 'den-poluicao-sonora', assunto: 'Poluição sonora', quantidade: 1425, percentual: 11.4, pastaSigla: 'SAMA' },
  { id: 'den-alvara-obra', assunto: 'Falta de alvará em obra', quantidade: 1115, percentual: 8.92, pastaSigla: 'SAMA' },
  { id: 'den-transito', assunto: 'Infração de trânsito', quantidade: 672, percentual: 5.38, pastaSigla: 'DETRANS' },
  { id: 'den-criacao-animais', assunto: 'Criação irregular de animais', quantidade: 510, percentual: 4.08, pastaSigla: 'SAMA' },
  { id: 'den-poluicao-atm', assunto: 'Poluição atmosférica', quantidade: 492, percentual: 3.94, pastaSigla: 'SAMA' },
  { id: 'den-calcada-obstruida', assunto: 'Calçada obstruída', quantidade: 463, percentual: 3.71, pastaSigla: 'SAMA' },
  { id: 'den-alvara-localizacao', assunto: 'Alvará de localização', quantidade: 460, percentual: 3.68, pastaSigla: 'SAMA' },
  { id: 'den-calcada-conservacao', assunto: 'Calçada mal conservada', quantidade: 370, percentual: 2.96, pastaSigla: 'SAMA' },
];

export const OUVIDORIA_2025_TOP_ELOGIOS: readonly OuvidoriaElogioPasta[] = [
  { pastaSigla: 'SES', quantidade: 775, percentual: 58.18 },
  { pastaSigla: 'SED', quantidade: 132, percentual: 9.91 },
  { pastaSigla: 'SEINFRA', quantidade: 93, percentual: 6.98 },
  { pastaSigla: 'SAMA', quantidade: 38, percentual: 2.85 },
  { pastaSigla: 'SEFAZ', quantidade: 31, percentual: 2.33 },
  { pastaSigla: 'SECULT', quantidade: 21, percentual: 1.58 },
  { pastaSigla: 'DETRANS', quantidade: 20, percentual: 1.5 },
  { pastaSigla: 'SEPROT', quantidade: 19, percentual: 1.43 },
];

export interface OuvidoriaEvolucao {
  assunto: string;
  valor2024: number;
  valor2025: number;
  aviso?: string;
}

/** Só assuntos que os relatórios de 2024 e 2025 publicam com a mesma descrição. */
export const OUVIDORIA_EVOLUCAO_2024_2025: readonly OuvidoriaEvolucao[] = [
  { assunto: 'Total de processos', valor2024: 77657, valor2025: 75577 },
  { assunto: 'Reclamações: total', valor2024: 30929, valor2025: 31113 },
  { assunto: 'Reclamações: infraestrutura e zeladoria', valor2024: 20197, valor2025: 19397 },
  { assunto: 'Reclamações: saúde', valor2024: 5883, valor2025: 7255 },
  { assunto: 'Reclamações: educação', valor2024: 2205, valor2025: 2018 },
  { assunto: 'Troca de lâmpada', valor2024: 7707, valor2025: 7803 },
  { assunto: 'Manutenção em asfalto', valor2024: 2806, valor2025: 2991 },
  { assunto: 'Manutenção em boca de lobo', valor2024: 2817, valor2025: 2413 },
  { assunto: 'Manutenção de erosão', valor2024: 1283, valor2025: 902 },
  { assunto: 'Demora em consulta especializada', valor2024: 898, valor2025: 1269 },
  { assunto: 'Maus-tratos a animais', valor2024: 1382, valor2025: 1614 },
  {
    assunto: 'Processos em aberto no corte',
    valor2024: 2680,
    valor2025: 3619,
    aviso: 'O corte de 2024 foi em 31/01 e o de 2025 em 20/01, então parte da diferença vem da data.',
  },
];

export const reclamacoesParaIndicadores: readonly DemandaParaIndicador[] = [
  {
    id: 'map-lampada',
    tipo: 'Reclamação',
    demanda: 'Troca de lâmpada',
    quantidade: 7803,
    percentualCategoria: 25.08,
    pesoOuvidoria: 100,
    indicadorEstrategico: 'Iluminação Pública / Zeladoria',
    indicesReferencia: ['CSC 2026', 'IPS 2026'],
    pastaSigla: 'SEINFRA',
    palavrasChaveOkr: ['ilumina', 'lâmpada', 'lampada', 'zeladoria', 'energia'],
  },
  {
    id: 'map-asfalto',
    tipo: 'Reclamação',
    demanda: 'Manutenção em asfalto',
    quantidade: 2991,
    percentualCategoria: 9.61,
    pesoOuvidoria: 38,
    indicadorEstrategico: 'Qualidade das Vias e Mobilidade Urbana',
    indicesReferencia: ['CSC 2026', 'CLP 2026'],
    pastaSigla: 'SEINFRA',
    palavrasChaveOkr: ['asfalto', 'paviment', 'via', 'mobilidade', 'zeladoria'],
  },
  {
    id: 'map-boca-lobo',
    tipo: 'Reclamação',
    demanda: 'Manutenção em boca de lobo',
    quantidade: 2413,
    percentualCategoria: 7.76,
    pesoOuvidoria: 31,
    indicadorEstrategico: 'Drenagem Urbana e Resiliência a Alagamentos',
    indicesReferencia: ['IPS 2026', 'CSC 2026', 'IEGM'],
    pastaSigla: 'SEINFRA',
    palavrasChaveOkr: ['drenagem', 'boca de lobo', 'alagamento', 'erosão', 'erosao'],
  },
  {
    id: 'map-patrolamento',
    tipo: 'Reclamação',
    demanda: 'Patrolamento / saibramento',
    quantidade: 1768,
    percentualCategoria: 5.68,
    pesoOuvidoria: 23,
    indicadorEstrategico: 'Infraestrutura Viária de Bairros e Vias Não Pavimentadas',
    indicesReferencia: ['CSC 2026', 'IPS 2026'],
    pastaSigla: 'SEINFRA',
    palavrasChaveOkr: ['patrolamento', 'saibramento', 'via', 'paviment'],
  },
  {
    id: 'map-maus-tratos',
    tipo: 'Denúncia',
    demanda: 'Maus-tratos a animais',
    quantidade: 1614,
    percentualCategoria: 12.92,
    pesoOuvidoria: 21,
    indicadorEstrategico: 'CLP 2026: Meio Ambiente (33º) · Proteção e Bem-Estar Animal',
    indicesReferencia: ['CLP 2026', 'IEGM'],
    pastaSigla: 'SAMA',
    palavrasChaveOkr: ['animal', 'animais', 'bem-estar', 'meio ambiente', 'fiscaliza'],
  },
  {
    id: 'map-asseio-imovel',
    tipo: 'Denúncia',
    demanda: 'Falta de asseio em imóvel particular',
    quantidade: 1478,
    percentualCategoria: 11.83,
    pesoOuvidoria: 19,
    indicadorEstrategico: 'Zeladoria Ambiental e Salubridade Urbana (CLP Saneamento 214º)',
    indicesReferencia: ['CLP 2026', 'IPS 2026'],
    pastaSigla: 'SAMA',
    palavrasChaveOkr: ['asseio', 'terreno', 'fiscaliza', 'salubridade', 'resíduo', 'residuo'],
  },
  {
    id: 'map-qualidade-ses',
    tipo: 'Reclamação',
    demanda: 'Qualidade do serviço SES',
    quantidade: 1459,
    percentualCategoria: 4.69,
    pesoOuvidoria: 19,
    indicadorEstrategico: 'CLP 2026: Acesso à saúde (71º) · IDGM Saúde (2º BR)',
    indicesReferencia: ['CLP 2026', 'IDGM 2024', 'IPS 2026'],
    pastaSigla: 'SES',
    palavrasChaveOkr: ['saúde', 'saude', 'atenção básica', 'atenção primária', 'ubsf', 'aps'],
  },
  {
    id: 'map-poluicao-sonora',
    tipo: 'Denúncia',
    demanda: 'Poluição sonora',
    quantidade: 1425,
    percentualCategoria: 11.4,
    pesoOuvidoria: 18,
    indicadorEstrategico: 'Qualidade Ambiental Urbana · CLP Meio Ambiente (33º)',
    indicesReferencia: ['CLP 2026', 'IPS 2026'],
    pastaSigla: 'SAMA',
    palavrasChaveOkr: ['poluição', 'poluicao', 'sonora', 'ruído', 'ruido', 'meio ambiente'],
  },
  {
    id: 'map-consulta-esp',
    tipo: 'Reclamação',
    demanda: 'Demora em consulta especializada',
    quantidade: 1269,
    percentualCategoria: 4.08,
    pesoOuvidoria: 16,
    indicadorEstrategico: 'CLP 2026: Acesso à saúde (71º)',
    indicesReferencia: ['CLP 2026', 'IPS 2026', 'IDGM 2024'],
    pastaSigla: 'SES',
    palavrasChaveOkr: ['consulta', 'fila', 'acesso à saúde', 'acesso a saude', 'atenção primária', 'saúde'],
  },
  {
    id: 'map-alvara-obra',
    tipo: 'Denúncia',
    demanda: 'Falta de alvará em obra',
    quantidade: 1115,
    percentualCategoria: 8.92,
    pesoOuvidoria: 14,
    indicadorEstrategico: 'Ordenamento Urbano e Regularidade Construtiva',
    indicesReferencia: ['CSC 2026', 'CLP 2026'],
    pastaSigla: 'SAMA',
    palavrasChaveOkr: ['alvará', 'alvara', 'obra', 'licenciamento', 'fiscaliza'],
  },
  {
    id: 'map-transito',
    tipo: 'Denúncia',
    demanda: 'Infração de trânsito',
    quantidade: 672,
    percentualCategoria: 5.38,
    pesoOuvidoria: 9,
    indicadorEstrategico: 'Mortalidade no trânsito e Segurança Viária',
    indicesReferencia: ['IPS 2026', 'CSC 2026'],
    pastaSigla: 'DETRANS',
    palavrasChaveOkr: ['trânsito', 'transito', 'segurança viária', 'mortalidade', 'fiscaliza'],
  },
  {
    id: 'map-sinalizacao',
    tipo: 'Reclamação',
    demanda: 'Manutenção em sinalização / placas',
    quantidade: 653,
    percentualCategoria: 2.1,
    pesoOuvidoria: 8,
    indicadorEstrategico: 'Mortalidade no trânsito',
    indicesReferencia: ['IPS 2026', 'CSC 2026'],
    pastaSigla: 'DETRANS',
    palavrasChaveOkr: ['sinalização', 'sinalizacao', 'placa', 'trânsito', 'transito', 'mortalidade'],
  },
  {
    id: 'map-qualidade-sed',
    tipo: 'Reclamação',
    demanda: 'Qualidade do serviço SED',
    quantidade: 571,
    percentualCategoria: 1.84,
    pesoOuvidoria: 7,
    indicadorEstrategico: 'CLP 2026: Qualidade / Acesso à educação (254º)',
    indicesReferencia: ['CLP 2026', 'IDGM 2024', 'IPS 2026'],
    pastaSigla: 'SED',
    palavrasChaveOkr: ['educação', 'educacao', 'creche', 'ideb', 'escola', 'matrícula'],
  },
  {
    id: 'map-coleta-lixo',
    tipo: 'Reclamação',
    demanda: 'Falha na coleta de lixo orgânico',
    quantidade: 519,
    percentualCategoria: 1.67,
    pesoOuvidoria: 7,
    indicadorEstrategico: 'Coleta de resíduos sólidos (Ouro · 5 índices)',
    indicesReferencia: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2026'],
    pastaSigla: 'SAMA',
    palavrasChaveOkr: ['resíduo', 'residuo', 'lixo', 'coleta', 'saneamento'],
  },
];

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Cruza uma demanda da Ouvidoria 2025 com os OKRs salvos localmente (okrsLocalStore),
 * verificando correspondência na mesma Pasta + tema/indicador estratégico.
 */
export function encontrarOkrsAtacandoDemanda(
  demanda: DemandaParaIndicador,
  okrs: OkrSalvoPasta[]
): OkrSalvoPasta[] {
  const okrsPasta = okrs.filter(
    (okr) => okr.pastaSigla.toUpperCase() === demanda.pastaSigla.toUpperCase()
  );
  if (okrsPasta.length === 0) return [];

  const termos = demanda.palavrasChaveOkr.map(normalizarTexto);
  return okrsPasta.filter((okr) => {
    const corpus = normalizarTexto(
      [
        okr.objetivo,
        okr.indicadorOrigem ?? '',
        okr.indicadorOperacionalNome ?? '',
        okr.alertaClpPilar ?? '',
        ...okr.krs.map((kr) => kr.descricao),
      ].join(' ')
    );
    return termos.some((termo) => corpus.includes(termo));
  });
}

export interface ResumoOuvidoriaPasta {
  pastaSigla: string;
  volumePrimeiroDespacho: number | null;
  percentualTotal: number | null;
  posicaoRankingPastas: number | null;
  elogios: number | null;
  elogiosPct: number | null;
  demandasVinculadas: DemandaParaIndicador[];
}

export function getResumoOuvidoriaPorPasta(pastaSigla: string): ResumoOuvidoriaPasta {
  const siglaNorm = pastaSigla.trim().toUpperCase();
  const apenasPastas = OUVIDORIA_2025_POR_PASTA.filter((item) => item.ehPastaMunicipal);
  const idx = apenasPastas.findIndex((item) => item.sigla === siglaNorm);
  const registroPasta = idx >= 0 ? apenasPastas[idx] : null;
  const registroElogio = OUVIDORIA_2025_TOP_ELOGIOS.find((e) => e.pastaSigla === siglaNorm) ?? null;
  const demandasVinculadas = reclamacoesParaIndicadores.filter(
    (d) => d.pastaSigla.toUpperCase() === siglaNorm
  );

  return {
    pastaSigla: siglaNorm,
    volumePrimeiroDespacho: registroPasta ? registroPasta.quantidade : null,
    percentualTotal: registroPasta ? registroPasta.percentual : null,
    posicaoRankingPastas: idx >= 0 ? idx + 1 : null,
    elogios: registroElogio ? registroElogio.quantidade : null,
    elogiosPct: registroElogio ? registroElogio.percentual : null,
    demandasVinculadas,
  };
}
