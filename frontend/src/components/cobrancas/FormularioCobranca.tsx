import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { criarCobranca, novoId } from '../../data/cobrancasStore';
import { PASTAS_JOINVILLE_CATALOGO, mensagemDeErro } from '../../data/okrsLocalStore';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';

export interface ContextoCobranca {
  pastaSigla: string;
  assunto: string;
  metaId: string | null;
  /** Pedido já escrito, para a pessoa rever e enviar. */
  texto?: string;
}

export const CLASSE_CAMPO =
  'w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:border-teal-600 focus:outline-none';

/** Sem contexto, a prefeita escolhe a Pasta e escreve o assunto. */
export const FormularioCobranca: React.FC<{
  contexto?: ContextoCobranca;
  onFechar: () => void;
}> = ({ contexto, onFechar }) => {
  const { podeEditar } = useEstadoMetas();
  const [id] = useState(novoId);
  const [pastaSigla, setPastaSigla] = useState(contexto?.pastaSigla ?? '');
  const [assunto, setAssunto] = useState(contexto?.assunto.slice(0, 300) ?? '');
  const [texto, setTexto] = useState(contexto?.texto?.slice(0, 2000) ?? '');
  const [responderAte, setResponderAte] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      await criarCobranca(id, {
        pastaSigla,
        assunto: assunto.trim(),
        metaId: contexto?.metaId ?? null,
        responderAte: responderAte || null,
        texto: texto.trim(),
      });
      onFechar();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setEnviando(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-cobranca"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onFechar}
    >
      <form
        onSubmit={(e) => void enviar(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 id="titulo-cobranca" className="text-sm font-bold text-slate-900">
            {contexto ? `Cobrar a Pasta ${contexto.pastaSigla}` : 'Nova cobrança'}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-xs font-semibold text-slate-700">
          {contexto ? (
            <p className="text-sm font-medium text-slate-900">{assunto}</p>
          ) : (
            <>
              <label className="block space-y-1">
                <span>Pasta</span>
                <select
                  required
                  value={pastaSigla}
                  onChange={(e) => setPastaSigla(e.target.value)}
                  className={CLASSE_CAMPO}
                >
                  <option value="">Escolha a Pasta</option>
                  {PASTAS_JOINVILLE_CATALOGO.map((pasta) => (
                    <option key={pasta.sigla} value={pasta.sigla}>
                      {pasta.sigla}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span>Assunto</span>
                <input
                  required
                  maxLength={300}
                  value={assunto}
                  onChange={(e) => setAssunto(e.target.value)}
                  className={CLASSE_CAMPO}
                />
              </label>
            </>
          )}
          <label className="block space-y-1">
            <span>O que a prefeita quer saber ou pedir</span>
            <textarea
              required
              rows={4}
              maxLength={2000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className={CLASSE_CAMPO}
            />
          </label>
          <label className="block space-y-1">
            <span>Responder até (opcional)</span>
            <input
              type="date"
              value={responderAte}
              onChange={(e) => setResponderAte(e.target.value)}
              className={CLASSE_CAMPO}
            />
          </label>
          {!podeEditar && <AcessoMetas />}
          <ErroAoSalvarMeta mensagem={erro} />
        </div>
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button
            type="button"
            onClick={onFechar}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!pastaSigla || !assunto.trim() || !texto.trim() || enviando}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
          >
            {enviando ? 'Enviando…' : 'Enviar cobrança'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
