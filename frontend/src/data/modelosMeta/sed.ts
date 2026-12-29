import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sed-creches',
  pastaSigla: 'SED',
  pastaNome: 'Pasta de Educação',
  pastaTipo: 'DIRETA',
  objetivo:
    'Destravar o acesso à educação infantil (0–3 anos) e consolidar o desempenho do IDEB para recuperar Acesso à Educação (254º no CLP).',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Taxa de matrícula em creche (0–3 anos) e tempo integral',
  scoreAlavancagem: 88,
  statusFepese: 'BACKLOG_FEPESE',
  indicesImpactados: ['IDGM 2024', 'CLP 2026', 'IPS 2026', 'IEGM'],
  alertaClpPilar: 'Acesso à educação (254º)',
  krs: [
    {
      id: 'kr-sed-1',
      descricao:
        'Publicar o painel já mapeado em backlog na FEPESE da fila nominal de creches (0–3 anos) por região',
      progressoPct: 0,
      metaTexto: 'Painel fila 0–3 anos em produção',
    },
    {
      id: 'kr-sed-2',
      descricao:
        'Ampliar em 1.800 vagas a oferta de creche (rede própria + conveniada) reduzindo o déficit de acesso em 25%',
      progressoPct: 0,
      metaTexto: '+1.800 vagas de creche',
    },
  ],
  criadoEm: '2026-01-15T10:10:00.000Z',
  atualizadoEm: '2026-01-15T10:10:00.000Z',
};
