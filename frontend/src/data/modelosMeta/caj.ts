import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-caj-saneamento',
  pastaSigla: 'CAJ',
  pastaNome: 'Companhia Águas de Joinville',
  pastaTipo: 'INDIRETA',
  objetivo:
    'Elevar a cobertura de coleta/tratamento de esgoto e reduzir perdas hídricas com impacto simultâneo nos 5 rankings estratégicos.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Coleta e tratamento de esgoto / Perdas na distribuição de água',
  scoreAlavancagem: 100,
  statusFepese: 'INEXISTENTE',
  indicesImpactados: ['IPS 2026', 'CSC 2026', 'IEGM', 'IDGM 2024', 'CLP 2026'],
  alertaClpPilar: 'Saneamento (214º)',
  krs: [
    {
      id: 'kr-caj-1',
      descricao:
        'Integrar série mensal SNIS/CAJ de perdas hídricas e ligações de esgoto no Joinville 360 com metas por bairro',
      progressoPct: 0,
      metaTexto: 'Painel operacional ativo na CAJ',
    },
    {
      id: 'kr-caj-2',
      descricao:
        'Reduzir perdas de água em 4 p.p. e ampliar cobertura de esgoto em +6 p.p., impulsionando Saneamento (214º no CLP)',
      progressoPct: 0,
      metaTexto: '+6 p.p. esgoto / -4 p.p. perdas',
    },
  ],
  criadoEm: '2026-01-15T10:05:00.000Z',
  atualizadoEm: '2026-01-15T10:05:00.000Z',
};
