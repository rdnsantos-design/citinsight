import React, { useState } from 'react';
import { MessageSquareWarning, Plus } from 'lucide-react';
import {
  descreverSituacao,
  encerrarCobranca,
  enviarMensagem,
  excluirCobranca,
  formatarDia,
  novoId,
  useCobrancas,
} from '../../data/cobrancasStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import { atualizarAcompanhamento, useAcompanhamento } from '../../data/acompanhamentoStore';
import type { AutorCobranca, Cobranca } from '../../services/metasApi';
import { AnaliseDaResposta } from '../acompanhamento/AnaliseDaResposta';
import { AVISO_IA } from '../acompanhamento/textos';
import { ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { BOTAO as BOTAO_GRANDE, CARTAO } from '../prefeita/estilos';
import { CLASSE_CAMPO, FormularioCobranca } from './FormularioCobranca';

const BOTAO =
  'px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg';
const BOTAO_PRINCIPAL =
  'px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg';

function corSituacao(c: Cobranca): string {
  if (c.atrasada) return 'border-rose-200 bg-rose-50 text-rose-800';
  if (c.situacao === 'RESPONDIDA') return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (c.situacao === 'ENCERRADA') return 'border-slate-200 bg-slate-50 text-slate-600';
  return 'border-amber-200 bg-amber-50 text-amber-900';
}

const ItemCobranca: React.FC<{
  cobranca: Cobranca;
  papel: AutorCobranca;
  onSelectPasta?: (sigla: string) => void;
  onAbrirMeta?: (metaId: string) => void;
  /** Já abre com o campo de resposta. */
  responder?: boolean;
}> = ({ cobranca, papel, onSelectPasta, onAbrirMeta, responder = false }) => {
  const { podeEditar } = useEstadoMetas();
  const daIA = useAcompanhamento()?.itens.find((i) => i.chave === cobranca.id);
  const analises = daIA?.analises ?? [];
  const [escrevendo, setEscrevendo] = useState(responder);
  const [confirmando, setConfirmando] = useState(false);
  const [idMensagem, setIdMensagem] = useState(novoId);
  const [texto, setTexto] = useState('');
  const [responderAte, setResponderAte] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const executar = async (acao: () => Promise<void>): Promise<boolean> => {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
      return true;
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const enviou = await executar(() =>
      enviarMensagem(cobranca.id, {
        id: idMensagem,
        autor: papel,
        texto: texto.trim(),
        responderAte: papel === 'PREFEITA' ? responderAte || null : null,
      })
    );
    if (!enviou) return;
    setIdMensagem(novoId());
    setTexto('');
    setResponderAte('');
    setEscrevendo(false);
    // A IA confere a resposta logo depois do envio.
    void atualizarAcompanhamento();
  };

  const encerrada = cobranca.situacao === 'ENCERRADA';
  // A cobrança de medição só fecha com o número na meta, então o caminho até ela vem primeiro.
  const pedeMedicao = Boolean(
    papel === 'PASTA' && !encerrada && daIA?.tipo === 'MEDICAO' && cobranca.metaId && onAbrirMeta
  );
  const podeEscrever = podeEditar && (papel === 'PREFEITA' || !encerrada);

  return (
    <li id={`cobranca-${cobranca.id}`} className="scroll-mt-20 py-4 first:pt-0 last:pb-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            {papel === 'PREFEITA' && (
              <button
                type="button"
                onClick={() => onSelectPasta?.(cobranca.pastaSigla)}
                className="mr-1.5 font-mono text-xs font-bold text-teal-800 hover:underline"
              >
                {cobranca.pastaSigla}
              </button>
            )}
            {cobranca.assunto}
          </p>
          {cobranca.responderAte && !encerrada && (
            <p className="text-xs text-slate-500">
              Responder até {formatarDia(cobranca.responderAte)}
            </p>
          )}
        </div>
        <span
          className={`px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap ${corSituacao(cobranca)}`}
        >
          {descreverSituacao(cobranca)}
        </span>
      </div>

      <ul className="space-y-2">
        {cobranca.mensagens.map((m) => {
          const analise = analises.find((a) => a.mensagemId === m.id);
          return (
            <li key={m.id} className={m.autor === 'PASTA' ? 'ml-4 space-y-2' : ''}>
              <div
                className={`rounded-lg border px-3 py-2 text-xs ${
                  m.autor === 'PASTA'
                    ? 'border-teal-200 bg-teal-50/50'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <p className="font-semibold text-slate-700">
                  {m.autor === 'PASTA'
                    ? `Pasta ${cobranca.pastaSigla}`
                    : m.autor === 'IA'
                      ? 'IA do CitInsight, em nome da prefeita'
                      : 'Prefeita'}
                  <span className="ml-1.5 font-normal text-slate-500">{formatarDia(m.criadaEm)}</span>
                </p>
                <p className="mt-0.5 text-slate-800 whitespace-pre-wrap break-words">{m.texto}</p>
                {m.autor === 'IA' && <p className="mt-1.5 text-[11px] text-slate-600">{AVISO_IA}</p>}
              </div>
              {analise && <AnaliseDaResposta analise={analise} papel={papel} />}
            </li>
          );
        })}
      </ul>

      {escrevendo && podeEscrever ? (
        <form onSubmit={(e) => void enviar(e)} className="space-y-2">
          <textarea
            required
            autoFocus
            rows={3}
            maxLength={2000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            aria-label={papel === 'PASTA' ? 'Resposta da Pasta' : 'Mensagem da prefeita'}
            placeholder={
              papel === 'PASTA' ? 'O que foi feito, o que falta e até quando' : 'O que ainda falta?'
            }
            className={CLASSE_CAMPO}
          />
          <div className="flex flex-wrap items-center gap-2">
            {papel === 'PREFEITA' && (
              <label className="flex items-center gap-2 text-xs text-slate-600">
                Responder até
                <input
                  type="date"
                  value={responderAte}
                  onChange={(e) => setResponderAte(e.target.value)}
                  className="px-2 py-1 border border-slate-200 rounded-lg"
                />
              </label>
            )}
            <button type="submit" disabled={!texto.trim() || ocupado} className={BOTAO_PRINCIPAL}>
              {ocupado ? 'Enviando…' : 'Enviar'}
            </button>
            <button type="button" onClick={() => setEscrevendo(false)} className={BOTAO}>
              Cancelar
            </button>
          </div>
        </form>
      ) : confirmando ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
          Excluir a cobrança e toda a conversa? Não dá para desfazer.
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void executar(() => excluirCobranca(cobranca.id))}
            className="px-2.5 py-1 font-semibold text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-50 rounded-lg"
          >
            Excluir
          </button>
          <button type="button" onClick={() => setConfirmando(false)} className={BOTAO}>
            Manter
          </button>
        </div>
      ) : (
        podeEscrever && (
          <div className="flex flex-wrap items-center gap-2">
            {pedeMedicao && (
              <button
                type="button"
                onClick={() => cobranca.metaId && onAbrirMeta?.(cobranca.metaId)}
                className={BOTAO_PRINCIPAL}
              >
                Registrar a medição
              </button>
            )}
            <button
              type="button"
              onClick={() => setEscrevendo(true)}
              className={
                !pedeMedicao && papel === 'PASTA' && cobranca.situacao === 'AGUARDANDO_PASTA' ? BOTAO_PRINCIPAL : BOTAO
              }
            >
              {papel === 'PASTA'
                ? cobranca.situacao === 'RESPONDIDA'
                  ? 'Completar a resposta'
                  : 'Responder'
                : encerrada
                  ? 'Reabrir'
                  : 'Cobrar de novo'}
            </button>
            {papel === 'PREFEITA' && !encerrada && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  void executar(async () => {
                    await encerrarCobranca(cobranca.id);
                    void atualizarAcompanhamento();
                  })
                }
                className={BOTAO}
              >
                Encerrar
              </button>
            )}
            {papel === 'PREFEITA' && (
              <button
                type="button"
                onClick={() => setConfirmando(true)}
                className="px-1 text-xs font-medium text-slate-500 hover:text-rose-700"
              >
                Excluir
              </button>
            )}
          </div>
        )
      )}
      <ErroAoSalvarMeta mensagem={erro} />
    </li>
  );
};

const ORDEM = (c: Cobranca): number => {
  if (c.atrasada) return 0;
  return c.situacao === 'RESPONDIDA' ? 1 : 2;
};

/** Cobranças da prefeita: ela acompanha todas; a Pasta vê e responde as suas. */
export const PainelCobrancas: React.FC<{
  papel: AutorCobranca;
  pastaSigla?: string;
  onSelectPasta?: (sigla: string) => void;
  onAbrirMeta?: (metaId: string) => void;
  /** Cobrança que a pessoa escolheu responder. */
  responderId?: string;
}> = ({ papel, pastaSigla, onSelectPasta, onAbrirMeta, responderId }) => {
  const { cobrancas, leitura } = useCobrancas();
  const { podeEditar } = useEstadoMetas();
  const [criando, setCriando] = useState(false);

  const visiveis = cobrancas.filter((c) => !pastaSigla || c.pastaSigla === pastaSigla);
  const abertas = visiveis
    .filter((c) => c.situacao !== 'ENCERRADA')
    .sort((a, b) => ORDEM(a) - ORDEM(b));
  const encerradas = visiveis.filter((c) => c.situacao === 'ENCERRADA');

  if (leitura === 'carregando') return null;
  if (papel === 'PASTA' && visiveis.length === 0) return null;

  const lista = (itens: Cobranca[]) => (
    <ul className="divide-y divide-slate-200">
      {itens.map((c) => (
        <ItemCobranca
          key={c.id}
          cobranca={c}
          papel={papel}
          onSelectPasta={onSelectPasta}
          onAbrirMeta={onAbrirMeta}
          responder={c.id === responderId}
        />
      ))}
    </ul>
  );

  // Sem nada em aberto, a prefeita vê só uma linha.
  if (papel === 'PREFEITA' && leitura === 'atualizada' && abertas.length === 0) {
    return (
      <section className={`${CARTAO} space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base text-slate-900">
            <strong className="font-semibold">Cobranças às Pastas:</strong> nenhuma em aberto.
          </h2>
          {podeEditar && (
            <button type="button" onClick={() => setCriando(true)} className={`${BOTAO_GRANDE} shrink-0`}>
              Nova cobrança
            </button>
          )}
        </div>
        {encerradas.length > 0 && (
          <details>
            <summary className="text-sm font-semibold text-teal-700 cursor-pointer">
              Encerradas ({encerradas.length})
            </summary>
            <div className="pt-3">{lista(encerradas)}</div>
          </details>
        )}
        {criando && <FormularioCobranca onFechar={() => setCriando(false)} />}
      </section>
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <MessageSquareWarning className="w-4 h-4 text-teal-700" aria-hidden="true" />
          {papel === 'PASTA' ? 'Cobranças da prefeita' : 'Cobranças às Pastas'} ({abertas.length} em
          aberto)
        </h2>
        {papel === 'PREFEITA' && podeEditar && leitura === 'atualizada' && (
          <button type="button" onClick={() => setCriando(true)} className={BOTAO}>
            <Plus className="inline w-3.5 h-3.5 mr-1" aria-hidden="true" />
            Nova cobrança
          </button>
        )}
      </div>
      {leitura === 'indisponivel' ? (
        <p className="text-xs text-slate-600">
          As cobranças não foram carregadas. Atualize a página em um minuto.
        </p>
      ) : abertas.length > 0 ? (
        lista(abertas)
      ) : (
        <p className="text-xs text-slate-600">
          Nenhuma cobrança em aberto.
        </p>
      )}
      {encerradas.length > 0 && (
        <details className="border-t border-slate-200 pt-3">
          <summary className="text-xs font-semibold text-slate-600 cursor-pointer">
            Encerradas ({encerradas.length})
          </summary>
          <div className="pt-3">{lista(encerradas)}</div>
        </details>
      )}
      {criando && <FormularioCobranca onFechar={() => setCriando(false)} />}
    </section>
  );
};
