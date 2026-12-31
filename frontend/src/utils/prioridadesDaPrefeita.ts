import { comUnidade } from '../components/metas/CamposMeta';
import { SITUACAO, tituloDecisao } from '../components/acompanhamento/textos';
import { assuntosDoColegiado, type AssuntoDoColegiado } from './assuntosDoColegiado';
import { ROTULO_SITUACAO, anoImplantacao } from '../data/implantacaoStore';
import type {
  Acompanhamento,
  CandidataPrioridade,
  Implantacao,
  LinhaResumo,
  PrioridadeImplantacao,
} from '../services/metasApi';
import { cincoPiores } from './assuntosDaPrefeita';

/** O número da cidade e o da cidade do meio, quando os dois são da mesma medida. */
export function fraseDoTema({ indicador, nota }: CandidataPrioridade): string | null {
  if (indicador) {
    const numero = comUnidade(indicador.valor, indicador.unidade);
    const mediana = indicador.comparacao?.mediana;
    if (mediana != null) {
      return `${numero}, em ${indicador.ano}. Na cidade do meio, ${comUnidade(
        mediana,
        indicador.unidade === '%' ? '%' : null
      )}.`;
    }
    const posicaoDe = !indicador.comparacao && nota?.posicao != null ? nota.medidaMostrada : null;
    return `${numero}, em ${indicador.ano} (${indicador.nome.toLowerCase()}).${
      posicaoDe ? ` A posição é de outra medida: ${posicaoDe.toLowerCase()}.` : ''
    }`;
  }
  if (nota?.medido == null) return null;
  const quando = nota.ano ? `, ${/^edição/i.test(nota.ano) ? 'na' : 'em'} ${nota.ano}` : '';
  const meio = nota.meio == null ? '' : ` Na cidade do meio, ${comUnidade(nota.meio, nota.unidade === '%' ? '%' : null)}.`;
  return `${comUnidade(nota.medido, nota.unidade)}${quando}.${meio}`;
}

export interface NumerosDoTema {
  valor: number;
  unidade: string | null;
  ano: string | null;
  /** Número da cidade do meio, do mesmo ano. null: só há a posição. */
  meio: number | null;
  /** O que o número mede, quando o nome do assunto não basta. */
  medida: string | null;
}

/** O mesmo que `fraseDoTema`, em partes, para a tela que mostra os números lado a lado. */
export function numerosDoTema({ indicador, nota }: CandidataPrioridade): NumerosDoTema | null {
  if (indicador) {
    const { valor, unidade, ano, nome, comparacao } = indicador;
    const outraMedida = !comparacao && nota?.posicao != null ? nota.medidaMostrada : null;
    return {
      valor,
      unidade,
      ano,
      meio: comparacao?.mediana ?? null,
      medida: comparacao
        ? null
        : `${nome}.${outraMedida ? ` A posição é de outra medida: ${outraMedida.toLowerCase()}.` : ''}`,
    };
  }
  if (nota?.medido == null) return null;
  return { valor: nota.medido, unidade: nota.unidade, ano: nota.ano, meio: nota.meio ?? null, medida: null };
}

export function posicaoDoTema({ indicador, nota }: CandidataPrioridade): {
  posicao: number | null;
  total: number | null;
} {
  return {
    posicao: indicador?.comparacao?.posicao ?? nota?.posicao ?? null,
    total: indicador?.comparacao?.total ?? nota?.totalCidades ?? null,
  };
}

/**
 * A meta que ainda não vale, como está agora. O resumo é de segunda-feira e só sabe que falta
 * confirmar: o pedido de ajuste da Pasta está na implantação. null: a meta já entrou no acompanhamento.
 */
export const metaAindaNaoVale = (
  linha: LinhaResumo,
  implantacao: Implantacao | null
): PrioridadeImplantacao | null =>
  linha.situacao === 'SEM_CONFIRMACAO'
    ? (implantacao?.prioridades.find((p) => p.id === linha.id) ?? null)
    : null;

