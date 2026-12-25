import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, LogOut } from 'lucide-react';
import {
  OKRS_UPDATED_EVENT,
  entrarComoEquipeCentral,
  lerEstadoMetas,
  mensagemDeErro,
  sairDaEquipeCentral,
  type EstadoMetas,
} from '../../data/okrsLocalStore';

export function useEstadoMetas(): EstadoMetas {
  const [estado, setEstado] = useState<EstadoMetas>(lerEstadoMetas);
  useEffect(() => {
    const atualizar = () => setEstado(lerEstadoMetas());
    atualizar();
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);
  return estado;
}

/** Libera a edição das metas para quem tem o código da equipe central. */
export const AcessoMetas: React.FC = () => {
  const { podeEditar, edicaoDisponivel, edicaoLivre } = useEstadoMetas();
  const [codigo, setCodigo] = useState('');
  const [conferindo, setConferindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Sem exigência de código, ou antes de saber se há, não pede nada.
  if (edicaoLivre !== false) return null;

  if (podeEditar) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-teal-900">
        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="font-semibold">Edição liberada: equipe central</span>
        <button
          type="button"
          onClick={sairDaEquipeCentral}
          className="inline-flex items-center gap-1 px-2 py-1 font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md"
        >
          <LogOut className="w-3 h-3" aria-hidden="true" />
          Sair da edição
        </button>
      </div>
    );
  }

  if (!edicaoDisponivel) {
    return (
      <p className="text-xs text-slate-600">
        Somente consulta. A edição será liberada quando o código da equipe central for definido no
        servidor.
      </p>
    );
  }

  const entrar = async () => {
    if (!codigo.trim() || conferindo) return;
    setConferindo(true);
    setErro(null);
    try {
      await entrarComoEquipeCentral(codigo);
      setCodigo('');
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setConferindo(false);
    }
  };

  // Sem <form>: este bloco também aparece dentro de formulários.
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
        <Lock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
        <span>Somente consulta.</span>
        <input
          type="password"
          autoComplete="off"
          aria-label="Código da equipe central"
          placeholder="Código da equipe central"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            void entrar();
          }}
          className="px-2.5 py-1.5 w-52 text-xs text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
        />
        <button
          type="button"
          disabled={!codigo.trim() || conferindo}
          onClick={() => void entrar()}
          className="px-2.5 py-1.5 font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
        >
          {conferindo ? 'Conferindo…' : 'Liberar edição'}
        </button>
      </div>
      {erro && (
        <p role="alert" className="text-xs font-medium text-rose-700">
          {erro}
        </p>
      )}
    </div>
  );
};

export const ErroAoSalvarMeta: React.FC<{ mensagem: string | null }> = ({ mensagem }) =>
  mensagem ? (
    <p
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
    >
      {mensagem}
    </p>
  ) : null;

/** Move livremente e grava uma vez só, ao soltar. */
export const ControleProgresso: React.FC<{
  rotulo: string;
  valor: number;
  desativado: boolean;
  onGravar: (valor: number) => Promise<void>;
}> = ({ rotulo, valor, desativado, onGravar }) => {
  const [rascunho, setRascunho] = useState(valor);
  useEffect(() => setRascunho(valor), [valor]);

  const gravar = async () => {
    if (rascunho === valor || desativado) return;
    try {
      await onGravar(rascunho);
    } catch {
      setRascunho(valor);
    }
  };

  return (
    <>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        aria-label={rotulo}
        disabled={desativado}
        value={rascunho}
        onChange={(e) => setRascunho(Number(e.target.value))}
        onPointerUp={() => void gravar()}
        onKeyUp={() => void gravar()}
        onBlur={() => void gravar()}
        className="flex-1 accent-teal-700 cursor-pointer disabled:cursor-default"
      />
      {rascunho !== valor && (
        <span className="text-[11px] font-mono text-slate-500 tabular-nums">{rascunho}%</span>
      )}
    </>
  );
};
