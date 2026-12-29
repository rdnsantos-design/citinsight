import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ItemCoberturaPastaDetalhe } from '../../data/lacunasOperacionaisData';
import {
  mensagemDeErro,
  salvarOperacionalDerivado,
  type PeriodicidadeOperacional,
} from '../../data/okrsLocalStore';
import { ErroAoSalvarMeta } from '../metas/AcessoMetas';

/** A Pasta escolhe um número do dia a dia que ajuda a mover um indicador do índice. */
export const GavetaOperacional: React.FC<{
  item: ItemCoberturaPastaDetalhe;
  pastaSigla: string;
  pastaNome: string;
  onFechar: () => void;
}> = ({ item, pastaSigla, pastaNome, onFechar }) => {
  const contexto = { indicadorNome: item.nome, indiceNome: item.indiceNome };
  const [nome, setNome] = useState('');
  const [unidade, setUnidade] = useState('%');
  const [periodicidade, setPeriodicidade] = useState<PeriodicidadeOperacional>('Mensal');
  const [baseline, setBaseline] = useState('');
  const [meta, setMeta] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [onFechar]);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || salvando) return;
    setSalvando(true);
    setErro(null);
    try {
      await salvarOperacionalDerivado({
        indicadorEstrategicoId: item.id,
        indicadorEstrategicoNome: item.nome,
        indiceOrigem: item.indiceNome,
        pastaSigla,
        nome,
        unidade,
        periodicidade,
        baseline,
        meta,
      });
      onFechar();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setSalvando(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-operacional-titulo"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
      onClick={() => onFechar()}
    >
      <form
        onSubmit={(e) => void salvar(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
              Indicador operacional
            </p>
            <h2
              id="drawer-operacional-titulo"
              className="text-base font-bold text-slate-900"
            >
              Pasta {pastaSigla} — {pastaNome}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Fechar gaveta"
            onClick={() => onFechar()}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <p className="rounded-lg border border-teal-200 bg-teal-50/45 p-3 text-xs text-teal-950">
            Ajuda a mover: <strong>{contexto.indicadorNome}</strong> (
            {contexto.indiceNome})
          </p>

          {/* Derivação de Indicador Operacional escolhido pela Pasta (Nível 3) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-900">
                O que a equipe vai acompanhar
              </p>
              <p className="text-[11px] text-slate-500">
                Uma medida do dia a dia da Pasta. Fica gravada para todos os computadores.
              </p>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">
                Nome do Indicador Operacional
              </span>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex.: Tempo médio de fila na regulação / Taxa de reciclagem mensal"
                className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Unidade</span>
                <input
                  type="text"
                  value={unidade}
                  onChange={(e) => setUnidade(e.target.value)}
                  placeholder="%, dias, unid., t/mês"
                  className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">Periodicidade</span>
                <select
                  value={periodicidade}
                  onChange={(e) =>
                    setPeriodicidade(
                      e.target.value as PeriodicidadeOperacional
                    )
                  }
                  className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                >
                  <option value="Semanal">Semanal</option>
                  <option value="Quinzenal">Quinzenal</option>
                  <option value="Mensal">Mensal</option>
                  <option value="Trimestral">Trimestral</option>
                  <option value="Anual">Anual</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Valor hoje (opcional)
                </span>
                <input
                  type="text"
                  value={baseline}
                  onChange={(e) => setBaseline(e.target.value)}
                  placeholder="Ex.: 120 vagas"
                  className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Aonde quer chegar (opcional)
                </span>
                <input
                  type="text"
                  value={meta}
                  onChange={(e) => setMeta(e.target.value)}
                  placeholder="Ex.: 200 vagas até dezembro"
                  className="w-full px-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
                />
              </label>
            </div>
          </div>

        </div>

        <div className="px-5 pb-3 space-y-2 empty:hidden">
          <ErroAoSalvarMeta mensagem={erro} />
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onFechar()}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando || !nome.trim()}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
          >
            {salvando ? 'Salvando…' : 'Salvar indicador'}
          </button>
        </div>
      </form>
    </div>
  );
};
