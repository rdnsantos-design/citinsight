import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { ApiPrefeitaSemaforoPasta, SemaforoPastaStatus } from '../../services/api';
import { useCobrancas } from '../../data/cobrancasStore';
import { useImplantacao } from '../../data/implantacaoStore';
import type { OkrSalvoPasta } from '../../data/okrsLocalStore';
import {
  COR_SITUACAO_PASTA,
  SITUACAO_NAO_CARREGADA,
  SITUACOES_PASTA,
  ehGabinete,
  motivoCurto,
  numeroProprio,
  rotuloDaPasta,
  rotuloSituacao,
} from '../../utils/leituraPasta';
import { CARTAO, SIGLA, TITULO } from '../prefeita/estilos';

export type FiltroSituacao = SemaforoPastaStatus | 'TODAS';

const contar = (total: number, um: string, varios: string): string =>
  `${total} ${total === 1 ? um : varios}`;

/** O que cada Pasta ainda deve à prefeita: metas a confirmar e cobranças sem resposta. */
function usePendencias(): Map<string, string[]> {
  const { cobrancas } = useCobrancas();
  const { implantacao } = useImplantacao();
  const confirmar = new Map<string, number>();
  const semResposta = new Map<string, number>();
  const somar = (mapa: Map<string, number>, sigla: string | undefined) => {
    if (sigla) mapa.set(sigla, (mapa.get(sigla) ?? 0) + 1);
  };
  for (const p of implantacao?.prioridades ?? []) {
    if (p.situacao !== 'AGUARDANDO_PASTA') continue;
    somar(confirmar, implantacao?.candidatas.find((c) => c.id === p.id)?.pastaSigla);
  }
  for (const c of cobrancas) {
    if (c.situacao === 'AGUARDANDO_PASTA') somar(semResposta, c.pastaSigla);
  }
  const textos = new Map<string, string[]>();
  const anotar = (sigla: string, texto: string) =>
    textos.set(sigla, [...(textos.get(sigla) ?? []), texto]);
  for (const [sigla, n] of confirmar) {
    anotar(sigla, contar(n, 'meta para confirmar', 'metas para confirmar'));
  }
  for (const [sigla, n] of semResposta) {
    anotar(sigla, contar(n, 'cobrança sem resposta', 'cobranças sem resposta'));
  }
  return textos;
}

/** Uma Pasta por botão, só com a sigla. */
const BotoesPastas: React.FC<{
  pastas: ApiPrefeitaSemaforoPasta[];
  onSelectPasta: (sigla: string) => void;
}> = ({ pastas, onSelectPasta }) => (
  <ul className="flex flex-wrap gap-2">
    {pastas.map((pasta) => (
      <li key={pasta.sigla}>
        <button
          type="button"
          title={pasta.nome}
          aria-label={`${pasta.sigla}, ${pasta.nome}`}
          onClick={() => onSelectPasta(pasta.sigla)}
          className="min-h-11 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          {pasta.sigla}
        </button>
      </li>
    ))}
  </ul>
);

interface SituacaoPastasProps {
  pastas: ApiPrefeitaSemaforoPasta[];
  /** false enquanto a situação não veio do servidor: falta de resposta não é falta de número. */
  carregada: boolean;
  /** null enquanto as metas não foram lidas do servidor. */
  metas: OkrSalvoPasta[] | null;
  filtro: FiltroSituacao;
  onFiltrar: (filtro: FiltroSituacao) => void;
  onSelectPasta: (sigla: string) => void;
}

