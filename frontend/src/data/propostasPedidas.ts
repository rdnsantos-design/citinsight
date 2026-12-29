import type { PropostaOkr } from '../services/metasApi';
import { proporOkrComIA } from './okrsLocalStore';

// A IA pode sugerir um alvo diferente a cada pedido. Guardar o primeiro, enquanto a página está
// aberta, faz a meta do passo seguinte ser a mesma que a prefeita leu.
const pedidas = new Map<string, PropostaOkr>();
const chave = (indicadorId: string, ciclo: string) => `${ciclo}|${indicadorId}`;

export const propostaPedida = (indicadorId: string, ciclo: string): PropostaOkr | undefined =>
  pedidas.get(chave(indicadorId, ciclo));

export async function pedirProposta(
  pastaSigla: string,
  indicadorId: string,
  ciclo: string
): Promise<PropostaOkr> {
  const guardada = propostaPedida(indicadorId, ciclo);
  if (guardada) return guardada;
  const nova = await proporOkrComIA(pastaSigla, indicadorId, ciclo);
  pedidas.set(chave(indicadorId, ciclo), nova);
  return nova;
}
