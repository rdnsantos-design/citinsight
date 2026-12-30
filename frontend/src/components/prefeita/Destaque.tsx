import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';
import { anoImplantacao, useImplantacao } from '../../data/implantacaoStore';
import type { PosicaoIndice } from '../../data/indicesCatalogoHome';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';

const Bloco: React.FC<{
  titulo: string;
  texto: string;
  posicao: PosicaoIndice | null;
  acao: { rotulo: string; aoClicar: () => void };
}> = ({ titulo, texto, posicao, acao }) => (
  <section
    aria-label={titulo}
    className="flex flex-col justify-between gap-6 rounded-2xl bg-marinho p-6 text-white sm:p-9 lg:flex-row lg:items-end"
  >
    <div className="min-w-0">
      <h2 className="text-2xl leading-tight font-extrabold text-balance sm:text-3xl sm:leading-tight xl:text-4xl xl:leading-tight">
        {posicao && (
          <>
            {posicao.posicao}ª de {posicao.total} em competitividade.
            <br />
          </>
        )}
        <span className="text-teal-300">{titulo}.</span>
      </h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">{texto}</p>
      {posicao && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-300">
          Ranking de Competitividade dos Municípios (CLP), edição de 2026
          <EtiquetaOrigem origem="publicos" escuro />
        </p>
      )}
    </div>
    <button
      type="button"
      onClick={acao.aoClicar}
      className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2.5 rounded-xl bg-white px-6 text-base font-semibold text-marinho hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      {acao.rotulo}
      <ArrowRight className="h-5 w-5" aria-hidden="true" />
    </button>
  </section>
);

/** O que falta para o ano começar a valer: escolher as prioridades ou terminar a implantação. */
export const Destaque: React.FC<{
  onAbrirImplantacao: () => void;
  /** Lugar da cidade no ranking do CLP. null: cidade fora do ranking. */
  posicao: PosicaoIndice | null;
}> = ({ onAbrirImplantacao, posicao }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const ano = anoImplantacao();

  // Com o primeiro resumo, as decisões passam para o placar.
  if (acompanhamento?.resumo) return null;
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
        acao={{ rotulo: 'Rever', aoClicar: onAbrirImplantacao }}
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
      titulo={`Escolha as prioridades de ${ano}`}
      texto="São três passos: o que importa, as metas e as regras de cobrança. Depois, a IA acompanha e traz um resumo na data combinada."
      acao={{ rotulo: 'Começar', aoClicar: onAbrirImplantacao }}
    />
  );
};
