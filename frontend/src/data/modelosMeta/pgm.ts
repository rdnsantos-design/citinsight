import type { OkrSalvoPasta } from '../okrsLocalStore';

/** Sem número público que meça a PGM: o modelo pede primeiro a medição e deixa o alvo para a Pasta. */
export const modelo: OkrSalvoPasta = {
  id: 'seed-pgm',
  pastaSigla: 'PGM',
  pastaNome: 'Procuradoria-Geral do Município',
  pastaTipo: 'DIRETA',
  objetivo: 'O consumidor tem o problema resolvido e as Pastas recebem orientação jurídica a tempo.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: null,
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-pgm-1',
      descricao: 'Medir e publicar a parcela de reclamações do Procon que termina com solução',
      progressoPct: 0,
      metaTexto: 'Primeiro número e alvo a definir pela Pasta',
    },
    {
      id: 'kr-pgm-2',
      descricao: 'Medir o prazo entre o pedido da Pasta e o parecer, e publicar pareceres referenciais para os casos que se repetem',
      progressoPct: 0,
      metaTexto: 'Primeiro número e alvo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
