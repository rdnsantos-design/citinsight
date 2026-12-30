import React, { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import type { ApiPrefeitaSemaforoPasta, SemaforoPastaStatus } from '../../services/api';
import {
  REGRA_SEMAFORO,
  ROTULO_SITUACAO_PASTA,
  SITUACAO_NAO_CARREGADA,
  SITUACOES_PASTA,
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
      className={`flex h-full w-full flex-col rounded-xl border-t-4 bg-white p-3 text-left shadow-sm hover:shadow-md ${faixa} ${FOCO}`}
    >
      <strong className="text-sm font-bold text-marinho">{pasta.sigla}</strong>
      <span className={`text-xs font-semibold ${texto}`}>{ROTULO_SITUACAO_PASTA[pasta.semaforo_status]}</span>
      <span className="mt-1 text-[11px] leading-snug text-slate-600">{motivoCurto(pasta)}</span>
      {anos && <span className="mt-auto pt-1 text-[11px] text-slate-600">{anos}</span>}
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
    className={`flex h-full w-full flex-col rounded-xl border-2 border-dashed border-slate-300 bg-slate-100 p-3 text-left hover:border-slate-400 ${FOCO}`}
  >
    <strong className="text-sm font-bold text-marinho">{pasta.sigla}</strong>
    <span className="flex items-center gap-1 text-xs font-semibold text-slate-600">
      <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
      Sem dado
    </span>
    <span className="mt-1 text-[11px] leading-snug text-slate-600">{porQueSemNumero(pasta)}</span>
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
  return (
    <section className="space-y-4">
      <TituloDaParte
        titulo={`Situação das ${pastas.length} Pastas`}
        subtitulo={
          <span className="flex flex-wrap gap-x-4">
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
          </span>
        }
      >
        {carregada && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-marinho">
            {SITUACOES_PASTA.map((situacao) => {
              const total = doGrupo(situacao).length;
              return (
                <li key={situacao} className="flex items-center gap-1">
                  <span className={`h-3 w-3 rounded-full ${COR[situacao].ponto}`} aria-hidden="true" />
                  {rotuloSituacao(situacao, total)} ({total})
                </li>
              );
            })}
          </ul>
        )}
      </TituloDaParte>
      {explicar && (
        <p className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-700 leading-relaxed">
          {REGRA_SEMAFORO}
        </p>
      )}
      {carregada ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {SITUACOES_PASTA.flatMap(doGrupo).map((pasta) => {
            const Cartao = pasta.semaforo_status === 'SEM_DADOS' ? CartaoSemDado : CartaoPasta;
            return (
              <li key={pasta.sigla}>
                <Cartao pasta={pasta} aoAbrir={() => onSelectPasta?.(pasta.sigla)} />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-slate-700">
          {SITUACAO_NAO_CARREGADA}. Ela aparece aqui quando o servidor responder.
        </p>
      )}
    </section>
  );
};
