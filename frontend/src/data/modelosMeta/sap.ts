import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sap-compras',
  pastaSigla: 'SAP',
  pastaNome: 'Pasta de Administração e Planejamento',
  pastaTipo: 'DIRETA',
  objetivo: 'As compras da Prefeitura saem no prazo e nenhuma escola ou posto fica sem material por causa delas.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Dias que um pregão leva, do edital à homologação',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-sap-1',
      descricao: 'Separar os dias de cada pregão entre a SAP, a Pasta que pediu e os recursos, e publicar o total todo mês',
      progressoPct: 0,
      metaTexto: 'Prazo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
