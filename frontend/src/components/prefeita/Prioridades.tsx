import React, { useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  anoImplantacao,
  useImplantacao,
} from '../../data/implantacaoStore';
import type { CandidataPrioridade } from '../../services/metasApi';
import { cincoPiores } from '../../utils/assuntosDaPrefeita';
import { numerosDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { SemDado } from '../dados/SemDado';
import { ImpactoNoCidadao } from '../implantacao/ImpactoNoCidadao';
import { comUnidade } from '../metas/CamposMeta';
import { Placar } from './Placar';
import { ReguaCidades } from './ReguaCidades';
import { TituloDaParte } from './TituloDaParte';
import { CARTAO, LINK, SIGLA, TITULO } from './estilos';

const PEDIR_A_IA =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-petroleo px-4 text-sm font-semibold text-petroleo hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo max-sm:w-full';
const SELO = 'inline-block px-2.5 py-1 text-xs font-semibold rounded-md border text-center';
const LISTA = 'divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white';

/** Unidade longa vai embaixo do número, para o número caber na coluna. */
const Numero: React.FC<{
  rotulo: string;
  valor: number | null;
  unidade: string | null;
  motivo?: string;
  className: string;
}> = ({ rotulo, valor, unidade, motivo, className }) => (
  <div className="min-w-0">
    <p className="text-xs text-slate-600">{rotulo}</p>
    {valor === null ? (
      <SemDado motivo={motivo} className="mt-1" />
    ) : (
      <>
        <p className={`tabular-nums ${className}`}>{comUnidade(valor, unidade === '%' ? '%' : null)}</p>
        {unidade && unidade !== '%' && <p className="text-xs leading-snug text-slate-600">{unidade}</p>}
      </>
    )}
  </div>
);

const Ponto: React.FC<{
  tema: CandidataPrioridade;
  /** Lugar entre os cinco piores. null: veio da sugestão da IA. */
  ordem: number | null;
  comSugestao: boolean;
}> = ({ tema, ordem, comSugestao }) => {
  const { posicao, total } = posicaoDoTema(tema);
  const numeros = numerosDoTema(tema);
  const atras = posicao !== null && total !== null && posicao > Math.ceil(total / 2);
  const ano = numeros?.ano ?? 'ano não informado';
  return (
    <li className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 gap-y-4 p-4 sm:p-5 xl:grid-cols-[1.5rem_minmax(0,1fr)_8.5rem_8.5rem_11rem] xl:items-center xl:gap-x-6">
      <span className="text-2xl leading-7 font-bold text-slate-400 tabular-nums xl:self-center" aria-hidden="true">
        {ordem ?? <Sparkles className="h-6 w-6 text-petroleo" />}
      </span>
      <div className="min-w-0 space-y-1.5">
        <p className="text-base font-semibold text-marinho leading-snug">
          {tema.nome} <span className={SIGLA}>{tema.pastaSigla}</span>
        </p>
        {numeros?.medida && <p className="text-sm leading-relaxed text-slate-600">{numeros.medida}</p>}
        <ImpactoNoCidadao nota={tema.nota} />
        <p className="flex flex-wrap gap-1.5">
          {numeros && <EtiquetaOrigem origem="publicos" />}
          {tema.nota?.classe && <EtiquetaOrigem origem="hipotese" />}
        </p>
        {comSugestao && (
          <p className="text-sm font-semibold text-petroleo">
            {tema.sugerida ? 'A IA sugere como prioridade' : 'A IA não sugere agora'}
          </p>
        )}
      </div>
      <div className="col-start-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 sm:grid-cols-[1fr_1fr_1.4fr] xl:contents">
        <Numero
          rotulo={numeros ? `Joinville · ${ano}` : 'Joinville'}
          valor={numeros?.valor ?? null}
          unidade={numeros?.unidade ?? null}
          className={`text-2xl font-bold ${atras ? 'text-rose-700' : 'text-marinho'}`}
        />
        <Numero
          rotulo={numeros?.meio != null ? `Cidade do meio · ${ano}` : 'Cidade do meio'}
          valor={numeros?.meio ?? null}
          unidade={numeros?.unidade === '%' ? '%' : null}
          motivo={posicao !== null ? 'Só há a posição' : undefined}
          className="text-xl leading-8 font-semibold text-marinho"
        />
        {posicao !== null && total !== null && (
          <div className="col-span-2 sm:col-span-1">
            <p className="text-sm text-slate-600 tabular-nums">
              <strong className="text-lg font-bold text-marinho">{posicao}ª</strong> de {total} cidades
            </p>
            <ReguaCidades posicao={posicao} total={total} />
          </div>
        )}
      </div>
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
    <section className="space-y-3">
      <TituloDaParte
        titulo="Os cinco piores"
        subtitulo="Onde Joinville está mais atrás das cidades do mesmo porte, no que a Prefeitura controla"
      >
        <button type="button" onClick={onAbrir} className={LINK}>
          Ver todos e escolher
        </button>
      </TituloDaParte>
      <ul className={LISTA}>
        {principais.map((tema, i) => (
          <Ponto key={tema.id} tema={tema} ordem={i + 1} comSugestao={comSugestao} />
        ))}
        {comSugestao && outras.map((tema) => <Ponto key={tema.id} tema={tema} ordem={null} comSugestao />)}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-2xl text-xs leading-relaxed text-slate-600">
          Na régua, laranja é Joinville e verde é a cidade do meio. “Hipótese” é o impacto para o cidadão,
          ainda sem pesquisa que o confirme.
        </p>
        <button
          type="button"
          aria-pressed={comSugestao}
          onClick={() => setComSugestao((v) => !v)}
          className={PEDIR_A_IA}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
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
      <section className="space-y-3">
        <TituloDaParte titulo={`Suas prioridades de ${ano}`}>
          <button type="button" onClick={onAbrir} className={LINK}>
            Rever as escolhas
          </button>
        </TituloDaParte>
        <ul className={LISTA}>
          {prioridades.map((p) => {
            const tema = candidatas.find((c) => c.id === p.id);
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-l-amber-500 bg-amber-50 px-4 py-4 sm:px-5">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-marinho">
                  {tema?.nome ?? p.id} <span className={SIGLA}>{tema?.pastaSigla}</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950">
                    <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                    Prioridade
                  </span>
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