/** O que espera a prefeita: as cobranças que chegaram a ela e as metas que a Pasta pediu para ajustar. */
export function decisoesDaPrefeita(acompanhamento: Acompanhamento | null, implantacao: Implantacao | null) {
  const cobrancas = acompanhamento?.itens.filter((i) => i.fase === 'PREFEITA') ?? [];
  const nomes = acompanhamento?.resumo?.quadro ?? [];
  const ajustes = (implantacao?.prioridades ?? []).flatMap((p) => {
    const tema = nomes.find((l) => l.id === p.id) ?? implantacao?.candidatas.find((c) => c.id === p.id);
    return p.situacao === 'AJUSTE' && tema
      ? [{ id: p.id, nome: tema.nome, pastaSigla: tema.pastaSigla, texto: p.resposta?.texto ?? null }]
      : [];
  });
  return { cobrancas, ajustes };
}

/** A Pasta mediu outro resultado da meta, e não o que tem o alvo. */
export const mediuOutroResultado = (linha: LinhaResumo): boolean =>
  linha.medido === null && Boolean(linha.meses?.some((m) => m.situacao !== 'FALTOU'));

/** A situação na tela e na conversa com a IA. */
export function rotuloDaLinha(linha: LinhaResumo, implantacao: Implantacao | null): string {
  const pendente = metaAindaNaoVale(linha, implantacao);
  if (pendente) return ROTULO_SITUACAO[pendente.situacao];
  return mediuOutroResultado(linha) ? 'Falta medir o número do alvo' : SITUACAO[linha.situacao].rotulo;
}

export interface PrioridadesDaTela {
  titulo: string;
  /** Em que pé está a escolha: sugestão não é decisão da prefeita. */
  situacao: string;
  itens: string[];
}

/** O lugar entre as cidades do mesmo porte e o número, em uma linha. */
export function fatosDoTema(tema: CandidataPrioridade): string {
  const { posicao, total } = posicaoDoTema(tema);
  const lugar = posicao !== null && total !== null ? `${posicao}ª de ${total} cidades do mesmo porte.` : null;
  return [lugar, fraseDoTema(tema)].filter(Boolean).join(' ') || 'Ainda não há número de Joinville.';
}

// O servidor corta o texto longo: os fatos vão só nos primeiros assuntos.
const COM_FATOS = 5;

/** O que ela separou para a reunião. Vazio quando não há nada: a IA não deve supor. */
function paraOColegiado(implantacao: Implantacao | null, acompanhamento: Acompanhamento | null): string {
  const assuntos = assuntosDoColegiado(implantacao, acompanhamento);
  const nome = (a: AssuntoDoColegiado) => `${a.nome} (Pasta ${a.pastaSigla})`;
  const escolhas = assuntos.flatMap((a) => (a.tema ? [{ a, tema: a.tema }] : []));
  const cobrancas = assuntos.filter((a) => !a.tema);
  return [
    escolhas.length &&
      ` Não são prioridades escolhidas, mas a prefeita quer discutir no colegiado: ${escolhas
        .map(({ a, tema }, i) => (i < COM_FATOS ? `${nome(a)}: ${fatosDoTema(tema)}` : `${nome(a)}.`))
        .join(' ')}`,
    cobrancas.length && ` Cobranças que a prefeita levou ao colegiado: ${cobrancas.map(nome).join('; ')}.`,
    implantacao?.metodo === 'DISCUTIR' &&
      ' Assunto à parte, sem ligação com as Pastas: a prefeita quer discutir o critério que ordena os assuntos.',
  ]
    .filter(Boolean)
    .join('');
}

/** Depois da escolha, a abertura segue com os cinco piores: a IA não deve chamá-los de prioridade. */
function tambemOsPiores(candidatas: CandidataPrioridade[]): string {
  const piores = cincoPiores(candidatas);
  if (piores.length === 0) return '';
  return ` A tela mostra também os cinco piores, só pela posição entre as cidades do mesmo porte, e nem todos são prioridade: ${piores
    .map((c) => `${c.nome} (Pasta ${c.pastaSigla})`)
    .join('; ')}.`;
}

