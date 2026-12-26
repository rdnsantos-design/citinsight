export interface IndiceLabelInfo {
  tituloLeigo: string;
  siglaSubtitulo: string;
  siglaCurta: string;
}

const INDICE_LABELS_MAP: Record<string, IndiceLabelInfo> = {
  ips: {
    tituloLeigo: 'Qualidade de Vida do Cidadão',
    siglaSubtitulo: 'IPS Brasil 2026',
    siglaCurta: 'IPS',
  },
  'ips-2026': {
    tituloLeigo: 'Qualidade de Vida do Cidadão',
    siglaSubtitulo: 'IPS Brasil 2026',
    siglaCurta: 'IPS',
  },
  clp: {
    tituloLeigo: 'Competitividade da Cidade',
    siglaSubtitulo: 'CLP 2026',
    siglaCurta: 'CLP',
  },
  'clp-2026': {
    tituloLeigo: 'Competitividade da Cidade',
    siglaSubtitulo: 'CLP 2026',
    siglaCurta: 'CLP',
  },
  csc: {
    tituloLeigo: 'Cidade Inteligente e Conectada',
    siglaSubtitulo: 'CSC 2026',
    siglaCurta: 'CSC',
  },
  'csc-2026': {
    tituloLeigo: 'Cidade Inteligente e Conectada',
    siglaSubtitulo: 'CSC 2026',
    siglaCurta: 'CSC',
  },
  idgm: {
    tituloLeigo: 'Desempenho em Serviços Básicos',
    siglaSubtitulo: 'IDGM 2024',
    siglaCurta: 'IDGM',
  },
  'idgm-2024': {
    tituloLeigo: 'Desempenho em Serviços Básicos',
    siglaSubtitulo: 'IDGM 2024',
    siglaCurta: 'IDGM',
  },
  iegm: {
    tituloLeigo: 'Efetividade da Gestão (Média SC)',
    siglaSubtitulo: 'IEGM · TCE-SC',
    siglaCurta: 'IEGM',
  },
  'iegm-2024': {
    tituloLeigo: 'Efetividade da Gestão (Média SC)',
    siglaSubtitulo: 'IEGM · TCE-SC',
    siglaCurta: 'IEGM',
  },
  igma: {
    tituloLeigo: 'Excelência em Gestão Pública',
    siglaSubtitulo: 'IGMA · Aquila',
    siglaCurta: 'IGMA',
  },
  remf: {
    tituloLeigo: 'Eficiência dos Gastos Públicos',
    siglaSubtitulo: 'REM-F · Folha',
    siglaCurta: 'REM-F',
  },
  'rem-f': {
    tituloLeigo: 'Eficiência dos Gastos Públicos',
    siglaSubtitulo: 'REM-F · Folha',
    siglaCurta: 'REM-F',
  },
};

export function getIndiceLabel(
  chave: string,
  fallbackNome?: string
): IndiceLabelInfo {
  const norm = chave.trim().toLowerCase();
  const encontrado = INDICE_LABELS_MAP[norm];
  if (encontrado) return encontrado;

  return {
    tituloLeigo: fallbackNome ?? chave,
    siglaSubtitulo: chave.toUpperCase(),
    siglaCurta: chave.toUpperCase(),
  };
}
