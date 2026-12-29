import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sde-abrir-empresa',
  pastaSigla: 'SDE',
  pastaNome: 'Pasta de Desenvolvimento Econômico e Inovação',
  pastaTipo: 'DIRETA',
  objetivo: 'Fazer de Joinville uma cidade onde quem quer empreender começa a trabalhar sem esperar.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Tempo para abrir empresa',
  statusFepese: 'PRONTO',
  indicesImpactados: ['CLP 2026', 'CSC 2026'],
  krs: [
    {
      id: 'kr-sde-1',
      descricao: 'Reduzir o tempo para abrir empresa, com alvo definido pela Pasta depois de separar o prazo de cada etapa',
      progressoPct: 0,
      metaTexto: 'Alvo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
