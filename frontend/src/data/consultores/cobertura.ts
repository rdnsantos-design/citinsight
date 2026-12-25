import type { PastaConsultorData } from '../../types/pastaConsultor';
import { calcularLacunasOperacionais, getIndicadoresCoberturaPorPasta } from '../lacunasOperacionaisData';

const LACUNAS = calcularLacunasOperacionais(null);

/** Conta os mesmos indicadores listados na Árvore Estratégica da Pasta. */
export function coberturaDaPasta(sigla: string): PastaConsultorData['coberturaFepese'] {
  const cobertura = getIndicadoresCoberturaPorPasta(LACUNAS, sigla);
  return {
    totalIndicadores: cobertura.total,
    semDado: cobertura.inexistentes,
    backlog: cobertura.backlogFepese,
    prontos: cobertura.prontos,
  };
}
