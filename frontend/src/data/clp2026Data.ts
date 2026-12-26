export type DimensaoClp2026 = 'Instituições' | 'Sociedade' | 'Economia';

export interface DimensaoClp2026Resumo {
  nome: DimensaoClp2026;
  colocacao: number;
  nota: number;
  delta: number;
}

export interface PilarClp2026 {
  id: string;
  nome: string;
  dimensao: DimensaoClp2026;
  pesoPct: number;
  numIndicadores: number;
  nota: number;
  colocacao: number;
  delta: number;
  pastaPrincipal: string;
  abaixoPosicao100: boolean;
}

export const CLP_2026_JOINVILLE = {
  titulo: 'CLP 2026 (7ª Edição) — Ranking de Competitividade dos Municípios',
  edicao: '7ª Edição (2026)',
  municipio: 'Joinville/SC',
  ibge: '4209102',
  totalMunicipios: 423,
  totalDimensoes: 3,
  totalPilares: 13,
  totalIndicadores: 65,
  geral: {
    colocacao: 19,
    nota: 59.26,
    delta: 25,
  },
  dimensoes: [
    { nome: 'Instituições', colocacao: 14, nota: 70.76, delta: 66 },
    { nome: 'Sociedade', colocacao: 34, nota: 68.72, delta: 41 },
    { nome: 'Economia', colocacao: 52, nota: 42.86, delta: 3 },
  ] as readonly DimensaoClp2026Resumo[],
  pilares: [
    {
      id: 'sustentabilidade-fiscal',
      nome: 'Sustentabilidade fiscal',
      dimensao: 'Instituições',
      pesoPct: 10.17,
      numIndicadores: 4,
      nota: 55.52,
      colocacao: 38,
      delta: 90,
      pastaPrincipal: 'SEFAZ',
      abaixoPosicao100: false,
    },
    {
      id: 'funcionamento-maquina-publica',
      nome: 'Funcionamento da máquina pública',
      dimensao: 'Instituições',
      pesoPct: 9.32,
      numIndicadores: 6,
      nota: 87.38,
      colocacao: 11,
      delta: 78,
      pastaPrincipal: 'SEGOV/SEFAZ/CGM',
      abaixoPosicao100: false,
    },
    {
      id: 'acesso-saude',
      nome: 'Acesso à saúde',
      dimensao: 'Sociedade',
      pesoPct: 5.08,
      numIndicadores: 4,
      nota: 58.18,
      colocacao: 71,
      delta: 127,
      pastaPrincipal: 'SES',
      abaixoPosicao100: false,
    },
    {
      id: 'qualidade-saude',
      nome: 'Qualidade da saúde',
      dimensao: 'Sociedade',
      pesoPct: 6.36,
      numIndicadores: 5,
      nota: 89.87,
      colocacao: 7,
      delta: 8,
      pastaPrincipal: 'SES',
      abaixoPosicao100: false,
    },
    {
      id: 'acesso-educacao',
      nome: 'Acesso à educação',
      dimensao: 'Sociedade',
      pesoPct: 6.36,
      numIndicadores: 6,
      nota: 28.88,
      colocacao: 254,
      delta: -13,
      pastaPrincipal: 'SED',
      abaixoPosicao100: true,
    },
    {
      id: 'qualidade-educacao',
      nome: 'Qualidade da educação',
      dimensao: 'Sociedade',
      pesoPct: 5.08,
      numIndicadores: 4,
      nota: 60.07,
      colocacao: 36,
      delta: 1,
      pastaPrincipal: 'SED',
      abaixoPosicao100: false,
    },
    {
      id: 'seguranca',
      nome: 'Segurança',
      dimensao: 'Sociedade',
      pesoPct: 5.93,
      numIndicadores: 5,
      nota: 87.85,
      colocacao: 55,
      delta: 1,
      pastaPrincipal: 'SEPROT/DETRANS',
      abaixoPosicao100: false,
    },
    {
      id: 'saneamento',
      nome: 'Saneamento',
      dimensao: 'Sociedade',
      pesoPct: 7.63,
      numIndicadores: 7,
      nota: 73.61,
      colocacao: 214,
      delta: 20,
      pastaPrincipal: 'CAJ/SAMA',
      abaixoPosicao100: true,
    },
    {
      id: 'meio-ambiente',
      nome: 'Meio ambiente',
      dimensao: 'Sociedade',
      pesoPct: 5.93,
      numIndicadores: 5,
      nota: 79.8,
      colocacao: 33,
      delta: 12,
      pastaPrincipal: 'SAMA',
      abaixoPosicao100: false,
    },
    {
      id: 'insercao-economica',
      nome: 'Inserção Econômica',
      dimensao: 'Economia',
      pesoPct: 5.93,
      numIndicadores: 3,
      nota: 68.12,
      colocacao: 19,
      delta: 20,
      pastaPrincipal: 'SDE',
      abaixoPosicao100: false,
    },
    {
      id: 'inovacao-dinamismo-economico',
      nome: 'Inovação e dinamismo econômico',
      dimensao: 'Economia',
      pesoPct: 16.1,
      numIndicadores: 8,
      nota: 29.92,
      colocacao: 42,
      delta: 4,
      pastaPrincipal: 'SDE/SITEC',
      abaixoPosicao100: false,
    },
    {
      id: 'capital-humano',
      nome: 'Capital humano',
      dimensao: 'Economia',
      pesoPct: 7.63,
      numIndicadores: 3,
      nota: 33.68,
      colocacao: 197,
      delta: -39,
      pastaPrincipal: 'SED/SDE',
      abaixoPosicao100: true,
    },
    {
      id: 'telecomunicacoes',
      nome: 'Telecomunicações',
      dimensao: 'Economia',
      pesoPct: 8.47,
      numIndicadores: 5,
      nota: 58.05,
      colocacao: 253,
      delta: 24,
      pastaPrincipal: 'SITEC',
      abaixoPosicao100: true,
    },
  ] as readonly PilarClp2026[],
} as const;

export const PILARES_CLP_2026_ABAIXO_100 = CLP_2026_JOINVILLE.pilares
  .filter((p) => p.abaixoPosicao100)
  .sort((a, b) => b.colocacao - a.colocacao);

/** Variação de posições com sinal: subir no ranking é "+". */
export function formatarDeltaClp(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta);
}
