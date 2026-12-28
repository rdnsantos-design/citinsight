import {
  calcularProgressoOkr,
  type KeyResultSalvo,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import type { AssistantOkrContextoItem } from '../../services/api';
import { comUnidade, formatarPrazo, prazoVencido } from '../metas/CamposMeta';

function descreverResultado(kr: KeyResultSalvo): string {
  const valor = (n: number) => comUnidade(n, kr.unidadeAlvo);
  const partes = [kr.descricao.slice(0, 160)];
  if (typeof kr.valorInicial === 'number') partes.push(`ponto de partida ${valor(kr.valorInicial)}`);
  if (typeof kr.valorAlvo === 'number') partes.push(`alvo ${valor(kr.valorAlvo)}`);
  partes.push(
    typeof kr.valorAtual === 'number'
      ? `última medição ${valor(kr.valorAtual)}${kr.medidoEm ? ` em ${formatarPrazo(kr.medidoEm)}` : ''}`
      : 'ainda sem medição'
  );
  if (kr.progressoPct !== null) partes.push(`avanço ${kr.progressoPct}%`);
  return partes.join(', ');
}

/** Resumo da meta que a IA recebe. */
export function okrParaIa(okr: OkrSalvoPasta): AssistantOkrContextoItem {
  return {
    titulo: okr.objetivo.slice(0, 260),
    prazo: okr.prazo || null,
    vencida: prazoVencido(okr),
    responsavel: okr.responsavel?.slice(0, 120) || null,
    avanco_pct: calcularProgressoOkr(okr),
    resultados: okr.krs.slice(0, 6).map(descreverResultado),
    pasta: okr.pastaSigla,
    status: okr.status,
    congress_id: okr.congressLink?.congressProjetoId || null,
  };
}
