import React, { useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  anoImplantacao,
  useImplantacao,
} from '../../data/implantacaoStore';
import type { CandidataPrioridade, PrioridadeImplantacao } from '../../services/metasApi';
import { TOTAL_PRIORIDADES, cincoPiores, tituloDosPiores } from '../../utils/assuntosDaPrefeita';
import { numerosDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { NumeroRotulado } from '../dados/NumeroRotulado';
import { ImpactoNoCidadao } from '../implantacao/ImpactoNoCidadao';
import { Placar } from './Placar';
import { ReguaCidades } from './ReguaCidades';
import { TituloDaParte } from './TituloDaParte';
import { CARTAO, LINK, TITULO } from './estilos';

const PEDIR_A_IA =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border-2 border-petroleo px-4 text-sm font-semibold text-petroleo hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo max-sm:w-full';
const SELO = 'inline-block px-2.5 py-1 text-xs font-semibold rounded-md border';
const LISTA = 'divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white';

const Ponto: React.FC<{
  tema: CandidataPrioridade;
  /** Lugar entre os cinco piores. null: veio da sugestão da IA ou da escolha da prefeita. */
  ordem: number | null;
  comSugestao?: boolean;
  /** Em que pé está a meta, quando o assunto já é prioridade. */
  situacao?: PrioridadeImplantacao['situacao'];
}> = ({ tema, ordem, comSugestao = false, situacao }) => {
  const { posicao, total } = posicaoDoTema(tema);
  const numeros = numerosDoTema(tema);
  const atras = posicao !== null && total !== null && posicao > Math.ceil(total / 2);
  const ano = numeros?.ano ?? 'ano não informado';
  return (
    <li
      className={`grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-l-4 p-4 sm:p-5 xl:grid-cols-[2rem_minmax(0,1fr)_8rem_10rem_11rem] xl:items-center ${
        situacao ? 'border-l-amber-500 bg-amber-50' : 'border-l-transparent'
      }`}
    >
      <span className="text-2xl leading-7 font-extrabold text-slate-300 tabular-nums" aria-hidden="true">
        {ordem ??
          (situacao ? (
            <Star className="h-6 w-6 fill-current text-amber-500" />
          ) : (
            <Sparkles className="h-6 w-6 text-petroleo" />
          ))}
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-base font-bold text-marinho">{tema.nome}</h3>
          {situacao && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-bold text-amber-950">
              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
              Prioridade
            </span>
          )}
        </div>
        <div className="mb-2 space-y-0.5 text-xs leading-relaxed text-slate-600">
          <ImpactoNoCidadao nota={tema.nota} antes={`${tema.pastaSigla} · `} />
          {numeros?.medida && <p>{numeros.medida}</p>}
        </div>
        <p className="flex flex-wrap gap-1">
          {numeros && <EtiquetaOrigem origem="publicos" borda />}
          {tema.nota?.classe && <EtiquetaOrigem origem="hipotese" borda />}
        </p>
        {situacao && (
          <p className={`${SELO} mt-2 ${COR_SITUACAO[situacao]}`}>Meta: {ROTULO_SITUACAO[situacao].toLowerCase()}</p>
        )}
        {comSugestao && (
          <p className="mt-2 text-sm font-semibold text-petroleo">
            {tema.sugerida ? 'A IA sugere como prioridade' : 'A IA não sugere agora'}
          </p>
        )}
      </div>
      <div className="col-start-2 grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:grid-cols-[1fr_1fr_1.4fr] xl:contents">
        <NumeroRotulado
          rotulo={numeros ? `Joinville · ${ano}` : 'Joinville'}
          valor={numeros?.valor ?? null}
          unidade={numeros?.unidade ?? null}
          className={`text-2xl font-extrabold ${atras ? 'text-rose-700' : 'text-marinho'}`}
        />
        <NumeroRotulado
          rotulo={numeros?.meio != null ? `Cidade do meio · ${ano}` : 'Cidade do meio'}
          valor={numeros?.meio ?? null}
          unidade={numeros?.unidade === '%' ? '%' : null}
          motivo={posicao !== null ? 'Só há a posição' : undefined}
          className="text-lg font-bold text-marinho"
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

/**
 * Os cinco piores, antes e depois da escolha: a prefeita segue vendo o problema ao lado do que escolheu.
 * A sugestão da IA só aparece antes da escolha, e quando ela pede.
 */
const PontosPrincipais: React.FC<{
  candidatas: CandidataPrioridade[];
  prioridades: PrioridadeImplantacao[];
  onAbrir: () => void;
}> = ({ candidatas, prioridades, onAbrir }) => {
  const [pediuSugestao, setPediuSugestao] = useState(false);
  const escolheu = prioridades.length > 0;
  const comSugestao = pediuSugestao && !escolheu;
  const principais = cincoPiores(candidatas);
  const situacaoDe = (id: string) => prioridades.find((p) => p.id === id)?.situacao;
  const foraDosCinco = candidatas.filter((c) => situacaoDe(c.id) && !principais.includes(c));
  const outras = candidatas.filter((c) => c.sugerida && !principais.includes(c));
  return (
    <section className="space-y-4">
      <TituloDaParte
        titulo={tituloDosPiores(principais.length)}
        subtitulo="Comparação com cidades do mesmo porte, no que a Prefeitura controla."
      >
        {escolheu && (
          <>
            <p className="text-sm font-semibold text-marinho">
              {prioridades.length} de {TOTAL_PRIORIDADES} prioridades escolhidas
            </p>
            <button type="button" onClick={onAbrir} className={LINK}>
              Rever as escolhas
            </button>
          </>
        )}
      </TituloDaParte>
      <ul className={LISTA}>
        {principais.map((tema, i) => (
          <Ponto
            key={tema.id}
            tema={tema}
            ordem={i + 1}
            comSugestao={comSugestao}
            situacao={situacaoDe(tema.id)}
          />
        ))}
        {comSugestao && outras.map((tema) => <Ponto key={tema.id} tema={tema} ordem={null} comSugestao />)}
      </ul>
      {foraDosCinco.length > 0 && (
        <>
          <h3 className="text-base font-bold text-marinho">Outras prioridades escolhidas</h3>
          <ul className={LISTA}>
            {foraDosCinco.map((tema) => (
              <Ponto key={tema.id} tema={tema} ordem={null} situacao={situacaoDe(tema.id)} />
            ))}
          </ul>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-2xl text-xs leading-relaxed text-slate-600">
          Na régua, laranja é Joinville e verde é a cidade do meio. “Hipótese” é o impacto para o cidadão,
          ainda sem pesquisa que o confirme.
        </p>
        {!escolheu && (
          <button
            type="button"
            aria-pressed={comSugestao}
            onClick={() => setPediuSugestao((v) => !v)}
            className={PEDIR_A_IA}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {comSugestao ? 'Esconder a sugestão da IA' : 'Ver a sugestão da IA'}
          </button>
        )}
      </div>
    </section>
  );
};

/** Uma lista só: os cinco piores, com o que foi escolhido, ou, com o acompanhamento, o placar. */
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

  return (
    <PontosPrincipais
      candidatas={implantacao.candidatas}
      prioridades={implantacao.prioridades}
      onAbrir={onAbrir}
    />
  );
};
