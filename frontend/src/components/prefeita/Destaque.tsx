import React from 'react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';
import { anoImplantacao, useImplantacao } from '../../data/implantacaoStore';

const Bloco: React.FC<{
  titulo: string;
  texto: string;
  acao?: { rotulo: string; aoClicar: () => void };
}> = ({ titulo, texto, acao }) => (
  <section aria-label={titulo} className="bg-teal-900 text-white rounded-xl p-5 sm:p-7 space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-xl sm:text-2xl font-bold">{titulo}</h2>
        <p className="mt-1 text-sm sm:text-base text-teal-50 leading-relaxed">{texto}</p>
      </div>
      {acao && (
        <button
          type="button"
          onClick={acao.aoClicar}
          className="min-h-11 px-6 text-base font-semibold text-teal-900 bg-white hover:bg-teal-50 rounded-lg shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {acao.rotulo}
        </button>
      )}
    </div>
  </section>
);

/** O que falta para o ano começar a valer: escolher as prioridades ou terminar a implantação. */
export const Destaque: React.FC<{ onAbrirImplantacao: () => void }> = ({ onAbrirImplantacao }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const ano = anoImplantacao();

  // Com o primeiro resumo, as decisões passam para o placar.
  if (acompanhamento?.resumo) return null;
  if (leitura !== 'atualizada' || !implantacao) return null;
  if (implantacao.ativadaEm) {
    return (
      <Bloco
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
      titulo={`Termine de preparar ${ano}`}
      texto="As prioridades já foram escolhidas. Falta concluir as metas e as regras para a IA começar a acompanhar."
      acao={{ rotulo: 'Continuar', aoClicar: onAbrirImplantacao }}
    />
  ) : (
    <Bloco
      titulo={`Escolha as prioridades de ${ano}`}
      texto="São três passos: o que importa, as metas e as regras de cobrança. Depois, a IA acompanha e traz um resumo na data combinada."
      acao={{ rotulo: 'Começar', aoClicar: onAbrirImplantacao }}
    />
  );
};
