import type { OkrSalvoPasta } from '../okrsLocalStore';

/** O corte da nota A é o da edição de 2026 do Ministério e muda a cada ano. */
export const modelo: OkrSalvoPasta = {
  id: 'seed-ipreville',
  pastaSigla: 'IPREVILLE',
  pastaNome: 'Instituto de Previdência Social dos Servidores Públicos do Município de Joinville',
  pastaTipo: 'INDIRETA',
  objetivo: 'A aposentadoria dos servidores está garantida, e o instituto volta à nota A do Ministério.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Receita diante da despesa do ano (suficiência financeira)',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-ipreville-1',
      descricao: 'Aumentar a receita diante da despesa do ano, que foi de R$ 162,60 a cada R$ 100 pagos em 2025',
      progressoPct: 0,
      metaTexto: 'Acima de R$ 169,60, a conferir na próxima edição',
    },
    {
      id: 'kr-ipreville-2',
      descricao: 'Manter as 24 ações do Pró-Gestão nível IV',
      progressoPct: 0,
      metaTexto: '24 de 24',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
