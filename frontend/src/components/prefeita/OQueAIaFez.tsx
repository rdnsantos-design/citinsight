import React, { useState } from 'react';
import { decidirCobranca } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import type { Acompanhamento } from '../../services/metasApi';
import { FEITO } from '../acompanhamento/textos';
import { ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { LINK } from './estilos';

export const OQueAIaFez: React.FC<{ acompanhamento: Acompanhamento }> = ({ acompanhamento }) => {
  const { podeEditar } = useEstadoMetas();
  const [erro, setErro] = useState<string | null>(null);
  const feitos = acompanhamento.resumo?.feitos ?? [];
  const colegiado = acompanhamento.itens.filter((i) => i.fase === 'COLEGIADO');
  return (
    <>
      {colegiado.length > 0 && (
        <div className="border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">Para o colegiado</h3>
          <ul className="mt-1 space-y-1.5 text-sm text-slate-800">
            {colegiado.map((i) => (
              <li key={i.chave} className="flex flex-wrap items-center gap-3">
                <span>
                  <strong>{i.pastaSigla}</strong>, {i.assunto}
                </span>
                {podeEditar && (
                  <button
                    type="button"
                    onClick={() => {
                      setErro(null);
                      decidirCobranca(i.chave, 'VOLTAR').catch((falha) =>
                        setErro(mensagemDeErro(falha))
                      );
                    }}
                    className={LINK}
                  >
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
          <ErroAoSalvarMeta mensagem={erro} />
        </div>
      )}
      <details className="border-t border-slate-200 pt-4">
        <summary className="text-sm font-semibold text-teal-700 cursor-pointer">
          O que a IA fez desde o resumo anterior
        </summary>
        {feitos.length === 0 ? (
          <p className="mt-2 text-sm text-slate-700">Nada precisou de cobrança.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-slate-800">
            {feitos.map((f) => (
              <li key={`${f.chave}-${f.acao}-${f.em}`}>
                {formatarDia(f.em)}, <strong>{f.pastaSigla}</strong>, {f.nome}: {FEITO[f.acao]}.
              </li>
            ))}
          </ul>
        )}
      </details>
    </>
  );
};