/** A lista que a Visão da Prefeita mostra, em texto, para a IA dizer o mesmo. null: ainda não carregou. */
export function prioridadesParaIa(
  implantacao: Implantacao | null,
  acompanhamento: Acompanhamento | null
): PrioridadesDaTela | null {
  if (acompanhamento?.resumo) {
    const { cobrancas, ajustes } = decisoesDaPrefeita(acompanhamento, implantacao);
    const decisoes = [
      ...ajustes.map((a) => `${a.nome} (Pasta ${a.pastaSigla}): a Pasta pediu ajuste na meta`),
      ...cobrancas.map((i) => `${i.nome} (Pasta ${i.pastaSigla}): ${tituloDecisao(i, false)}`),
    ];
    return {
      titulo: `Prioridades de ${acompanhamento.ciclo} escolhidas pela prefeita`,
      situacao: `As prioridades já foram escolhidas e o acompanhamento está ativo. As decisões e as medições ficam na tela Acompanhamento. ${
        decisoes.length
          ? `Esperam decisão da prefeita, e vêm primeiro: ${decisoes.join('; ')}.`
          : 'Nenhuma decisão espera pela prefeita agora.'
      }${implantacao ? tambemOsPiores(implantacao.candidatas) : ''}${paraOColegiado(implantacao, acompanhamento)}`,
      itens: acompanhamento.resumo.quadro.map((linha) => {
        const valor = (v: number | null) => (v === null ? 'sem dado' : comUnidade(v, linha.unidade));
        const numeros =
          linha.situacao === 'SEM_CONFIRMACAO'
            ? ''
            : ` Medido: ${linha.medido === null ? 'sem medição' : valor(linha.medido)}. Alvo: ${valor(linha.alvo)}.`;
        return `${linha.nome} (Pasta ${linha.pastaSigla}): ${rotuloDaLinha(linha, implantacao)}.${numeros}`;
      }),
    };
  }
  if (!implantacao) return null;

  const { prioridades, candidatas } = implantacao;
  const piores = cincoPiores(candidatas);
  if (prioridades.length > 0) {
    return {
      titulo: `Prioridades de ${anoImplantacao()} escolhidas pela prefeita`,
      situacao: `${
        implantacao.ativadaEm
          ? 'As prioridades já estão valendo.'
          : 'Falta concluir as metas e as regras de cobrança.'
      }${tambemOsPiores(candidatas)}${paraOColegiado(implantacao, null)}`,
      itens: prioridades.map((p) => {
        const tema = candidatas.find((c) => c.id === p.id);
        return `${tema?.nome ?? p.id}${tema ? ` (Pasta ${tema.pastaSigla})` : ''}: ${ROTULO_SITUACAO[p.situacao]}.`;
      }),
    };
  }
  const sugeridas = candidatas.filter((c) => c.sugerida);
  if (sugeridas.length === 0) return null;
  return {
    titulo: `Prioridades sugeridas para ${anoImplantacao()}`,
    situacao: `São sugestões do sistema. A prefeita ainda não escolheu as prioridades de ${anoImplantacao()}: escolher é o primeiro passo dela.${
      piores.length
        ? ` A tela mostra antes os cinco piores, só pela posição entre as cidades do mesmo porte: ${piores
            .map((c) => `${c.nome} (Pasta ${c.pastaSigla})`)
            .join('; ')}.`
        : ''
    } A lista abaixo vem de outra conta, que junta a distância das outras cidades, o impacto para o cidadão e a autonomia da Prefeitura para resolver.`,
    itens: sugeridas.map((tema) => {
      const { posicao, total } = posicaoDoTema(tema);
      const lugar =
        posicao !== null && total !== null ? `${posicao}º de ${total} cidades do mesmo porte.` : 'Sem posição.';
      const autonomia = tema.autonomia
        ? `Autonomia da Prefeitura ${tema.autonomia.nivel.toLowerCase()}: ${tema.autonomia.motivo}`
        : null;
      return [`${tema.nome} (Pasta ${tema.pastaSigla}):`, fraseDoTema(tema), lugar, autonomia]
        .filter(Boolean)
        .join(' ');
    }),
  };
}
