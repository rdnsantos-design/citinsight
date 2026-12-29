import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sitec-telecom',
  pastaSigla: 'SITEC',
  pastaNome: 'Pasta de Inovação e Tecnologia',
  pastaTipo: 'DIRETA',
  objetivo:
    'Romper a cegueira operacional em conectividade e serviços digitais para tirar Telecomunicações (253º no CLP 2026) da zona crítica.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Cobertura de fibra óptica, 5G e serviços públicos digitais (i-GovTI)',
  scoreAlavancagem: 92,
  statusFepese: 'INEXISTENTE',
  indicesImpactados: ['CLP 2026', 'CSC 2026', 'IPS 2026', 'IEGM'],
  alertaClpPilar: 'Telecomunicações (253º)',
  krs: [
    {
      id: 'kr-sitec-1',
      descricao:
        'Implantar painel operacional mensal na FEPESE monitorando cobertura 5G/fibra, acessos banda larga e digitalização de serviços públicos',
      progressoPct: 0,
      metaTexto: '100% dos indicadores de TI/Telecom monitorados',
    },
    {
      id: 'kr-sitec-2',
      descricao:
        'Acelerar licenciamento de antenas e digitalizar 85% dos serviços prioritários elevando o pilar Telecomunicações em +12 pts no CLP',
      progressoPct: 0,
      metaTexto: 'Sair de 253º para Top 150 no CLP',
    },
  ],
  criadoEm: '2026-01-15T10:00:00.000Z',
  atualizadoEm: '2026-01-15T10:00:00.000Z',
};
