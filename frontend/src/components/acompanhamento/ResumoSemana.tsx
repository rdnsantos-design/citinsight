import React, { useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { decidirCobranca, useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import type { LinhaResumo } from '../../services/metasApi';
import { ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { comUnidade } from '../metas/CamposMeta';
import { CartaoDecisao } from './CartaoDecisao';
import { FEITO, SITUACAO } from './textos';

const POR_EXTENSO = ['', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove'];

function manchete(total: number): string {
  if (total === 0) return 'Nenhuma decisão espera por você.';
  if (total === 1) return 'Uma decisão é sua.';
  return `${POR_EXTENSO[total] ?? total} decisões são suas.`;
}

const dataPorExtenso = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

const Numero: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div className="flex justify-between gap-3 md:block md:text-right">
    <span className="text-xs text-slate-500 md:sr-only">{rotulo}</span>
    <span className="text-right tabular-nums">{children}</span>
  </div>
);

const COLUNAS = 'md:grid md:grid-cols-[minmax(0,2.4fr)_1fr_1fr_1fr_0.9fr_1.4fr] md:gap-4 md:items-center';

const Linha: React.FC<{ linha: LinhaResumo }> = ({ linha }) => {
  const valor = (v: number | null) => (v === null ? 'Sem dado' : comUnidade(v, linha.unidade));
  return (
    <li className={`py-3 space-y-1 md:space-y-0 text-sm text-slate-800 ${COLUNAS}`}>
      <div>
        <p className="font-semibold text-slate-900">
          <span className="mr-2 font-mono text-xs font-bold text-teal-800">{linha.pastaSigla}</span>
          {linha.nome}
        </p>
        {linha.resultado && <p className="text-xs text-slate-600">{linha.resultado}</p>}
      </div>
      <Numero rotulo="Partida">{valor(linha.partida)}</Numero>
      <Numero rotulo="Agora">
        {linha.medido === null ? 'Sem medição' : valor(linha.medido)}
        {linha.medidoEm && (
          <span className="block text-xs text-slate-500">em {formatarDia(linha.medidoEm)}</span>
        )}
      </Numero>
      <Numero rotulo="Alvo">{valor(linha.alvo)}</Numero>
      <Numero rotulo="Prazo">{linha.prazo ? formatarDia(linha.prazo) : 'Sem prazo'}</Numero>
      <div>
        <span
          className={`inline-block px-2 py-0.5 text-xs font-semibold rounded border ${SITUACAO[linha.situacao].cor}`}
        >
          {SITUACAO[linha.situacao].rotulo}
        </span>
        {linha.situacao === 'FORA_DO_RITMO' && (
          <p className="mt-0.5 text-xs text-slate-600">
            Andou {linha.andouPct}% do caminho em {linha.esperadoPct}% do prazo
          </p>
        )}
      </div>
    </li>
  );
};

/** Resumo que a prefeita recebe na data combinada. Só aparece depois do primeiro. */
export const ResumoSemana: React.FC<{
  onSelectPasta?: (sigla: string) => void;
  onRever: () => void;
}> = ({ onSelectPasta, onRever }) => {
  const acompanhamento = useAcompanhamento();
  const { podeEditar } = useEstadoMetas();
  const [erro, setErro] = useState<string | null>(null);
  if (!acompanhamento?.resumo) return null;
  const { resumo, itens, proximoResumo } = acompanhamento;

  const esperando = itens.filter((i) => i.fase === 'PREFEITA');
  const noResumo = esperando.filter((i) => resumo.decisoes.includes(i.chave));
  const depois = esperando.filter((i) => !resumo.decisoes.includes(i.chave));
  const colegiado = itens.filter((i) => i.fase === 'COLEGIADO');
  const decididas = resumo.decisoes.length - noResumo.length;

  return (
    <section
      aria-label="Resumo da prefeita"
      className="bg-white border border-teal-200 rounded-xl p-5 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <CalendarCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
            Resumo de {dataPorExtenso(resumo.data)}
          </p>
          <h2 className="mt-1 text-xl font-semibold text-slate-900">{manchete(noResumo.length)}</h2>
          {decididas > 0 && (
            <p className="text-sm text-slate-600">
              {decididas === 1 ? 'Uma já foi resolvida.' : `${decididas} já foram resolvidas.`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onRever}
          className="px-3 py-2 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
        >
          Rever a implantação
        </button>
      </div>

      {noResumo.map((item) => (
        <CartaoDecisao key={item.chave} item={item} onSelectPasta={onSelectPasta} />
      ))}

      <div>
        <h3 className="text-base font-semibold text-slate-900">Suas prioridades</h3>
        <div
          aria-hidden="true"
          className={`hidden pt-2 pb-1 text-xs font-semibold text-slate-500 border-b border-slate-200 ${COLUNAS}`}
        >
          <span>Meta</span>
          <span className="text-right">Partida</span>
          <span className="text-right">Agora</span>
          <span className="text-right">Alvo</span>
          <span className="text-right">Prazo</span>
          <span>Situação</span>
        </div>
        <ul className="divide-y divide-slate-200">
          {resumo.quadro.map((linha) => (
            <Linha key={linha.id} linha={linha} />
          ))}
        </ul>
      </div>

      <div>
        <h3 className="text-base font-semibold text-slate-900">O que a IA fez desde o resumo anterior</h3>
        {resumo.feitos.length === 0 ? (
          <p className="text-sm text-slate-700">Nada precisou de cobrança.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-sm text-slate-800">
            {resumo.feitos.map((f) => (
              <li key={`${f.chave}-${f.acao}-${f.em}`}>
                {formatarDia(f.em)}, <strong>{f.pastaSigla}</strong>, {f.nome}: {FEITO[f.acao]}.
              </li>
            ))}
          </ul>
        )}
      </div>

      {colegiado.length > 0 && (
        <div>
          <h3 className="text-base font-semibold text-slate-900">Para o colegiado</h3>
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
                    className="font-semibold text-teal-800 hover:underline"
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

      {depois.length > 0 && (
        <details className="border-t border-slate-200 pt-4">
          <summary className="text-sm font-semibold text-slate-800 cursor-pointer">
            {depois.length === 1
              ? 'Um assunto chegou depois deste resumo'
              : `${depois.length} assuntos chegaram depois deste resumo`}
          </summary>
          <div className="pt-3 space-y-3">
            {depois.map((item) => (
              <CartaoDecisao key={item.chave} item={item} onSelectPasta={onSelectPasta} />
            ))}
          </div>
        </details>
      )}

      <p className="text-xs text-slate-600">
        O próximo resumo chega em {dataPorExtenso(proximoResumo)}, às 8h.
      </p>
    </section>
  );
};
