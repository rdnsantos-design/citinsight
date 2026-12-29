import type { OkrSalvoPasta } from '../okrsLocalStore';

/** Só obrigações da Lei Orgânica: a SEGOV não tem indicador público que meça o trabalho dela. */
export const modelo: OkrSalvoPasta = {
  id: 'seed-segov-plano-de-metas',
  pastaSigla: 'SEGOV',
  pastaNome: 'Pasta de Governo',
  pastaTipo: 'DIRETA',
  objetivo: 'As metas do governo estão publicadas, têm acompanhamento, e a Câmara recebe resposta no prazo.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: null,
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-segov-1',
      descricao: 'Confirmar com a PGM qual documento vale como o Plano de Metas da Lei Orgânica e publicar o relatório de cada semestre',
      progressoPct: 0,
      metaTexto: 'Plano confirmado e 2 relatórios por ano',
    },
    {
      id: 'kr-segov-2',
      descricao: 'Responder no prazo da Lei Orgânica todos os pedidos de informação da Câmara',
      progressoPct: 0,
      metaTexto: '100% em até 30 dias',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
