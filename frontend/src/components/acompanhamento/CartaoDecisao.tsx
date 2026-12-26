import React, { useState } from 'react';
import { atualizarAcompanhamento, decidirCobranca } from '../../data/acompanhamentoStore';
import {
  encerrarCobranca,
  enviarMensagem,
  formatarDia,
  novoId,
  useCobrancas,
} from '../../data/cobrancasStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import type { CobrancaIA } from '../../services/metasApi';
import { CLASSE_CAMPO } from '../cobrancas/FormularioCobranca';
import { ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { AnaliseDaResposta } from './AnaliseDaResposta';
import { AVISO_IA, MOTIVO_ESPERA } from './textos';

const BOTAO =
  'px-3 py-2 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg';
const PRINCIPAL =
  'px-3 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg';

function titulo(item: CobrancaIA, falou: boolean): string {
  if (item.motivo === 'AUTORIZAR') {
    return item.pendente?.envio === 'TERCEIRA'
      ? 'duas cobranças sem resposta'
      : 'a mensagem está pronta e espera o seu sim';
  }
  if (item.motivo === 'MEDIU') return 'a medição chegou e já está na meta';
  if (item.motivo === 'SEM_RESPOSTA') {
    return falou ? 'a Pasta não respondeu à sua mensagem no prazo' : `${item.cobrancas} cobranças sem resposta`;
  }
  return item.motivo === 'INCOMPLETA' ? 'a resposta ficou incompleta' : 'a Pasta respondeu';
}

/** Uma cobrança que chegou à prefeita, com o que ela pode decidir. */
export const CartaoDecisao: React.FC<{
  item: CobrancaIA;
  onSelectPasta?: (sigla: string) => void;
}> = ({ item, onSelectPasta }) => {
  const { podeEditar } = useEstadoMetas();
  const cobranca = useCobrancas().cobrancas.find((c) => c.id === item.chave);
  const [escrevendo, setEscrevendo] = useState(false);
  const [idMensagem] = useState(novoId);
  const [texto, setTexto] = useState('');
  const [responderAte, setResponderAte] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const executar = async (acao: () => Promise<void>) => {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setOcupado(false);
    }
  };

  const { pendente } = item;
  const analise = item.analises.at(-1);
  const resposta = cobranca?.mensagens.find((m) => m.id === analise?.mensagemId);

  const escrever = () => {
    setTexto(analise?.perguntas.join('\n') ?? '');
    setEscrevendo(true);
  };

  return (
    <article className="rounded-lg border border-slate-200 p-4 space-y-3">
      <div>
        <h3 className="text-base font-semibold text-slate-900">
          <button
            type="button"
            onClick={() => onSelectPasta?.(item.pastaSigla)}
            className="mr-2 font-mono text-xs font-bold text-teal-800 hover:underline"
          >
            {item.pastaSigla}
          </button>
          {item.nome}: {titulo(item, cobranca?.mensagens.some((m) => m.autor === 'PREFEITA') ?? false)}
        </h3>
        <p className="mt-1 text-sm text-slate-700">
          {pendente
            ? pendente.casos.map((c) => MOTIVO_ESPERA[c]).join(' ')
            : (analise?.resumo ?? item.assunto)}
        </p>
      </div>

      {pendente && (
        <details>
          <summary className="text-sm font-semibold text-teal-800 cursor-pointer">
            Ler a mensagem antes de decidir
          </summary>
          <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800">
            <p className="font-semibold">IA do CitInsight, em nome da prefeita</p>
            <p className="mt-0.5 whitespace-pre-wrap">{pendente.texto}</p>
            <p className="mt-1.5 text-[11px] text-slate-600">{AVISO_IA}</p>
          </div>
        </details>
      )}
      {analise && (
        <details>
          <summary className="text-sm font-semibold text-teal-800 cursor-pointer">
            Ver a resposta da Pasta e a conferência
          </summary>
          <div className="mt-2 space-y-2">
            {resposta && (
              <p className="rounded-lg border border-teal-200 bg-teal-50/50 px-3 py-2 text-xs text-slate-800 whitespace-pre-wrap">
                <span className="block font-semibold text-slate-700">
                  Pasta {item.pastaSigla}, {formatarDia(resposta.criadaEm)}
                </span>
                {resposta.texto}
              </p>
            )}
            <AnaliseDaResposta analise={analise} papel="PREFEITA" />
          </div>
        </details>
      )}
      {analise && analise.perguntas.length > 0 && !escrevendo && (
        <div className="text-sm text-slate-800">
          <p className="font-semibold">Vale perguntar</p>
          <ul className="list-disc pl-5">
            {analise.perguntas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {escrevendo ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executar(async () => {
              await enviarMensagem(item.chave, {
                id: idMensagem,
                autor: 'PREFEITA',
                texto: texto.trim(),
                responderAte: responderAte || null,
              });
              await atualizarAcompanhamento();
            });
          }}
          className="space-y-2"
        >
          <p className="text-xs text-slate-600">
            Esta mensagem sai como sua. Depois dela, a IA não envia mais nada neste assunto e só confere
            as respostas.
          </p>
          <textarea
            required
            autoFocus
            rows={4}
            maxLength={2000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            aria-label="Mensagem da prefeita"
            className={CLASSE_CAMPO}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              Responder até
              <input
                type="date"
                value={responderAte}
                onChange={(e) => setResponderAte(e.target.value)}
                className="px-2 py-1.5 border border-slate-300 rounded-lg"
              />
            </label>
            <button type="submit" disabled={!texto.trim() || ocupado} className={PRINCIPAL}>
              {ocupado ? 'Enviando…' : 'Enviar'}
            </button>
            <button type="button" onClick={() => setEscrevendo(false)} className={BOTAO}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        podeEditar && (
          <div className="flex flex-wrap gap-2">
            {pendente ? (
              <>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void executar(() => decidirCobranca(item.chave, 'AUTORIZAR'))}
                  className={PRINCIPAL}
                >
                  {pendente.envio === 'TERCEIRA' ? 'Autorizar a terceira cobrança' : 'Autorizar o envio'}
                </button>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void executar(() => decidirCobranca(item.chave, 'DISPENSAR'))}
                  className={BOTAO}
                >
                  Não enviar
                </button>
              </>
            ) : (
              <>
                {item.motivo !== 'SEM_RESPOSTA' && (
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() =>
                      void executar(async () => {
                        await encerrarCobranca(item.chave);
                        await atualizarAcompanhamento();
                      })
                    }
                    className={BOTAO}
                  >
                    Aceitar e encerrar
                  </button>
                )}
                <button type="button" disabled={ocupado} onClick={escrever} className={BOTAO}>
                  Cobrar de novo, eu mesma
                </button>
              </>
            )}
            {cobranca && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void executar(() => decidirCobranca(item.chave, 'COLEGIADO'))}
                className={BOTAO}
              >
                Levar ao colegiado
              </button>
            )}
          </div>
        )
      )}
      <ErroAoSalvarMeta mensagem={erro} />
    </article>
  );
};
