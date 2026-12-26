import type { ItemLacunaOperacional } from '../../data/lacunasOperacionaisData';
import type { IndicadorParaProposta } from '../../services/metasApi';
import type { OkrSugerido } from '../../types/pastaConsultor';
import type { ContextoMeta } from './FormularioMeta';

/** Indicador com valor e fonte ligado a este ponto da árvore, se já houver um. */
export function medidoDaArvore(
  item: Pick<ItemLacunaOperacional, 'id'>,
  medidos: IndicadorParaProposta[]
): IndicadorParaProposta | undefined {
  return medidos.find((medido) => medido.arvore?.includes(item.id));
}

export function contextoDoIndicador(
  item: ItemLacunaOperacional,
  medidos: IndicadorParaProposta[]
): ContextoMeta {
  const { alavancagem } = item;
  return {
    origem: 'ALAVANCA_RANKING',
    indicadorId: item.id,
    indicadorNome: item.nome,
    indiceNome: item.indiceNome,
    indicadorPropostaId: medidoDaArvore(item, medidos)?.id ?? null,
    scoreAlavancagem: alavancagem.scoreAlavancagem,
    statusFepese: item.status,
    indicesImpactados: alavancagem.indicesImpactados,
    alertaClpPilar: alavancagem.alertaClp
      ? `${alavancagem.alertaClp.pilarNome} (${alavancagem.alertaClp.colocacao}º)`
      : undefined,
  };
}

/** Sugestão pronta do consultor: vira rascunho, para a pessoa pôr valores antes de gravar. */
export function contextoDaSugestao(okr: OkrSugerido): ContextoMeta {
  return {
    origem: 'CONSULTOR_PASTA',
    indicadorNome: `Consultor da Pasta ${okr.pastaSigla}`,
    objetivo: okr.objetivo,
    resultados: okr.keyResults,
  };
}
