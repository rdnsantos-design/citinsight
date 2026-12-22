export interface NormaIsoAbntCsc2026 {
  codigo: 'ISO 37120' | 'ISO 37122' | 'ISO 37123' | 'ISO 37125';
  quantidade: number;
}

export const CSC_2026_JOINVILLE = {
  titulo: 'Ranking Connected Smart Cities (CSC 2026)',
  edicao: '2026',
  municipio: 'Joinville/SC',
  ibge: '4209102',
  posicaoTop100: 28,
  posicao2024: 36,
  deltaPosicao: 8,
  notaOficial: 32.342,
  totalIndicadores: 75,
  totalEixos: 13,
  alinhamentoIsoAbnt: {
    totalAlinhados: 59,
    percentualAlinhados: 78.7,
    normas: [
      { codigo: 'ISO 37120', quantidade: 31 },
      { codigo: 'ISO 37122', quantidade: 13 },
      { codigo: 'ISO 37123', quantidade: 13 },
      { codigo: 'ISO 37125', quantidade: 2 },
    ] as readonly NormaIsoAbntCsc2026[],
  },
  notaMetodologicaTop100:
    'O ranking Connected Smart Cities (CSC 2026) publica oficialmente apenas o Top 100 nacional. Joinville ocupa o 28º lugar geral com nota 32,342 (evolução de +8 posições frente ao 36º lugar no CSC 2024), estruturado em 75 indicadores distribuídos em 13 eixos temáticos mapeados às Pastas municipais.',
} as const;
