import { comUnidade } from '../components/metas/CamposMeta';
import { SITUACAO, tituloDecisao } from '../components/acompanhamento/textos';
import { ROTULO_SITUACAO, anoImplantacao } from '../data/implantacaoStore';
import type { Acompanhamento, CandidataPrioridade, Implantacao } from '../services/metasApi';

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
  return `${comUnidade(nota.medido, nota.unidade)}${nota.ano ? `, ${/^edição/i.test(nota.ano) ? 'na' : 'em'} ${nota.ano}` : ''}.`;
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

export interface PrioridadesDaTela {
  titulo: string;
  /** Em que pé está a escolha: sugestão não é decisão da prefeita. */
  situacao: string;
  itens: string[];
}

/** A lista que a Visão da Prefeita mostra, em texto, para a IA dizer o mesmo. null: ainda não carregou. */
export function prioridadesParaIa(
  implantacao: Implantacao | null,
  acompanhamento: Acompanhamento | null
): PrioridadesDaTela | null {
  if (acompanhamento?.resumo) {
    const decisoes = acompanhamento.itens
      .filter((i) => i.fase === 'PREFEITA')
      .map((i) => `${i.nome} (Pasta ${i.pastaSigla}): ${tituloDecisao(i, false)}`);
    return {
      titulo: `Prioridades de ${acompanhamento.ciclo} escolhidas pela prefeita`,
      situacao: decisoes.length
        ? `Esperam decisão da prefeita, e vêm primeiro: ${decisoes.join('; ')}.`
        : 'Nenhuma decisão espera pela prefeita.',
      itens: acompanhamento.resumo.quadro.map((linha) => {
        const valor = (v: number | null) => (v === null ? 'sem dado' : comUnidade(v, linha.unidade));
        return `${linha.nome} (Pasta ${linha.pastaSigla}): ${SITUACAO[linha.situacao].rotulo}. Medido: ${
          linha.medido === null ? 'sem medição' : valor(linha.medido)
        }. Alvo: ${valor(linha.alvo)}.`;
      }),
    };
  }
  if (!implantacao) return null;

  const { prioridades, candidatas } = implantacao;
  if (prioridades.length > 0) {
    return {
      titulo: `Prioridades de ${anoImplantacao()} escolhidas pela prefeita`,
      situacao: implantacao.ativadaEm
        ? 'As prioridades já estão valendo.'
        : 'Falta concluir as metas e as regras de cobrança.',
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
    situacao: `São sugestões do sistema. A prefeita ainda não escolheu as prioridades de ${anoImplantacao()}: escolher é o primeiro passo dela. A tela mostra antes os pontos principais, e estas sugestões só aparecem quando ela pede.`,
    itens: sugeridas.map((tema) => {
      const { posicao, total } = posicaoDoTema(tema);
      const lugar =
        posicao !== null && total !== null ? `${posicao}º de ${total} cidades do mesmo porte.` : 'Sem posição.';
      return [`${tema.nome} (Pasta ${tema.pastaSigla}):`, fraseDoTema(tema), lugar].filter(Boolean).join(' ');
    }),
  };
}
