import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-ses-atencao-basica',
  pastaSigla: 'SES',
  pastaNome: 'Pasta da Saúde',
  pastaTipo: 'DIRETA',
  objetivo:
    'Consolidar a recuperação em Acesso à Saúde (71º no CLP 2026, +127 posições) fortalecendo Atenção Primária, pré-natal e cobertura vacinal.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Cobertura de Atenção Básica, pré-natal (7+ consultas) e mortalidade infantil',
  scoreAlavancagem: 96,
  statusFepese: 'BACKLOG_FEPESE',
  indicesImpactados: ['IPS 2026', 'IDGM 2024', 'CLP 2026', 'IEGM'],
  krs: [
    {
      id: 'kr-ses-1',
      descricao:
        'Ativar no painel FEPESE o monitoramento semanal de cobertura de APS, vacinação e fila de pré-natal por UBSF',
      progressoPct: 0,
      metaTexto: 'Monitoramento semanal em 100% das UBSFs',
    },
    {
      id: 'kr-ses-2',
      descricao:
        'Elevar cobertura de Atenção Primária acima de 75% e atingir 88% de gestantes com 7+ consultas de pré-natal',
      progressoPct: 0,
      metaTexto: 'APS > 75% · Pré-natal 7+ >= 88%',
    },
  ],
  criadoEm: '2026-01-15T10:15:00.000Z',
  atualizadoEm: '2026-01-15T10:15:00.000Z',
};
