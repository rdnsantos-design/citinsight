import React, { useState } from 'react';
import { Check, Minus, Users } from 'lucide-react';
import type { CandidataPrioridade, RespostaAssunto } from '../../services/metasApi';
import { foraDoDestaque } from '../../utils/assuntosDaPrefeita';
import { fraseDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { SimboloDoTema } from '../prefeita/SimboloDoTema';
import { SIGLA } from '../prefeita/estilos';
import { ImpactoNoCidadao } from './ImpactoNoCidadao';
import { SugestaoDaIa } from './SugestaoDaIa';
import { PRINCIPAL, SECUNDARIO } from './comum';
import { DetalheAvisos, formatarNota } from './dadosDoTema';

export type Resposta = 'SIM' | RespostaAssunto;

export const RESPOSTA: Record<Resposta, { rotulo: string; Icone: typeof Check; cor: string }> = {
  SIM: { rotulo: 'É prioridade', Icone: Check, cor: 'text-teal-800' },
  NAO: { rotulo: 'Não agora', Icone: Minus, cor: 'text-slate-600' },
  COLEGIADO: { rotulo: 'Para o colegiado', Icone: Users, cor: 'text-amber-900' },
};

/** "Não agora" ou "Para o colegiado". A prioridade já aparece no botão. */
export const Marca: React.FC<{ resposta?: Resposta }> = ({ resposta }) => {
  if (!resposta || resposta === 'SIM') return null;
  const { rotulo, Icone, cor } = RESPOSTA[resposta];
  return (
    <p className={`flex items-center gap-1.5 text-sm font-semibold ${cor}`}>
      <Icone className="w-4 h-4" aria-hidden="true" />
      {rotulo}
    </p>
  );
};

export const Botoes: React.FC<{
  tema: CandidataPrioridade;
  escolhido: boolean;
  cheio: boolean;
  aberto: boolean;
  onResponder: (resposta: Resposta | null) => void;
  onAbrir: () => void;
}> = ({ tema, escolhido, cheio, aberto, onResponder, onAbrir }) => (
  <>
    <button
      type="button"
      aria-pressed={escolhido}
      aria-label={`É prioridade: ${tema.nome}`}
      disabled={!escolhido && (cheio || tema.congelado)}
      onClick={() => onResponder(escolhido ? null : 'SIM')}
      className={`${escolhido ? PRINCIPAL : SECUNDARIO} flex-1 gap-1.5`}
    >
      {escolhido && <Check className="w-4 h-4" aria-hidden="true" />}É prioridade
    </button>
    <button
      type="button"
      aria-expanded={aberto}
      aria-label={`${aberto ? 'Fechar' : 'Ver mais'}: ${tema.nome}`}
      onClick={onAbrir}
      className="flex-1 min-h-11 px-3 text-sm font-semibold text-teal-800 hover:underline rounded-lg"
    >
      {aberto ? 'Fechar' : 'Ver mais'}
    </button>
  </>
);

export const Detalhes: React.FC<{
  tema: CandidataPrioridade;
  ciclo: string;
  resposta?: Resposta;
  onResponder: (resposta: Resposta | null) => void;
}> = ({ tema, ciclo, resposta, onResponder }) => {
  const { nota } = tema;
  const parte = (v: number | null) => (v === null ? 'sem dado' : `${Math.round(v)} de 100`);
  const marcar = (r: RespostaAssunto) => onResponder(resposta === r ? null : r);
  return (
    <div className="border-t border-slate-200 pt-4 space-y-3 text-sm text-slate-700 leading-relaxed">
      <DetalheAvisos tema={tema} />
      {nota && (
        <p>
          <strong className="text-slate-900">
            Nota de prioridade: {nota.valor === null ? 'falta dado' : formatarNota(nota.valor)}.
          </strong>{' '}
          Distância das outras cidades, {parte(nota.distancia)}. Impacto para o cidadão,{' '}
          {parte(nota.importancia)}. Peso nos índices, {parte(nota.peso)}.
          {!!nota.falta?.length && ` Falta: ${nota.falta.join('; ')}.`}
        </p>
      )}
      {tema.motivo && <p>{tema.motivo}</p>}
      {nota?.observacao && <p>{nota.observacao}</p>}
      {nota?.municipal && nota.competencia === 'Compartilhada' && (
        <p>O resultado depende também de outros órgãos.</p>
      )}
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

/** Um assunto: onde Joinville está, o impacto para o cidadão e a decisão. */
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
  const frase = fraseDoTema(tema);
  const escolhido = resposta === 'SIM';
  const ressalva = tema.congelado ? null : foraDoDestaque(tema);
  return (
    <li className={`px-5 py-5 space-y-4 ${escolhido ? 'bg-teal-50/60' : ''}`}>
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex-1 min-w-0 flex items-start gap-3.5">
          <span className="shrink-0 grid place-items-center w-10 h-10 rounded-xl bg-teal-50 text-teal-800">
            <SimboloDoTema nome={tema.nome} pastaSigla={tema.pastaSigla} />
          </span>
          <div className="flex-1 min-w-0 space-y-1.5">
            <h3 className="text-base font-semibold leading-snug text-slate-900">
              {tema.nome} <span className={SIGLA}>{tema.pastaSigla}</span>
            </h3>
            {posicao !== null && total !== null ? (
              <p className="text-sm text-slate-700">
                <strong
                  className={`text-lg font-bold tabular-nums ${
                    posicao > total / 2 ? 'text-orange-700' : 'text-teal-800'
                  }`}
                >
                  {posicao}ª
                </strong> de{' '}
                {total} cidades do mesmo porte
              </p>
            ) : (
              <p className="text-sm text-slate-600">Sem comparação com outras cidades</p>
            )}
            <p className="text-sm text-slate-700 leading-relaxed">
              {frase ?? 'Ainda não há número de Joinville.'}
            </p>
            <ImpactoNoCidadao nota={tema.nota} />
            {ressalva && <p className="text-sm font-semibold text-amber-900">{ressalva}.</p>}
            <span className="flex flex-wrap gap-1.5">
              <SeloDesatualizado chave={tema.id} />
              <AcoesCongeladas chave={tema.id} />
            </span>
            <Marca resposta={resposta} />
          </div>
        </div>
        <div className="flex sm:flex-col gap-2 shrink-0 sm:w-40">
          <Botoes
            tema={tema}
            escolhido={escolhido}
            cheio={cheio}
            aberto={aberto}
            onResponder={onResponder}
            onAbrir={() => setAberto((v) => !v)}
          />
        </div>
      </div>
      {aberto && <Detalhes tema={tema} ciclo={ciclo} resposta={resposta} onResponder={onResponder} />}
    </li>
  );
};
