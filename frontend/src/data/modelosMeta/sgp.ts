import type { OkrSalvoPasta } from '../okrsLocalStore';

export const modelo: OkrSalvoPasta = {
  id: 'seed-sgp-professores',
  pastaSigla: 'SGP',
  pastaNome: 'Pasta de Gestão de Pessoas',
  pastaTipo: 'DIRETA',
  objetivo: 'Garantir equipes completas e estáveis para atender bem a cidade.',
  cicloReferencia: '2026-Q1/Q2',
  status: 'PLANEJADO',
  origem: 'REFERENCIA_JOINVILLE',
  indicadorOrigem: 'Professores temporários na rede municipal',
  statusFepese: 'INEXISTENTE',
  indicesImpactados: [],
  krs: [
    {
      id: 'kr-sgp-1',
      descricao: 'Separar os temporários que cobrem licença dos que ocupam vaga permanente, por Pasta, e publicar o total todo mês',
      progressoPct: 0,
      metaTexto: 'Prazo a definir pela Pasta',
    },
  ],
  criadoEm: '2026-12-29T12:00:00.000Z',
  atualizadoEm: '2026-12-29T12:00:00.000Z',
};
