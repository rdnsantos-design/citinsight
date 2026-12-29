import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-cgm-transparencia',
  pastaSigla: 'CGM',
  pastaNome: 'Controladoria-Geral do Município',
  pastaTipo: 'DIRETA',
  objetivo: 'Manter as contas da cidade abertas e em dia, com um responsável por informação.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Transparência da Prefeitura e da Câmara',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-cgm-1',
      descricao: 'Manter 100% dos critérios de transparência na avaliação de 2027, com conferência do portal todo mês',
      progressoPct: 0,
      metaTexto: 'Manter 100%',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
