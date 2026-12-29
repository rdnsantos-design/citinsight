import React, { useState } from 'react';
import { descreverSituacao, useCobrancas } from '../../data/cobrancasStore';
import type { TrocaDoColegiado } from '../../data/colegiadoStore';
import { LinkInterno } from '../../navegacao/LinkInterno';
import type { Rota } from '../../navegacao/rotas';
import type { ColegiadoFonte } from '../../services/api';
import { FormularioCobranca } from '../cobrancas/FormularioCobranca';
import { BOTAO, CARTAO, LINK, TITULO } from '../prefeita/estilos';

const idDaFonte = (numero: number) => `fonte-${numero}`;

function irParaFonte(numero: number): void {
  const fonte = document.getElementById(idDaFonte(numero));
  fonte?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  fonte?.focus({ preventScroll: true });
}

/** Texto da IA com cada [n] levando à fonte de mesmo número. */
const ComFontes: React.FC<{ texto: string; claro?: boolean }> = ({ texto, claro = false }) => (
  <>
    {texto.split(/(\s*\[\d+\][.,;:]?)/).map((trecho, i) => {
      const [, numero, ponto] = trecho.match(/^\s*\[(\d+)\]([.,;:]?)$/) ?? [];
      if (!numero) return trecho;
      return (
        <span key={i} className="whitespace-nowrap">
          <button
            type="button"
            aria-label={`Ver a fonte ${numero}`}
            onClick={() => irParaFonte(Number(numero))}
            className={`ml-0.5 px-0.5 text-[13px] font-bold rounded hover:underline focus-visible:outline-2 ${
              claro ? 'text-teal-200 focus-visible:outline-white' : 'text-teal-700 focus-visible:outline-teal-700'
            }`}
          >
            [{numero}]
          </button>
          {ponto}
        </span>
      );
    })}
  </>
);

/** A tela do CitInsight em que a fonte aparece. */
function telaDaFonte({ tipo, pasta, caso }: ColegiadoFonte): Rota {
  if (caso) return { secao: 'arrecadacao', caso };
  if (tipo === 'arrecadacao') return { secao: 'arrecadacao' };
  if (tipo === 'meta') return { secao: 'pastas', aba: 'metas', ...(pasta && { filtro: pasta }) };
  if (tipo === 'comparacao') return { secao: 'pastas', aba: 'indicadores' };
  if (tipo === 'ouvidoria') return { secao: 'ouvidoria' };
  if (tipo === 'indice') return { secao: 'indices' };
  if (pasta) return { secao: 'pastas', pasta, ...(tipo === 'indicador' && { abaPasta: 'arvore' as const }) };
  return { secao: 'prefeita' };
}

const Pedir: React.FC<{ pasta: string; falta: string; pergunta: string }> = ({ pasta, falta, pergunta }) => {
  const { cobrancas, leitura } = useCobrancas();
  const [aberto, setAberto] = useState(false);
  const assunto = falta.slice(0, 300);
  const feito = cobrancas.find(
    (c) => c.situacao !== 'ENCERRADA' && c.pastaSigla === pasta && c.assunto === assunto
  );
  if (leitura !== 'atualizada') return null;
  if (feito) {
    return (
      <LinkInterno para={{ secao: 'pastas', pasta, abaPasta: 'metas' }} className={LINK}>
        Pedido à Pasta {pasta}: {descreverSituacao(feito)}
      </LinkInterno>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={`${BOTAO} w-full sm:w-auto`}>
        Pedir à Pasta {pasta}
      </button>
      {aberto && (
        <FormularioCobranca
          contexto={{
            pastaSigla: pasta,
            assunto,
            metaId: null,
            texto: `No colegiado, a pergunta foi: "${pergunta}"\n\nPara responder melhor, falta: ${falta}\n\nPode enviar esse dado, com o ano e a fonte?`,
          }}
          onFechar={() => setAberto(false)}
        />
      )}
    </>
  );
};

export const RespostaColegiado: React.FC<{ troca: TrocaDoColegiado }> = ({ troca }) => {
  const { pastas, falta, fontes, resposta } = troca.resposta;
  return (
    <>
      <section aria-label="Resposta" className="bg-teal-900 text-white rounded-xl p-5 sm:p-7">
        <p className="text-sm text-teal-100">Pergunta</p>
        <h2 className="mt-0.5 text-xl sm:text-2xl font-bold leading-tight break-words">{troca.pergunta}</h2>
        <p className="mt-4 text-lg sm:text-xl leading-relaxed">
          <ComFontes texto={resposta} claro />
        </p>
      </section>

      {pastas.length > 0 && (
        <section className={CARTAO}>
          <h2 className={TITULO}>O que cada Pasta traz</h2>
          <ul className="mt-3">
            {pastas.map((p) => (
              <li
                key={p.sigla}
                className="py-3.5 last:pb-0 border-t border-slate-200 grid gap-1 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-5"
              >
                <LinkInterno
                  para={{ secao: 'pastas', pasta: p.sigla }}
                  className="self-start font-bold text-teal-700 hover:underline focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                >
                  {p.nome} <span className="text-sm font-semibold text-slate-600">{p.sigla}</span>
                </LinkInterno>
                <div>
                  <p className="leading-relaxed text-slate-900">
                    <ComFontes texto={p.texto} />
                  </p>
                  {p.sugestao && <p className="mt-1 text-sm text-slate-600">Sugestão da IA, sem fonte.</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {falta.length > 0 && (
        <section className={CARTAO}>
          <h2 className={TITULO}>O que falta saber</h2>
          <ul className="mt-3">
            {falta.map((item) => (
              <li
                key={item.texto}
                className="py-3.5 last:pb-0 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-5"
              >
                <p className="leading-relaxed text-slate-900">{item.texto}</p>
                {item.pasta && <Pedir pasta={item.pasta} falta={item.texto} pergunta={troca.pergunta} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {fontes.length > 0 && (
        <section className={CARTAO}>
          <h2 className={TITULO}>Fontes desta resposta</h2>
          <ol className="mt-3">
            {fontes.map((fonte) => (
              <li
                key={fonte.numero}
                id={idDaFonte(fonte.numero)}
                tabIndex={-1}
                className="py-2.5 last:pb-0 border-t border-slate-200 flex gap-3 focus:bg-teal-50 focus:outline-none"
              >
                <span className="w-7 shrink-0 text-[15px] font-bold text-teal-700">[{fonte.numero}]</span>
                <div className="min-w-0">
                  {fonte.url ? (
                    <a
                      href={fonte.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[15px] font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                    >
                      {fonte.titulo}
                    </a>
                  ) : (
                    <LinkInterno
                      para={telaDaFonte(fonte)}
                      className="text-[15px] font-semibold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                    >
                      {fonte.titulo}
                    </LinkInterno>
                  )}
                  <p className="text-sm text-slate-600">{fonte.origem}</p>
                </div>
              </li>
            ))}
          </ol>
          {fontes.some((f) => f.aguarda_revisao) && (
            <p className="mt-3 text-sm text-slate-600">
              As fichas usadas ainda esperam a revisão das Pastas.
            </p>
          )}
        </section>
      )}
    </>
  );
};
