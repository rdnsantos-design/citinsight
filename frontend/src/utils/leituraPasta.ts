import {
  getGovernancaPrefeitaOverview,
  type ApiGovernancaPrefeitaOverview,
  type ApiPrefeitaSemaforoPasta,
  type SemaforoPastaStatus,
} from '../services/api';
import { RANKING_PRIORIDADE_INDICADORES } from './prioridadeScore';

export const ROTULO_SEMAFORO_CURTO: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'Vermelho',
  AMARELO: 'Amarelo',
  VERDE: 'Verde',
  SEM_DADOS: 'Sem dados',
};

export const COR_TEXTO_SEMAFORO: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'text-rose-700 font-semibold',
  AMARELO: 'text-amber-700 font-semibold',
  VERDE: 'text-emerald-700 font-semibold',
  SEM_DADOS: 'text-slate-500 font-medium',
};

export const SUPERFICIE_SEMAFORO: Record<SemaforoPastaStatus, string> = {
  VERMELHO: 'bg-rose-50/40 border-rose-200',
  AMARELO: 'bg-amber-50/40 border-amber-200',
  VERDE: 'bg-emerald-50/35 border-emerald-200',
  SEM_DADOS: 'bg-white border-slate-200',
};

export const REGRA_SEMAFORO =
  'Vermelho: indicador medido abaixo do alvo ou alavanca de alto impacto parada. Amarelo: perto do alvo, meta com prazo vencido ou prioridade crítica. Verde: no alvo e sem nenhum desses avisos. Dado desatualizado não entra na cor.';

function lerPasta(pasta: ApiPrefeitaSemaforoPasta): ApiPrefeitaSemaforoPasta {
  const motivos = pasta.semaforo_motivos ?? [];
  const criticas = RANKING_PRIORIDADE_INDICADORES.filter(
    (item) => item.pastaSigla === pasta.sigla && item.faixaPrioridade === 'CRITICA'
  );
  if (criticas.length === 0) return { ...pasta, semaforo_motivos: motivos };
  const semMedida = pasta.semaforo_status === 'SEM_DADOS';
  const foraDaCor = pasta.indicadores.some((ind) => ind.desatualizado);
  return {
    ...pasta,
    semaforo_status: pasta.semaforo_status === 'VERMELHO' ? 'VERMELHO' : 'AMARELO',
    semaforo_motivos: [
      ...criticas.map((item) => `Prioridade crítica: ${item.indicador}`),
      ...(semMedida && !foraDaCor ? ['Ainda sem indicador medido para comparar com outras cidades'] : motivos),
    ],
  };
}

/**
 * Leitura única de cada Pasta para o painel da prefeita, a página da Pasta e a IA.
 * O servidor junta indicadores, alavancas e metas vencidas; aqui entram as prioridades críticas,
 * porque a nota de prioridade é calculada no navegador. Prioridade crítica impede o verde.
 */
export async function carregarLeituraPastas(): Promise<ApiGovernancaPrefeitaOverview> {
  const visao = await getGovernancaPrefeitaOverview();
  const pastas = (visao.semaforo_pastas ?? []).map(lerPasta);
  const contagem: Record<SemaforoPastaStatus, number> = {
    VERMELHO: 0,
    AMARELO: 0,
    VERDE: 0,
    SEM_DADOS: 0,
  };
  for (const pasta of pastas) contagem[pasta.semaforo_status] += 1;
  return {
    ...visao,
    semaforo_pastas: pastas,
    resumo_executivo: visao.resumo_executivo && {
      ...visao.resumo_executivo,
      pastas_com_dados: pastas.length - contagem.SEM_DADOS,
      pastas_sem_dados: contagem.SEM_DADOS,
      semaforo_contagem: contagem,
    },
  };
}
