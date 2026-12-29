import React, { useState } from 'react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  anoImplantacao,
  useImplantacao,
} from '../../data/implantacaoStore';
import type { CandidataPrioridade } from '../../services/metasApi';
import { cincoPiores } from '../../utils/assuntosDaPrefeita';
import { fraseDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { BOTAO_IA } from '../implantacao/comum';
import { ImpactoNoCidadao } from '../implantacao/ImpactoNoCidadao';
import { Placar } from './Placar';
import { ReguaCidades } from './ReguaCidades';
import { SimboloDoTema } from './SimboloDoTema';
import { CARTAO, LINK, SIGLA, TITULO } from './estilos';

const SELO = 'inline-block px-2.5 py-1 text-xs font-semibold rounded-md border text-center';

const Cabecalho: React.FC<{ titulo: string; subtitulo?: string; acao: string; aoClicar: () => void }> = ({
  titulo,
  subtitulo,
  acao,
  aoClicar,
}) => (
  <div>
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className={TITULO}>{titulo}</h2>
      <button type="button" onClick={aoClicar} className={LINK}>
        {acao}
      </button>
    </div>
    {subtitulo && <p className="mt-0.5 text-sm text-slate-600">{subtitulo}</p>}
  </div>
);

const Ponto: React.FC<{ tema: CandidataPrioridade; comSugestao: boolean }> = ({ tema, comSugestao }) => {
  const { posicao, total } = posicaoDoTema(tema);
  const frase = fraseDoTema(tema);
  return (
    <li className="py-4 grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3.5 gap-y-2">
      <span className="grid place-items-center w-11 h-11 rounded-xl bg-teal-50 text-teal-800">
        <SimboloDoTema nome={tema.nome} pastaSigla={tema.pastaSigla} />
      </span>
      <div className="min-w-0">
        <p className="text-base font-semibold text-slate-900 leading-snug">
          {tema.nome} <span className={SIGLA}>{tema.pastaSigla}</span>
        </p>
        {frase && <p className="mt-0.5 mb-1 text-sm text-slate-600 leading-relaxed">{frase}</p>}
        <ImpactoNoCidadao nota={tema.nota} />
        {comSugestao && (
          <p className="mt-1 text-sm font-semibold text-violet-900">
            {tema.sugerida ? 'A IA sugere como prioridade' : 'A IA não sugere agora'}
          </p>
        )}
      </div>
      {posicao !== null && total !== null && (
        <div className="col-start-2 grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3">
          <ReguaCidades posicao={posicao} total={total} />
          <p className="text-sm text-slate-600 tabular-nums">
            <strong className="text-lg font-bold text-slate-900">{posicao}ª</strong> de {total}
          </p>
        </div>
      )}
    </li>
  );
};

/** Antes da escolha: os fatos primeiro. A sugestão da IA só aparece quando a prefeita pede. */
const PontosPrincipais: React.FC<{ candidatas: CandidataPrioridade[]; onAbrir: () => void }> = ({
  candidatas,
  onAbrir,
}) => {
  const [comSugestao, setComSugestao] = useState(false);
  const principais = cincoPiores(candidatas);
  const outras = candidatas.filter((c) => c.sugerida && !principais.includes(c));
  return (
    <section className={`${CARTAO} space-y-3`}>
      <Cabecalho
        titulo="Os cinco piores"
        subtitulo="Onde Joinville está mais atrás das cidades do mesmo porte, no que a Prefeitura controla"
        acao="Ver todos e escolher"
        aoClicar={onAbrir}
      />
      <ul className="divide-y divide-slate-200 border-t border-slate-200">
        {[...principais, ...(comSugestao ? outras : [])].map((tema) => (
          <Ponto key={tema.id} tema={tema} comSugestao={comSugestao} />
        ))}
      </ul>
      <div className="border-t border-slate-200 pt-4">
        <button
          type="button"
          aria-pressed={comSugestao}
          onClick={() => setComSugestao((v) => !v)}
          className={BOTAO_IA}
        >
          {comSugestao ? 'Esconder a sugestão da IA' : 'Ver a sugestão da IA'}
        </button>
      </div>
    </section>
  );
};

/** Uma lista só: os pontos principais, as escolhidas ou, com o acompanhamento, o placar delas. */
export const Prioridades: React.FC<{
  onAbrir: () => void;
  onSelectPasta?: (sigla: string) => void;
}> = ({ onAbrir, onSelectPasta }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const ano = anoImplantacao();

  if (acompanhamento?.resumo) {
    return (
      <Placar
        acompanhamento={acompanhamento}
        resumo={acompanhamento.resumo}
        implantacao={implantacao}
        onAbrir={onAbrir}
        onSelectPasta={onSelectPasta}
      />
    );
  }

  if (!implantacao) {
    return (
      <section className={CARTAO}>
        <h2 className={TITULO}>Prioridades de {ano}</h2>
        <p role="status" className="mt-1 text-sm text-slate-600">
          {leitura === 'carregando'
            ? 'Buscando as prioridades. Isso pode levar até um minuto.'
            : 'O servidor não respondeu. Atualize a página em um minuto.'}
        </p>
      </section>
    );
  }

  const { prioridades, candidatas } = implantacao;
  if (prioridades.length > 0) {
    return (
      <section className={`${CARTAO} space-y-3`}>
        <Cabecalho titulo={`Suas prioridades de ${ano}`} acao="Rever as escolhas" aoClicar={onAbrir} />
        <ul className="divide-y divide-slate-200 border-t border-slate-200">
          {prioridades.map((p) => {
            const tema = candidatas.find((c) => c.id === p.id);
            return (
              <li key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-semibold text-slate-900">
                  {tema?.nome ?? p.id} <span className={SIGLA}>{tema?.pastaSigla}</span>
                </span>
                <span className={`${SELO} ${COR_SITUACAO[p.situacao]}`}>{ROTULO_SITUACAO[p.situacao]}</span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  return <PontosPrincipais candidatas={candidatas} onAbrir={onAbrir} />;
};
