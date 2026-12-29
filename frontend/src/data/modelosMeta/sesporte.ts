import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sesporte-vagas',
  pastaSigla: 'SESPORTE',
  pastaNome: 'Pasta de Esportes',
  pastaTipo: 'DIRETA',
  objetivo: 'Levar mais crianças e adultos às aulas gratuitas de esporte que já existem.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Vagas ocupadas na Iniciação Esportiva (6 a 17 anos)',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-sesporte-1',
      descricao: 'Aumentar as vagas ocupadas na Iniciação Esportiva, com alvo definido pela Pasta depois de ver onde sobra vaga e onde há fila',
      progressoPct: 0,
      metaTexto: 'Alvo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
