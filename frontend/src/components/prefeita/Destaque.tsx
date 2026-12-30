import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';
import { anoImplantacao, useImplantacao } from '../../data/implantacaoStore';
import type { PosicaoIndice } from '../../data/indicesCatalogoHome';
import { decisoesDaPrefeita } from '../../utils/prioridadesDaPrefeita';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';

const Bloco: React.FC<{
  titulo: string;
  texto?: string;
  posicao: PosicaoIndice | null;
  acao: { rotulo: string; aoClicar: () => void };
}> = ({ titulo, texto, posicao, acao }) => (
  <section
    aria-label={titulo}
    className="flex flex-col gap-6 rounded-2xl bg-marinho p-6 text-white sm:p-9 lg:flex-row lg:items-end"
  >
    <div className="min-w-0 flex-1">
      <h2 className="max-w-3xl text-2xl leading-tight font-extrabold sm:text-4xl sm:leading-tight">
        {posicao && (
          <>
            {posicao.posicao}ª de {posicao.total} em competitividade.
            <br />
          </>
        )}
        <span className="text-teal-300">{titulo}.</span>
      </h2>
      {texto && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">{texto}</p>}
      {posicao && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-300">
          Ranking de Competitividade dos Municípios (CLP), edição de 2026
          <EtiquetaOrigem origem="publicos" escuro />
        </p>
      )}
    </div>
    <button
      type="button"
      onClick={acao.aoClicar}
      className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-base font-bold text-marinho hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {acao.rotulo}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </button>
  </section>
);

/** O que falta para o ano começar a valer: escolher as prioridades ou terminar a implantação. */
export const Destaque: React.FC<{
  onAbrirImplantacao: () => void;
  onAbrirAcompanhamento: () => void;
  /** Lugar da cidade no ranking do CLP. null: cidade fora do ranking. */
  posicao: PosicaoIndice | null;
}> = ({ onAbrirImplantacao, onAbrirAcompanhamento, posicao }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const ano = anoImplantacao();

  if (acompanhamento?.resumo) {
    const { cobrancas, ajustes } = decisoesDaPrefeita(acompanhamento, implantacao);
    const total = cobrancas.length + ajustes.length;
    return (
      <Bloco
        posicao={posicao}
        titulo={
          total === 0
            ? 'Nenhuma decisão espera por você'
            : total === 1
              ? '1 decisão espera por você'
              : `${total} decisões esperam por você`
        }
        texto={`Resumo de ${formatarDia(acompanhamento.resumo.data)}. O próximo chega em ${formatarDia(acompanhamento.proximoResumo)}, às 8h.`}
        acao={{ rotulo: total > 0 ? 'Decidir' : 'Ver o acompanhamento', aoClicar: onAbrirAcompanhamento }}
      />
    );
  }
  if (leitura !== 'atualizada' || !implantacao) return null;
  if (implantacao.ativadaEm) {
    return (
      <Bloco
        posicao={posicao}
        titulo={`As prioridades de ${ano} estão valendo`}
        texto={
          acompanhamento?.ciclo === ano
            ? `A IA já acompanha as metas confirmadas. O primeiro resumo chega em ${formatarDia(acompanhamento.proximoResumo)}, às 8h.`
            : 'As prioridades e as regras de cobrança já foram definidas.'
        }
        acao={{ rotulo: 'Ver o acompanhamento', aoClicar: onAbrirAcompanhamento }}
      />
    );
  }
  return implantacao.prioridades.length > 0 ? (
    <Bloco
      posicao={posicao}
      titulo={`Termine de preparar ${ano}`}
      texto="As prioridades já foram escolhidas. Falta concluir as metas e as regras para a IA começar a acompanhar."
      acao={{ rotulo: 'Continuar', aoClicar: onAbrirImplantacao }}
    />
  ) : (
    <Bloco
      posicao={posicao}
      titulo="Veja onde ainda dá para melhorar"
      acao={{ rotulo: 'Ver todos e escolher', aoClicar: onAbrirImplantacao }}
    />
  );
};
