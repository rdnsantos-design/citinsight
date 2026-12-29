import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sepur-pracas',
  pastaSigla: 'SEPUR',
  pastaNome: 'Pasta de Pesquisa e Planejamento Urbano',
  pastaTipo: 'DIRETA',
  objetivo: 'Fazer de Joinville uma cidade com praça e caminho seguro perto da casa de cada morador.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Lista de praças e parques da Prefeitura',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: ['IPS Brasil 2026'],
  krs: [
    {
      id: 'kr-sepur-1',
      descricao: 'Publicar a lista atual de praças e parques, com área, bairro e situação de cada um',
      progressoPct: 0,
      metaTexto: 'Prazo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
