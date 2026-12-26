import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  responderPrioridade,
  useImplantacao,
} from '../../data/implantacaoStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import type { PrioridadeImplantacao } from '../../services/metasApi';
import { CLASSE_CAMPO } from '../cobrancas/FormularioCobranca';
import { ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { TermosMetaResumo } from './TermosMetaResumo';

const ItemConfirmar: React.FC<{
  prioridade: PrioridadeImplantacao;
  nome: string;
  onAbrirMeta: (metaId: string) => void;
}> = ({ prioridade, nome, onAbrirMeta }) => {
  const { podeEditar } = useEstadoMetas();
  const [pedindo, setPedindo] = useState(false);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { termos, resposta, situacao } = prioridade;
  if (!termos) return null;

  const responder = async (nova: 'CONFIRMADA' | 'AJUSTE') => {
    setOcupado(true);
    setErro(null);
    try {
      await responderPrioridade(prioridade.id, {
        situacao: nova,
        texto: nova === 'AJUSTE' ? texto.trim() : null,
        termos,
      });
      setPedindo(false);
      setTexto('');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{nome}</h3>
        <span
          className={`px-2 py-0.5 text-xs font-semibold rounded border ${COR_SITUACAO[situacao]}`}
        >
          {ROTULO_SITUACAO[situacao]}
        </span>
      </div>
      <TermosMetaResumo termos={termos} mostrarMedicao />
      {resposta?.texto && (
        <p className="text-sm text-slate-700">
          Ajuste pedido: <strong>{resposta.texto}</strong>
        </p>
      )}
      {podeEditar &&
        (pedindo ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void responder('AJUSTE');
            }}
            className="space-y-2"
          >
            <textarea
              required
              autoFocus
              rows={3}
              maxLength={2000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              aria-label="O que precisa mudar"
              placeholder="O que precisa mudar no alvo, no prazo ou na medida, e por quê"
              className={CLASSE_CAMPO}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={!texto.trim() || ocupado}
                className="px-3 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                {ocupado ? 'Enviando…' : 'Enviar pedido'}
              </button>
              <button
                type="button"
                onClick={() => setPedindo(false)}
                className="px-3 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            {situacao !== 'CONFIRMADA' && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void responder('CONFIRMADA')}
                className="px-3 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
              >
                Confirmar a meta
              </button>
            )}
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setPedindo(true)}
              className="px-3 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg"
            >
              Pedir ajuste
            </button>
            {situacao === 'CONFIRMADA' && prioridade.metaId && (
              <button
                type="button"
                onClick={() => prioridade.metaId && onAbrirMeta(prioridade.metaId)}
                className="px-3 py-2 text-sm font-semibold text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg"
              >
                Ver medições e plano
              </button>
            )}
          </div>
        ))}
      <ErroAoSalvarMeta mensagem={erro} />
    </li>
  );
};

/** Na página da Pasta: metas das prioridades da prefeita que a Pasta confirma ou pede para ajustar. */
export const ConfirmarMetas: React.FC<{
  pastaSigla: string;
  onAbrirMeta: (metaId: string) => void;
}> = ({ pastaSigla, onAbrirMeta }) => {
  const { implantacao } = useImplantacao();
  const nomes = new Map(
    implantacao?.candidatas.filter((c) => c.pastaSigla === pastaSigla).map((c) => [c.id, c.nome])
  );
  const recebidas = (implantacao?.prioridades ?? []).filter(
    (p) => nomes.has(p.id) && ['AGUARDANDO_PASTA', 'CONFIRMADA', 'AJUSTE'].includes(p.situacao)
  );
  if (recebidas.length === 0) return null;
  return (
    <section
      aria-label="Prioridades da prefeita"
      className="bg-white border border-teal-200 rounded-xl p-5 space-y-4"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
        <Flag className="w-4 h-4 text-teal-700" aria-hidden="true" />
        Prioridades da prefeita em {implantacao?.ciclo}
      </h2>
      <ul className="divide-y divide-slate-200">
        {recebidas.map((p) => (
          <ItemConfirmar key={p.id} prioridade={p} nome={nomes.get(p.id) ?? ''} onAbrirMeta={onAbrirMeta} />
        ))}
      </ul>
    </section>
  );
};
