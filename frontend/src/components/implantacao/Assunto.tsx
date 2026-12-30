import React, { useState } from 'react';
import { Check, Minus, Users } from 'lucide-react';
import type { CandidataPrioridade, RespostaAssunto } from '../../services/metasApi';
import { foraDoDestaque } from '../../utils/assuntosDaPrefeita';
import { numerosDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { NumeroRotulado } from '../dados/NumeroRotulado';
import { ReguaCidades } from '../prefeita/ReguaCidades';
import { SugestaoDaIa } from './SugestaoDaIa';
import { TresCriterios } from './TresCriterios';
import { SECUNDARIO } from './comum';
import { DetalheAvisos, formatarNota } from './dadosDoTema';

export type Resposta = 'SIM' | RespostaAssunto;

export const RESPOSTA: Record<Resposta, { rotulo: string; Icone: typeof Check; cor: string }> = {
  SIM: { rotulo: 'É prioridade', Icone: Check, cor: 'text-teal-800' },
  NAO: { rotulo: 'Não agora', Icone: Minus, cor: 'text-slate-600' },
  COLEGIADO: { rotulo: 'Para o colegiado', Icone: Users, cor: 'text-amber-900' },
};

/** "Não agora" ou "Para o colegiado". A prioridade já aparece no botão. */
const Marca: React.FC<{ resposta?: Resposta }> = ({ resposta }) => {
  if (!resposta || resposta === 'SIM') return null;
  const { rotulo, Icone, cor } = RESPOSTA[resposta];
  return (
    <p className={`flex items-center gap-1.5 font-semibold ${cor}`}>
      <Icone className="w-4 h-4" aria-hidden="true" />
      {rotulo}
    </p>
  );
};

const Detalhes: React.FC<{
  tema: CandidataPrioridade;
  ciclo: string;
  resposta?: Resposta;
  onResponder: (resposta: Resposta | null) => void;
}> = ({ tema, ciclo, resposta, onResponder }) => {
  const { nota, autonomia } = tema;
  const parte = (v: number | null) => (v === null ? 'sem dado' : `${Math.round(v)} de 100`);
  const { posicao, total } = posicaoDoTema(tema);
  const marcar = (r: RespostaAssunto) => onResponder(resposta === r ? null : r);
  return (
    <div className="border-t border-slate-200 pt-4 space-y-3 text-sm text-slate-700 leading-relaxed">
      {posicao !== null && total !== null && (
        <div className="max-w-sm">
          <p>
            <strong className="text-slate-900">{posicao}ª</strong> de {total} cidades do mesmo porte, da melhor
            para a pior. Laranja é Joinville; verde, a cidade do meio.
          </p>
          <ReguaCidades posicao={posicao} total={total} />
        </div>
      )}
      <DetalheAvisos tema={tema} />
      {nota && (
        <p>
          <strong className="text-slate-900">
            Nota de prioridade: {nota.valor === null ? 'falta dado' : formatarNota(nota.valor)}.
          </strong>{' '}
          Distância das outras cidades, {parte(nota.distancia)}. Impacto para o cidadão,{' '}
          {parte(nota.importancia)}. Autonomia da Prefeitura, {parte(nota.autonomia ?? null)}.
          {!!nota.falta?.length && ` Falta: ${nota.falta.join('; ')}.`}
        </p>
      )}
      {nota && <p>Peso nos índices, fora da nota: {parte(nota.peso)}.</p>}
      {autonomia && (
        <p>
          Base da autonomia:{' '}
          {autonomia.base.url ? (
            <a
              href={autonomia.base.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-petroleo underline"
            >
              {autonomia.base.texto}
            </a>
          ) : (
            autonomia.base.texto
          )}
          . É leitura nossa, a confirmar com a Pasta.
        </p>
      )}
      {tema.motivo && <p>{tema.motivo}</p>}
      {nota?.observacao && <p>{nota.observacao}</p>}
      <p className="text-slate-600">Fonte: {tema.fonte}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          aria-pressed={resposta === 'NAO'}
          onClick={() => marcar('NAO')}
          className={SECUNDARIO}
        >
          Não agora
        </button>
        <button
          type="button"
          aria-pressed={resposta === 'COLEGIADO'}
          onClick={() => marcar('COLEGIADO')}
          className={SECUNDARIO}
        >
          Discutir no colegiado
        </button>
      </div>
      <SugestaoDaIa tema={tema} ciclo={ciclo} />
    </div>
  );
};

/** Um assunto: os números lado a lado e a escolha. Clicar em qualquer parte dos números marca. */
export const Assunto: React.FC<{
  tema: CandidataPrioridade;
  ciclo: string;
  resposta?: Resposta;
  /** As vagas acabaram: só dá para tirar. */
  cheio: boolean;
  onResponder: (resposta: Resposta | null) => void;
}> = ({ tema, ciclo, resposta, cheio, onResponder }) => {
  const [aberto, setAberto] = useState(false);
  const { posicao, total } = posicaoDoTema(tema);
  const comPosicao = posicao !== null && total !== null;
  const numeros = numerosDoTema(tema);
  const escolhido = resposta === 'SIM';
  const travado = !escolhido && (cheio || tema.congelado);
  const ressalva = tema.congelado ? null : foraDoDestaque(tema);
  return (
    <li
      className={`@container rounded-xl border-2 p-4 ${
        escolhido ? 'border-amber-500 bg-amber-50' : 'border-transparent bg-white'
      }`}
    >
      <label
        className={`grid grid-cols-[1.5rem_1fr_1fr] items-center gap-3 @xl:grid-cols-[1.5rem_1fr_7rem_8rem] ${
          travado ? 'opacity-60' : 'cursor-pointer'
        }`}
      >
        <input
          type="checkbox"
          checked={escolhido}
          disabled={travado}
          aria-label={`É prioridade: ${tema.nome}`}
          onChange={() => onResponder(escolhido ? null : 'SIM')}
          className="h-5 w-5 accent-amber-600"
        />
        <div className="col-span-2 min-w-0 @xl:col-span-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <h3 className="text-base font-bold text-marinho">{tema.nome}</h3>
            {escolhido && (
              <span className="rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-950">
                Prioridade
              </span>
            )}
          </div>
          <p className="mb-1 text-xs text-slate-600">
            Pasta {tema.pastaSigla} ·{' '}
            {comPosicao ? `${posicao}ª de ${total} cidades` : 'Sem comparação com outras cidades'}
          </p>
          <span className="flex flex-wrap gap-1">
            {numeros && <EtiquetaOrigem origem="publicos" />}
            {tema.nota?.classe && <EtiquetaOrigem origem="hipotese" />}
          </span>
        </div>
        <div className="col-start-2 @xl:col-start-3">
          <NumeroRotulado
            pequeno
            rotulo={numeros ? `Joinville · ${numeros.ano ?? 'ano não informado'}` : 'Joinville'}
            valor={numeros?.valor ?? null}
            unidade={numeros?.unidade ?? null}
            motivo="Ainda não há número de Joinville"
            className="text-lg font-extrabold text-marinho"
          />
        </div>
        <NumeroRotulado
          pequeno
          rotulo={numeros?.meio != null ? `Cidade do meio · ${numeros.ano ?? 'ano não informado'}` : 'Cidade do meio'}
          valor={numeros?.meio ?? null}
          unidade={numeros?.unidade === '%' ? '%' : null}
          motivo={comPosicao ? 'Só há a posição' : 'Sem cidades para comparar'}
          className="text-base font-bold text-marinho"
        />
      </label>
      <div className="mt-3 pl-9">
        <TresCriterios tema={tema} />
      </div>
      <div className="mt-2 flex flex-col items-start justify-between gap-x-4 pl-9 @md:flex-row @md:items-end">
        <div className="min-w-0 space-y-1 text-xs leading-relaxed text-slate-600">
          {numeros?.medida && <p>{numeros.medida}</p>}
          {ressalva && <p className="font-semibold text-amber-900">{ressalva}.</p>}
          <span className="flex flex-wrap gap-1.5 empty:hidden">
            <SeloDesatualizado chave={tema.id} />
            <AcoesCongeladas chave={tema.id} />
          </span>
          <Marca resposta={resposta} />
        </div>
        <button
          type="button"
          aria-expanded={aberto}
          aria-label={`${aberto ? 'Fechar' : 'Ver mais'}: ${tema.nome}`}
          onClick={() => setAberto((v) => !v)}
          className="shrink-0 rounded text-sm font-bold text-petroleo hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo"
        >
          {aberto ? 'Fechar' : 'Ver mais'}
        </button>
      </div>
      {aberto && (
        <div className="mt-4">
          <Detalhes tema={tema} ciclo={ciclo} resposta={resposta} onResponder={onResponder} />
        </div>
      )}
    </li>
  );
};