/** As 24 Pastas em uma lista: situação, motivo, metas e o que está pendente. */
export const SituacaoPastas: React.FC<SituacaoPastasProps> = ({
  pastas,
  carregada,
  metas,
  filtro,
  onFiltrar,
  onSelectPasta,
}) => {
  const pendencias = usePendencias();
  if (!carregada) {
    return (
      <section className={`${CARTAO} space-y-3`}>
        <div>
          <h2 className={TITULO}>{SITUACAO_NAO_CARREGADA}</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Ela aparece aqui quando o servidor responder. Você já pode abrir cada Pasta.
          </p>
        </div>
        <BotoesPastas pastas={pastas} onSelectPasta={onSelectPasta} />
      </section>
    );
  }
  const metasDe = (sigla: string) => metas?.filter((m) => m.pastaSigla === sigla).length ?? 0;
  const ordem = (p: ApiPrefeitaSemaforoPasta) => SITUACOES_PASTA.indexOf(p.semaforo_status);
  const visiveis = pastas
    .filter((p) => filtro === 'TODAS' || p.semaforo_status === filtro)
    .sort(
      (a, b) =>
        Number(pendencias.has(b.sigla)) - Number(pendencias.has(a.sigla)) || ordem(a) - ordem(b)
    );
  // Pasta sem cor entra na lista quando há algo a mostrar; as outras ficam nos botões de baixo.
  const temLinha = (p: ApiPrefeitaSemaforoPasta) =>
    p.semaforo_status !== 'SEM_DADOS' ||
    numeroProprio(p) !== null ||
    p.indicadores.some((ind) => ind.desatualizado) || pendencias.has(p.sigla) || metasDe(p.sigla) > 0;
  const linhas = visiveis.filter(temLinha);
  const semLinha = visiveis.filter((p) => !temLinha(p));
  const semNumero = semLinha.filter((p) => !ehGabinete(p));
  const gabinetes = semLinha.filter(ehGabinete);

  return (
    <div className="space-y-5">
      <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
        {(['TODAS', ...SITUACOES_PASTA] as const).map((opcao) => {
          const total =
            opcao === 'TODAS'
              ? pastas.length
              : pastas.filter((p) => p.semaforo_status === opcao && !ehGabinete(p)).length;
          return (
            <button
              key={opcao}
              type="button"
              aria-pressed={filtro === opcao}
              onClick={() => onFiltrar(opcao)}
              className={`min-h-11 px-4 rounded-full border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                filtro === opcao
                  ? 'bg-teal-100 border-teal-700 text-teal-900'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {opcao === 'TODAS' ? 'Todas' : rotuloSituacao(opcao, total)}, {total}
            </button>
          );
        })}
      </div>

      {linhas.length > 0 && (
        <ul className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-5 py-2 divide-y divide-slate-200">
          {linhas.map((pasta) => {
            const cor = COR_SITUACAO_PASTA[pasta.semaforo_status];
            const totalMetas = metasDe(pasta.sigla);
            const pendente = pendencias.get(pasta.sigla);
            return (
              <li key={pasta.sigla}>
                <button
                  type="button"
                  onClick={() => onSelectPasta(pasta.sigla)}
                  className="group w-full py-4 text-left grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 items-center lg:grid-cols-[minmax(0,13rem)_8.5rem_minmax(0,1fr)_5rem_auto] xl:grid-cols-[minmax(0,17rem)_10rem_minmax(0,1fr)_6rem_auto] focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                >
                  <span className="text-base font-bold text-slate-900 leading-snug group-hover:underline">
                    {pasta.nome} <span className={SIGLA}>{pasta.sigla}</span>
                  </span>
                  <span
                    className={`justify-self-start rounded-md px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${cor.fundo} ${cor.texto}`}
                  >
                    {rotuloDaPasta(pasta)}
                  </span>
                  <span className="col-span-2 lg:col-span-1 text-sm text-slate-700 leading-snug">
                    {motivoCurto(pasta)}
                    {pendente && (
                      <strong className="block font-semibold text-amber-900">
                        {pendente.join(' e ')}
                      </strong>
                    )}
                  </span>
                  <span className="text-sm text-slate-600 tabular-nums">
                    {metas === null
                      ? ''
                      : totalMetas === 0
                        ? 'Sem meta'
                        : contar(totalMetas, 'meta', 'metas')}
                  </span>
                  <ChevronRight
                    className="hidden lg:block w-5 h-5 text-slate-500"
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {semNumero.length > 0 && (
        <section className={`${CARTAO} space-y-3`}>
          <div>
            <h2 className={TITULO}>
              {contar(semNumero.length, 'Pasta sem número próprio', 'Pastas sem número próprio')}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Falta um número que meça o trabalho delas. Mesmo assim, todas podem ter metas.
            </p>
          </div>
          <BotoesPastas pastas={semNumero} onSelectPasta={onSelectPasta} />
        </section>
      )}

      {gabinetes.length > 0 && (
        <section className={`${CARTAO} space-y-3`}>
          <div>
            <h2 className={TITULO}>{contar(gabinetes.length, 'gabinete', 'gabinetes')}</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Não são medidos por indicador e ficam fora da contagem. Também podem ter metas.
            </p>
          </div>
          <BotoesPastas pastas={gabinetes} onSelectPasta={onSelectPasta} />
        </section>
      )}
    </div>
  );
};
