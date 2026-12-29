import type {
  AcaoIA,
  AnaliseResposta,
  CasoConsulta,
  CobrancaIA,
  SituacaoAcompanhamento,
} from '../../services/metasApi';

/** Vai em toda mensagem da IA e não pode ser desligado. */
export const AVISO_IA =
  'Mensagem escrita e enviada por inteligência artificial, pelas regras que a prefeita aprovou.';

const VERDE = 'border-emerald-200 bg-emerald-50 text-emerald-800';
const AMARELO = 'border-amber-200 bg-amber-50 text-amber-900';
const VERMELHO = 'border-rose-200 bg-rose-50 text-rose-800';
const CINZA = 'border-slate-300 bg-slate-50 text-slate-700';

export const SITUACAO: Record<SituacaoAcompanhamento, { rotulo: string; cor: string }> = {
  CONGELADA: { rotulo: 'Congelada: dado desatualizado', cor: CINZA },
  NO_RITMO: { rotulo: 'No ritmo', cor: VERDE },
  ALCANCADA: { rotulo: 'Alvo cumprido', cor: VERDE },
  FORA_DO_RITMO: { rotulo: 'Fora do ritmo', cor: AMARELO },
  SEM_MEDICAO: { rotulo: 'Medição atrasada', cor: AMARELO },
  VENCIDA: { rotulo: 'Prazo vencido', cor: VERMELHO },
  AGUARDA_MEDICAO: { rotulo: 'Esperando a primeira medição', cor: CINZA },
  SEM_NUMERO: { rotulo: 'Falta partida ou alvo', cor: CINZA },
  SEM_CONFIRMACAO: { rotulo: 'Falta a Pasta confirmar', cor: CINZA },
};

export const LEITURA: Record<
  AnaliseResposta['pontos'][number]['leitura'],
  { rotulo: string; cor: string }
> = {
  CONFERE: { rotulo: 'Confere', cor: VERDE },
  NAO_BATE: { rotulo: 'Não bate com o registro', cor: VERMELHO },
  MUDOU_MEDIDA: { rotulo: 'Mudou a medida', cor: AMARELO },
  RAZAO_REPETIDA: { rotulo: 'Razão repetida', cor: AMARELO },
  PRAZO_ALTERADO: { rotulo: 'Prazo alterado', cor: AMARELO },
  SEM_PROVA: { rotulo: 'Falta comprovar', cor: CINZA },
};

/** O que a IA fez, na frase do resumo. */
export const FEITO: Record<AcaoIA, string> = {
  PRIMEIRA: 'cobrou',
  SEGUNDA: 'cobrou pela segunda vez',
  TERCEIRA: 'cobrou pela terceira vez, com a sua autorização',
  COMPLEMENTO: 'pediu um complemento, porque faltou informação na resposta',
  FECHAMENTO: 'encerrou a cobrança, porque a medição chegou',
  CONFERIU: 'conferiu a resposta',
  ESPERA: 'deixou uma mensagem pronta, à espera do seu sim',
  DISPENSADA: 'não enviou a mensagem, por decisão sua',
  COLEGIADO: 'separou o assunto para o colegiado, por decisão sua',
};

export const MOTIVO_ESPERA: Record<CasoConsulta, string> = {
  JUSTICA: 'O assunto envolve Justiça, Ministério Público ou Tribunal de Contas.',
  IMPRENSA: 'O assunto envolve a imprensa.',
  PESSOA: 'O assunto envolve a conduta de uma pessoa.',
  TERCEIRA_COBRANCA: 'A próxima seria a terceira do mesmo assunto, e só sai com o seu sim.',
  ENTRE_PASTAS: 'O assunto envolve mais de uma Pasta.',
  PRIMEIRA_COBRANCA: 'É a primeira cobrança do assunto.',
};

/** O que espera a prefeita, na frase do cartão. `falou`: ela já escreveu neste assunto. */
export function tituloDecisao(item: CobrancaIA, falou: boolean): string {
  if (item.motivo === 'AUTORIZAR') {
    return item.pendente?.envio === 'TERCEIRA'
      ? 'duas cobranças sem resposta'
      : 'a mensagem está pronta e espera o seu sim';
  }
  if (item.motivo === 'MEDIU') return 'a medição chegou e já está na meta';
  if (item.motivo === 'SEM_RESPOSTA') {
    return falou ? 'a Pasta não respondeu à sua mensagem no prazo' : `${item.cobrancas} cobranças sem resposta`;
  }
  return item.motivo === 'INCOMPLETA' ? 'a resposta ficou incompleta' : 'a Pasta respondeu';
}
