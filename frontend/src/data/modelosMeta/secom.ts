import type { OkrSalvoPasta } from '../okrsLocalStore';

/** Só obrigações de lei e números que a SECOM já publicou: a Pasta não tem indicador que meça o trabalho dela. */
export const modelo: OkrSalvoPasta = {
  id: 'seed-secom',
  pastaSigla: 'SECOM',
  pastaNome: 'Pasta de Comunicação',
  pastaTipo: 'DIRETA',
  objetivo: 'O cidadão entende o que a Prefeitura escreve e recebe resposta da Ouvidoria no prazo.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: null,
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-secom-1',
      descricao: 'Voltar a publicar quantas manifestações são respondidas em até 20 dias, por Pasta',
      progressoPct: 0,
      metaTexto: 'Publicado a cada mês',
    },
    {
      id: 'kr-secom-2',
      descricao: 'Reduzir as manifestações incompletas, que foram 4.708 em 2025',
      progressoPct: 0,
      metaTexto: 'Alvo a definir pela Pasta',
    },
    {
      id: 'kr-secom-3',
      descricao: 'Reescrever em linguagem simples os textos que mais gente recebe e testar com moradores, como pede a Lei 15.263/2025',
      progressoPct: 0,
      metaTexto: 'Lista e alvo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
