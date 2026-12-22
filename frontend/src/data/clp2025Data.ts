export type DimensaoClp2025 = 'Instituições' | 'Sociedade' | 'Economia';

export interface DimensaoClp2025Resumo {
  nome: DimensaoClp2025;
  colocacao: number;
  nota: number;
  delta: number;
}

export interface PilarClp2025 {
  id: string;
  nome: string;
  dimensao: DimensaoClp2025;
  pesoPct: number;
  numIndicadores: number;
  nota: number;
  colocacao: number;
  delta: number;
  pastaPrincipal: string;
  abaixoPosicao100: boolean;
}

export const CLP_2025_JOINVILLE = {
  titulo: 'CLP 2025 (6ª Edição) — Ranking de Competitividade dos Municípios',
  edicao: '6ª Edição (2025)',
  municipio: 'Joinville/SC',
  ibge: '4209102',
  totalMunicipios: 429,
  totalDimensoes: 3,
  totalPilares: 13,
  totalIndicadores: 65,
  geral: {
    colocacao: 44,
    nota: 55.04,
    delta: -13,
  },
  dimensoes: [
    { nome: 'Instituições', colocacao: 80, nota: 59.65, delta: -14 },
    { nome: 'Sociedade', colocacao: 75, nota: 66.24, delta: -12 },
    { nome: 'Economia', colocacao: 55, nota: 40.23, delta: -9 },
  ] as readonly DimensaoClp2025Resumo[],
  pilares: [
    {
      id: 'sustentabilidade-fiscal',
      nome: 'Sustentabilidade fiscal',
      dimensao: 'Instituições',
      pesoPct: 10.17,
      numIndicadores: 4,
      nota: 40.62,
      colocacao: 128,
      delta: 10,
      pastaPrincipal: 'SEFAZ',
      abaixoPosicao100: true,
    },
    {
      id: 'funcionamento-maquina-publica',
      nome: 'Funcionamento da máquina pública',
      dimensao: 'Instituições',
      pesoPct: 9.32,
      numIndicadores: 6,
      nota: 80.4,
      colocacao: 89,
      delta: -40,
      pastaPrincipal: 'SEGOV/SEFAZ/CGM',
      abaixoPosicao100: false,
    },
    {
      id: 'acesso-saude',
      nome: 'Acesso à saúde',
      dimensao: 'Sociedade',
      pesoPct: 5.08,
      numIndicadores: 4,
      nota: 51.86,
      colocacao: 198,
      delta: -178,
      pastaPrincipal: 'SES',
      abaixoPosicao100: true,
    },
    {
      id: 'qualidade-saude',
      nome: 'Qualidade da saúde',
      dimensao: 'Sociedade',
      pesoPct: 6.36,
      numIndicadores: 5,
      nota: 89.25,
      colocacao: 15,
      delta: -9,
      pastaPrincipal: 'SES',
      abaixoPosicao100: false,
    },
    {
      id: 'acesso-educacao',
      nome: 'Acesso à educação',
      dimensao: 'Sociedade',
      pesoPct: 6.36,
      numIndicadores: 6,
      nota: 29.51,
      colocacao: 241,
      delta: -4,
      pastaPrincipal: 'SED',
      abaixoPosicao100: true,
    },
    {
      id: 'qualidade-educacao',
      nome: 'Qualidade da educação',
      dimensao: 'Sociedade',
      pesoPct: 5.08,
      numIndicadores: 4,
      nota: 59.57,
      colocacao: 37,
      delta: 85,
      pastaPrincipal: 'SED',
      abaixoPosicao100: false,
    },
    {
      id: 'seguranca',
      nome: 'Segurança',
      dimensao: 'Sociedade',
      pesoPct: 5.93,
      numIndicadores: 5,
      nota: 88.52,
      colocacao: 56,
      delta: 6,
      pastaPrincipal: 'SEPROT/DETRANS',
      abaixoPosicao100: false,
    },
    {
      id: 'saneamento',
      nome: 'Saneamento',
      dimensao: 'Sociedade',
      pesoPct: 7.63,
      numIndicadores: 7,
      nota: 68.31,
      colocacao: 234,
      delta: 7,
      pastaPrincipal: 'CAJ/SAMA',
      abaixoPosicao100: true,
    },
    {
      id: 'meio-ambiente',
      nome: 'Meio ambiente',
      dimensao: 'Sociedade',
      pesoPct: 5.93,
      numIndicadores: 5,
      nota: 74.01,
      colocacao: 45,
      delta: -6,
      pastaPrincipal: 'SAMA',
      abaixoPosicao100: false,
    },
    {
      id: 'insercao-economica',
      nome: 'Inserção Econômica',
      dimensao: 'Economia',
      pesoPct: 5.93,
      numIndicadores: 3,
      nota: 48.94,
      colocacao: 39,
      delta: 5,
      pastaPrincipal: 'SDE',
      abaixoPosicao100: false,
    },
    {
      id: 'inovacao-dinamismo-economico',
      nome: 'Inovação e dinamismo econômico',
      dimensao: 'Economia',
      pesoPct: 16.1,
      numIndicadores: 8,
      nota: 31.59,
      colocacao: 46,
      delta: -16,
      pastaPrincipal: 'SDE/SITEC',
      abaixoPosicao100: false,
    },
    {
      id: 'capital-humano',
      nome: 'Capital humano',
      dimensao: 'Economia',
      pesoPct: 7.63,
      numIndicadores: 3,
      nota: 28.7,
      colocacao: 158,
      delta: -13,
      pastaPrincipal: 'SED/SDE',
      abaixoPosicao100: true,
    },
    {
      id: 'telecomunicacoes',
      nome: 'Telecomunicações',
      dimensao: 'Economia',
      pesoPct: 8.47,
      numIndicadores: 5,
      nota: 60.95,
      colocacao: 277,
      delta: 36,
      pastaPrincipal: 'SITEC',
      abaixoPosicao100: true,
    },
  ] as readonly PilarClp2025[],
} as const;

export const PILARES_CLP_2025_ABAIXO_100 = CLP_2025_JOINVILLE.pilares
  .filter((p) => p.abaixoPosicao100)
  .sort((a, b) => b.colocacao - a.colocacao);
