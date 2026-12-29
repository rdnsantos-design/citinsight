import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-cgm-transparencia',
  pastaSigla: 'CGM',
  pastaNome: 'Controladoria-Geral do Município',
  pastaTipo: 'DIRETA',
  objetivo: 'Todo pedido de informação do cidadão tem resposta, e o portal segue em dia.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Resposta ao cidadão e transparência, nota da CGU',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-cgm-1',
      descricao: 'Responder no prazo todos os pedidos de informação, com o aviso de como recorrer',
      progressoPct: 0,
      metaTexto: '100% no prazo',
    },
    {
      id: 'kr-cgm-2',
      descricao: 'Manter 100% dos critérios de transparência na avaliação de 2027, com conferência do portal todo mês',
      progressoPct: 0,
      metaTexto: 'Manter 100%',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
