import React, { useState } from 'react';
import type { ApiPrefeitaSemaforoPasta, SemaforoPastaStatus } from '../../services/api';
import {
  REGRA_SEMAFORO,
  ROTULO_SITUACAO_PASTA,
  SITUACAO_NAO_CARREGADA,
  SITUACOES_PASTA,
  explicarSemNumero,
  motivoCurto,
  rotuloSituacao,
} from '../../utils/leituraPasta';
import { TituloDaParte } from './TituloDaParte';
import { LINK } from './estilos';

const COR: Record<SemaforoPastaStatus, { faixa: string; texto: string; ponto: string }> = {
  VERMELHO: { faixa: 'border-t-rose-500', texto: 'text-rose-700', ponto: 'bg-rose-500' },
  AMARELO: { faixa: 'border-t-amber-500', texto: 'text-amber-800', ponto: 'bg-amber-500' },
  VERDE: { faixa: 'border-t-emerald-500', texto: 'text-emerald-700', ponto: 'bg-emerald-500' },
  SEM_DADOS: { faixa: '', texto: 'text-slate-600', ponto: 'border-2 border-slate-400' },
};

const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo';

/** Anos dos números que contam para a situação. O desatualizado fica fora dela. */
function anosDosNumeros({ indicadores }: ApiPrefeitaSemaforoPasta): string | null {
  const anos = indicadores.flatMap((ind) =>
    ind.ano_competencia && ind.valor_base !== null && !ind.desatualizado ? [ind.ano_competencia] : []
  );
  if (anos.length === 0) return null;
  const [primeiro, ultimo] = [Math.min(...anos), Math.max(...anos)];
  return primeiro === ultimo ? `Dados de ${ultimo}` : `Dados de ${primeiro} a ${ultimo}`;
}

function porQueSemNumero({ indicadores }: ApiPrefeitaSemaforoPasta): string {
  const ano = indicadores.find((ind) => ind.desatualizado)?.ano_competencia;
  return ano ? `O número é de ${ano}` : 'Sem indicador para comparar';
}

const CartaoPasta: React.FC<{ pasta: ApiPrefeitaSemaforoPasta; aoAbrir: () => void }> = ({
  pasta,
  aoAbrir,
}) => {
  const { faixa, texto } = COR[pasta.semaforo_status];
  const anos = anosDosNumeros(pasta);
  return (
    <button
      type="button"
      onClick={aoAbrir}
      className={`flex h-full w-full flex-col rounded-xl border border-t-4 border-slate-200 bg-white p-3 text-left hover:border-slate-400 ${faixa} ${FOCO}`}
    >
      <strong className="text-sm font-bold text-marinho">{pasta.sigla}</strong>
      <span className={`text-xs font-semibold ${texto}`}>{ROTULO_SITUACAO_PASTA[pasta.semaforo_status]}</span>
      <span className="mt-1.5 text-xs leading-snug text-slate-700">{motivoCurto(pasta)}</span>
      {anos && <span className="mt-auto pt-1.5 text-xs text-slate-600">{anos}</span>}
    </button>
  );
};

const CartaoSemDado: React.FC<{ pasta: ApiPrefeitaSemaforoPasta; aoAbrir: () => void }> = ({
  pasta,
  aoAbrir,
}) => (
  <button
    type="button"
    onClick={aoAbrir}
    className={`flex h-full w-full flex-col rounded-xl border-2 border-dashed border-slate-300 bg-slate-100 p-2 text-left hover:border-slate-400 sm:p-3 ${FOCO}`}
  >
    <strong className="text-sm font-bold text-marinho">{pasta.sigla}</strong>
    <span className="text-xs font-semibold text-slate-600">Sem dado</span>
    <span className="mt-1.5 text-xs leading-snug text-slate-600 max-sm:hidden">{porQueSemNumero(pasta)}</span>
  </button>
);

/** Um cartão por Pasta, da pior situação para a melhor, com o motivo. As sem dado ficam no fim. */
export const QuadroPastas: React.FC<{
  pastas: ApiPrefeitaSemaforoPasta[];
  /** false enquanto a situação não veio do servidor. */
  carregada: boolean;
  onSelectPasta?: (sigla: string) => void;
  onAbrirPastas: () => void;
}> = ({ pastas, carregada, onSelectPasta, onAbrirPastas }) => {
  const [explicar, setExplicar] = useState(false);
  const doGrupo = (situacao: SemaforoPastaStatus) => pastas.filter((p) => p.semaforo_status === situacao);
  const semDado = doGrupo('SEM_DADOS');
  return (
    <section className="space-y-3">
      <TituloDaParte titulo={`Como estão as ${pastas.length} Pastas`}>
        <button
          type="button"
          aria-expanded={explicar}
          onClick={() => setExplicar((v) => !v)}
          className={LINK}
        >
          O que é o alvo
        </button>
        <button type="button" onClick={onAbrirPastas} className={LINK}>
          Abrir Pastas e metas
        </button>
      </TituloDaParte>
      {explicar && (
        <p className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-700 leading-relaxed">
          {REGRA_SEMAFORO}
        </p>
      )}
      {!carregada && (
        <p className="text-sm text-slate-700">
          {SITUACAO_NAO_CARREGADA}. Ela aparece aqui quando o servidor responder.
        </p>
      )}
      {carregada && (
        <>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-700">
            {SITUACOES_PASTA.map((situacao) => {
              const total = doGrupo(situacao).length;
              return (
                <li key={situacao} className="flex items-center gap-1.5">
                  <span className={`h-3 w-3 rounded-full ${COR[situacao].ponto}`} aria-hidden="true" />
                  <strong className="font-semibold text-marinho tabular-nums">{total}</strong>
                  {rotuloSituacao(situacao, total).toLowerCase()}
                </li>
              );
            })}
          </ul>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {SITUACOES_PASTA.filter((s) => s !== 'SEM_DADOS')
              .flatMap(doGrupo)
              .map((pasta) => (
                <li key={pasta.sigla}>
                  <CartaoPasta pasta={pasta} aoAbrir={() => onSelectPasta?.(pasta.sigla)} />
                </li>
              ))}
          </ul>
          {semDado.length > 0 && (
            <ul className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-6">
              {semDado.map((pasta) => (
                <li key={pasta.sigla}>
                  <CartaoSemDado pasta={pasta} aoAbrir={() => onSelectPasta?.(pasta.sigla)} />
                </li>
              ))}
            </ul>
          )}
          {/* No celular o motivo não cabe em cada cartão. */}
          {semDado.length > 0 && (
            <p className="text-sm text-slate-600 sm:hidden">{explicarSemNumero(semDado)}</p>
          )}
        </>
      )}
    </section>
  );
};
