import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { SemDado } from '../dados/SemDado';
import { CARTAO, TITULO } from '../prefeita/estilos';

/**
 * Peças das jornadas abertas etapa por etapa (exame de laboratório e abordagem social). A ordem das etapas é
 * hipótese, e medida proposta não tem valor.
 */
export type SituacaoDaEtapa = 'numero' | 'regra' | 'carta' | 'fora_da_carta' | 'fora';

export interface EtapaDaJornada {
  id: string;
  nome: string;
  situacao: SituacaoDaEtapa;
  sabemos: string;
  servico: string | null;
  /** O que se propõe medir. Nenhuma tem número ainda. */
  medidas: string[];
}

export interface Pergunta {
  id: string;
  quem: string[];
  texto: string;
  /** As que destravam mais coisa, na escolha nossa. */
  primeira: boolean;
}

const LINK = 'text-teal-800 underline';
const RESUMO = `min-h-11 cursor-pointer content-center text-sm lg:min-h-8 ${LINK}`;

const SITUACAO: Record<SituacaoDaEtapa, string> = {
  numero: 'Tem número',
  regra: 'Tem regra escrita, sem número',
  carta: 'Está na Carta, sem número',
  fora_da_carta: 'Não está na Carta',
  fora: 'Fora deste serviço',
};

export const VoltarAsJornadas: React.FC = () => (
  <LinkInterno
    para={{ secao: 'cidadao', aba: 'jornadas' }}
    className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800"
  >
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    Jornadas
  </LinkInterno>
);

export const Secao: React.FC<{ id: string; titulo: string; texto: string; children: React.ReactNode }> = ({
  id,
  titulo,
  texto,
  children,
}) => (
  <section className="space-y-4" aria-labelledby={id}>
    <div>
      <h2 id={id} className={TITULO}>
        {titulo}
      </h2>
      <p className="mt-0.5 max-w-3xl text-sm text-slate-600">{texto}</p>
    </div>
    {children}
  </section>
);

const Etapa: React.FC<{ etapa: EtapaDaJornada; ordem: number }> = ({ etapa: e, ordem }) => (
  <li className="py-5 first:pt-0 last:pb-0 lg:grid lg:grid-cols-[18rem_1fr] lg:gap-6">
    <div className="flex gap-3">
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          e.situacao === 'numero' ? 'bg-marinho text-white' : 'border border-slate-300 text-slate-700'
        }`}
      >
        {ordem}
      </span>
      <div>
        <h3 className="text-base font-bold text-slate-900">{e.nome}</h3>
        <p className="text-sm text-slate-600">{SITUACAO[e.situacao]}</p>
      </div>
    </div>
    <div className="mt-2 space-y-3 pl-11 text-sm text-slate-700 lg:mt-0 lg:pl-0">
      <p className="max-w-3xl text-base text-slate-900">{e.sabemos}</p>
      {e.medidas.length > 0 && (
        <ul className="space-y-1.5">
          {e.medidas.map((medida) => (
            <li key={medida} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Falta medir: {medida}</span>
              <SemDado />
            </li>
          ))}
        </ul>
      )}
    </div>
  </li>
);

export const EtapasDaJornada: React.FC<{ etapas: EtapaDaJornada[]; texto: string }> = ({ etapas, texto }) => (
  <section className="space-y-4" aria-labelledby="etapas">
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="etapas" className={TITULO}>
          As {etapas.length} etapas
        </h2>
        <EtiquetaOrigem origem="hipotese" />
      </div>
      <p className="mt-0.5 max-w-3xl text-sm text-slate-600">{texto}</p>
    </div>
    <ol className={`${CARTAO} divide-y divide-slate-200`}>
      {etapas.map((e, i) => (
        <Etapa key={e.id} etapa={e} ordem={i + 1} />
      ))}
    </ol>
  </section>
);

export const CuidadosDaConta: React.FC<{ regras: string[] }> = ({ regras }) => (
  <Secao id="cuidados" titulo="Para não errar a conta" texto="Vale para quando os números chegarem.">
    <ul className={`${CARTAO} list-disc space-y-2 pl-10 text-sm text-slate-700 sm:pl-11`}>
      {regras.map((regra) => (
        <li key={regra}>{regra}</li>
      ))}
    </ul>
  </Secao>
);

export const ListaDePerguntas: React.FC<{ perguntas: Pergunta[] }> = ({ perguntas }) => (
  <ul className="divide-y divide-slate-100">
    {perguntas.map((p) => (
      <li key={p.id} className="py-2.5 text-sm">
        <p className="text-slate-900">{p.texto}</p>
        <p className="text-slate-600">Quem pode responder: {p.quem.join(' e ')}</p>
      </li>
    ))}
  </ul>
);

export const PerguntasDaJornada: React.FC<{ perguntas: Pergunta[]; condicoes: string[] }> = ({
  perguntas,
  condicoes,
}) => {
  const primeiras = perguntas.filter((p) => p.primeira);
  const outras = perguntas.filter((p) => !p.primeira);
  return (
    <Secao
      id="perguntas"
      titulo="O que falta perguntar"
      texto={`São ${perguntas.length} perguntas preparadas, e nenhuma foi enviada. Estas ${primeiras.length} vêm primeiro, porque abrem caminho para as outras.`}
    >
      <div className={CARTAO}>
        <ListaDePerguntas perguntas={primeiras} />
        <details className="mt-2">
          <summary className={RESUMO}>Ver as outras {outras.length}</summary>
          <ListaDePerguntas perguntas={outras} />
        </details>
        <details>
          <summary className={RESUMO}>Ver o que precisa estar certo antes de um número entrar</summary>
          <ol className="mt-1 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
            {condicoes.map((condicao) => (
              <li key={condicao}>{condicao}</li>
            ))}
          </ol>
          <p className="mt-2 text-sm text-slate-600">Nenhuma foi cumprida ainda.</p>
        </details>
      </div>
    </Secao>
  );
};
