import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sefaz-fiscal',
  pastaSigla: 'SEFAZ',
  pastaNome: 'Pasta da Fazenda',
  pastaTipo: 'DIRETA',
  objetivo:
    'Fortalecer a sustentabilidade fiscal e a autonomia de receita própria para manter a posição conquistada no CLP 2026 (38º).',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Sustentabilidade fiscal, autonomia de receita própria e i-Fiscal',
  scoreAlavancagem: 84,
  statusFepese: 'BACKLOG_FEPESE',
  indicesImpactados: ['CLP 2026', 'IEGM', 'CSC 2026'],
  krs: [
    {
      id: 'kr-sefaz-1',
      descricao:
        'Entregar os 5 indicadores fiscais já disponíveis no banco da FEPESE em painel executivo de execução orçamentária e LRF',
      progressoPct: 0,
      metaTexto: '5 painéis fiscais entregues',
    },
    {
      id: 'kr-sefaz-2',
      descricao:
        'Aumentar a dívida ativa recebida por habitante, com alvo definido pela Pasta depois de explicar a alta do saldo em 2025',
      progressoPct: 0,
      metaTexto: 'Alvo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-01-15T10:20:00.000Z',
  atualizadoEm: '2026-01-15T10:20:00.000Z',
};
