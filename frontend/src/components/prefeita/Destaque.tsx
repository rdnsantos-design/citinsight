import React, { useState } from 'react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia, useCobrancas } from '../../data/cobrancasStore';
import { anoImplantacao, useImplantacao } from '../../data/implantacaoStore';
import type { CobrancaIA } from '../../services/metasApi';
import { CartaoDecisao } from '../acompanhamento/CartaoDecisao';
import { tituloDecisao } from '../acompanhamento/textos';
import { BOTAO_PRINCIPAL, SIGLA } from './estilos';

const POR_EXTENSO = ['', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove'];

function manchete(total: number): string {
  if (total === 0) return 'Nenhuma decisão espera por você';
  if (total === 1) return 'Uma decisão é sua';
  return `${POR_EXTENSO[total] ?? total} decisões são suas`;
}

const Bloco: React.FC<{
  titulo: string;
  texto: string;
  acao?: { rotulo: string; aoClicar: () => void };
  children?: React.ReactNode;
}> = ({ titulo, texto, acao, children }) => (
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
    {children}
  </section>
);

const Decisao: React.FC<{ item: CobrancaIA; onSelectPasta?: (sigla: string) => void }> = ({
  item,
  onSelectPasta,
}) => {
  const [aberta, setAberta] = useState(false);
  const conversa = useCobrancas().cobrancas.find((c) => c.id === item.chave);
  const falou = conversa?.mensagens.some((m) => m.autor === 'PREFEITA') ?? false;
  if (aberta) {
    return (
      <li className="bg-white rounded-lg text-slate-900">
        <CartaoDecisao item={item} onSelectPasta={onSelectPasta} />
      </li>
    );
  }
  return (
    <li className="bg-white rounded-lg p-4 text-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-base font-semibold">
          {item.nome} <span className={SIGLA}>{item.pastaSigla}</span>
        </p>
        <p className="text-sm text-slate-600 first-letter:uppercase">{tituloDecisao(item, falou)}.</p>
      </div>
      <button type="button" onClick={() => setAberta(true)} className={`${BOTAO_PRINCIPAL} shrink-0`}>
        Ver e decidir
      </button>
    </li>
  );
};

/** O que a prefeita precisa fazer agora: escolher as prioridades ou decidir o que a IA separou. */
export const Destaque: React.FC<{
  onAbrirImplantacao: () => void;
  onSelectPasta?: (sigla: string) => void;
}> = ({ onAbrirImplantacao, onSelectPasta }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const ano = anoImplantacao();

  if (acompanhamento?.resumo) {
    const { itens, resumo, proximoResumo } = acompanhamento;
    const esperando = itens.filter((i) => i.fase === 'PREFEITA');
    const decididas = resumo.decisoes.filter((chave) => !esperando.some((i) => i.chave === chave)).length;
    return (
      <Bloco
        titulo={manchete(esperando.length)}
        texto={`${
          decididas > 0 ? `${decididas === 1 ? 'Uma já foi resolvida' : `${decididas} já foram resolvidas`}. ` : ''
        }O próximo resumo da IA chega em ${formatarDia(proximoResumo)}, às 8h.`}
      >
        {esperando.length > 0 && (
          <ul className="space-y-3">
            {esperando.map((item) => (
              <Decisao key={item.chave} item={item} onSelectPasta={onSelectPasta} />
            ))}
          </ul>
        )}
      </Bloco>
    );
  }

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
