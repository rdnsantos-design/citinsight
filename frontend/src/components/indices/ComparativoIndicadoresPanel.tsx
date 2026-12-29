import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, Search } from 'lucide-react';
import {
  type ComparativoIndice,
  type LinhaComparativo,
  formatarValorComparativo,
  montarLinhas,
  valorDaCidade,
} from '../../data/comparativoIndicadores';
import { SeloDesatualizado } from '../dados/DadoDesatualizado';

interface ComparativoIndicadoresPanelProps {
  dados: ComparativoIndice;
  /** Mostra só os indicadores desta Pasta, sem o filtro. */
  pastaFixa?: string;
  titulo?: string;
  descricao?: string;
}

type Ordem = 'pior' | 'melhor' | 'indice';

const IBGE_JOINVILLE = '4209102';

const CLASSE_CAMPO =
  'h-9 px-3 text-xs text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700';

function semAcento(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function classePosicao(posicao: number, comDado: number): string {
  if (posicao <= comDado / 3) return 'bg-emerald-50 border-emerald-200 text-emerald-800';
  if (posicao > (comDado * 2) / 3) return 'bg-rose-50 border-rose-200 text-rose-800';
  return 'bg-slate-100 border-slate-200 text-slate-800';
}

function descreverEvolucao(linha: LinhaComparativo): { texto: string; classe: string } | null {
  const { valorFoco: atual, valorAnteriorFoco: antes, indicador } = linha;
  if (atual === null || antes === null) return null;
  if (atual === antes) return { texto: 'igual', classe: 'text-slate-600' };
  const melhorou = indicador.polaridade === 'maior_melhor' ? atual > antes : atual < antes;
  return melhorou
    ? { texto: 'melhorou', classe: 'text-emerald-700' }
    : { texto: 'piorou', classe: 'text-rose-700' };
}

export const ComparativoIndicadoresPanel: React.FC<ComparativoIndicadoresPanelProps> = ({
  dados,
  pastaFixa,
  titulo,
  descricao,
}) => {
  const [cidadeIbge, setCidadeIbge] = useState('');
  const [pasta, setPasta] = useState(pastaFixa ?? '');
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('pior');
  const [aberto, setAberto] = useState<string | null>(null);

  const linhas = useMemo(() => montarLinhas(dados), [dados]);
  const pastas = useMemo(
    () => Array.from(new Set(dados.indicadores.map((i) => i.pasta))).sort(),
    [dados]
  );
  const outrasCidades = useMemo(
    () =>
      dados.cidades
        .filter((c) => c.ibge !== IBGE_JOINVILLE)
        .sort((a, b) => a.nome.localeCompare(b.nome)),
    [dados]
  );
  const cidade = outrasCidades.find((c) => c.ibge === cidadeIbge) ?? null;
  const totalGrupo = dados.cidades.filter((c) => c.mesmoPorte).length;

  const visiveis = useMemo(() => {
    const termo = semAcento(busca.trim());
    const filtradas = linhas.filter(
      ({ indicador }) =>
        (!pasta || indicador.pasta === pasta) &&
        (!termo || semAcento(`${indicador.nome} ${indicador.pilar}`).includes(termo))
    );
    if (ordem === 'indice') return filtradas;
    const relativa = (l: LinhaComparativo) =>
      l.posicaoFoco === null ? null : l.posicaoFoco / l.comDado;
    return [...filtradas].sort((a, b) => {
      const ra = relativa(a);
      const rb = relativa(b);
      if (ra === null || rb === null) return ra === rb ? 0 : ra === null ? 1 : -1;
      return ordem === 'pior' ? rb - ra : ra - rb;
    });
  }, [linhas, pasta, busca, ordem]);

  return (
    <section
      aria-label={titulo ?? `Comparação por indicador do ${dados.indice}`}
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-0.5">
        <h2 className="text-base font-semibold text-slate-900">
          {titulo ?? `Comparar cada indicador com outras cidades (${dados.indice})`}
        </h2>
        {descricao && <p className="text-xs text-slate-700">{descricao}</p>}
        <p className="text-xs text-slate-600">
          A posição e a cidade do meio consideram as {totalGrupo} cidades de 500 mil a 1 milhão de
          habitantes, contando Joinville. Clique em um indicador para ver todas.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <label className="space-y-1 text-[11px] font-semibold text-slate-600">
          <span>Comparar com</span>
          <select
            value={cidadeIbge}
            onChange={(e) => setCidadeIbge(e.target.value)}
            className={`${CLASSE_CAMPO} w-full font-medium`}
          >
            <option value="">Só a cidade do meio do grupo</option>
            <optgroup label="Mesmo porte de Joinville">
              {outrasCidades
                .filter((c) => c.mesmoPorte)
                .map((c) => (
                  <option key={c.ibge} value={c.ibge}>
                    {c.nome}/{c.uf}
                  </option>
                ))}
            </optgroup>
            {outrasCidades.some((c) => !c.mesmoPorte) && (
              <optgroup label="Outras referências (fora da posição)">
                {outrasCidades
                  .filter((c) => !c.mesmoPorte)
                  .map((c) => (
                    <option key={c.ibge} value={c.ibge}>
                      {c.nome}/{c.uf}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>
        </label>
        {!pastaFixa && (
          <label className="space-y-1 text-[11px] font-semibold text-slate-600">
            <span>Pasta</span>
            <select
              value={pasta}
              onChange={(e) => setPasta(e.target.value)}
              className={`${CLASSE_CAMPO} w-full font-medium`}
            >
              <option value="">Todas as Pastas</option>
              {pastas.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="space-y-1 text-[11px] font-semibold text-slate-600">
          <span>Ordem</span>
          <select
            value={ordem}
            onChange={(e) => setOrdem(e.target.value as Ordem)}
            className={`${CLASSE_CAMPO} w-full font-medium`}
          >
            <option value="pior">Onde Joinville está pior</option>
            <option value="melhor">Onde Joinville está melhor</option>
            <option value="indice">Ordem do índice</option>
          </select>
        </label>
        <label className="space-y-1 text-[11px] font-semibold text-slate-600">
          <span>Buscar</span>
          <span className="relative block">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Indicador ou tema"
              className={`${CLASSE_CAMPO} w-full pl-8 font-normal`}
            />
          </span>
        </label>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <th className="py-2.5 px-3 min-w-[230px]">Indicador</th>
              <th className="py-2.5 px-3">Pasta</th>
              <th className="py-2.5 px-3 text-right">Joinville</th>
              <th className="py-2.5 px-3 text-right">Cidade do meio</th>
              {cidade && <th className="py-2.5 px-3 text-right">{cidade.nome}</th>}
              <th className="py-2.5 px-3">Melhor do grupo</th>
              <th className="py-2.5 px-3 text-right">Posição</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visiveis.map((linha) => {
              const { indicador } = linha;
              const expandido = aberto === indicador.nome;
              const correcao = indicador.correcoes[IBGE_JOINVILLE];
              const lideres = indicador.naoComparavel
                ? []
                : linha.ranking.filter((r) => r.posicao === 1);
              const valor = (v: number | null) => formatarValorComparativo(v, indicador.unidade);
              const evolucao = descreverEvolucao(linha);
              return (
                <React.Fragment key={indicador.nome}>
                  <tr className="hover:bg-slate-50/80 transition-colors align-top">
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        aria-expanded={expandido}
                        onClick={() => setAberto(expandido ? null : indicador.nome)}
                        className="flex items-start gap-1.5 text-left font-medium text-slate-900 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700"
                      >
                        {expandido ? (
                          <ChevronDown className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{indicador.nome}</span>
                      </button>
                      <div className="pl-5">
                        <SeloDesatualizado chave={`${dados.indice}:${indicador.nome}`} />
                      </div>
                      <p className="pl-5 text-[11px] text-slate-500">
                        {indicador.naoComparavel
                          ? 'Não compara cidades'
                          : indicador.semJuizo
                          ? 'Posição do maior para o menor'
                          : indicador.polaridade === 'maior_melhor'
                            ? 'Quanto maior, melhor'
                            : 'Quanto menor, melhor'}
                        {['%', 'R$'].includes(indicador.unidade) ? '' : ` · ${indicador.unidade}`} ·{' '}
                        {indicador.ano}
                      </p>
                      <p className="pl-5 text-[11px] font-semibold text-slate-800 tabular-nums sm:hidden">
                        Joinville {valor(linha.valorFoco)}
                        {!indicador.naoComparavel && ` · cidade do meio ${valor(linha.mediana)}`}
                        {linha.posicaoFoco !== null &&
                          ` · ${linha.posicaoFoco}º de ${linha.comDado}`}
                        {evolucao && ` · ${evolucao.texto} desde ${indicador.anterior?.ano}`}
                      </p>
                      {(correcao || indicador.aviso) && (
                        <p className="pl-5 mt-0.5 text-[11px] text-amber-800">
                          {correcao ? correcao.motivo : indicador.aviso}{' '}
                          {correcao && (
                            <a
                              href={correcao.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 underline"
                            >
                              Ver fonte
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{indicador.pasta}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {valor(linha.valorFoco)}
                      {evolucao && (
                        <span className={`block text-[11px] font-medium ${evolucao.classe}`}>
                          {evolucao.texto}
                          <span className="block text-slate-500">
                            {indicador.anterior?.ano}: {valor(linha.valorAnteriorFoco)}
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {indicador.naoComparavel ? '–' : valor(linha.mediana)}
                    </td>
                    {cidade && (
                      <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                        {valor(valorDaCidade(dados, indicador, cidade.ibge))}
                      </td>
                    )}
                    <td className="py-2.5 px-3 text-slate-700">
                      {indicador.naoComparavel
                        ? '–'
                        : lideres.length === 1
                        ? `${lideres[0].cidade.nome}/${lideres[0].cidade.uf}`
                        : `${lideres.length} cidades empatadas`}
                      {lideres.length > 0 && (
                        <span className="tabular-nums text-slate-500 whitespace-nowrap">
                          {' '}
                          ({valor(lideres[0].valor)})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {linha.posicaoFoco === null ? (
                        <span className="text-slate-500">
                          {indicador.naoComparavel ? 'sem posição' : 'sem dado'}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded font-bold border tabular-nums ${
                            indicador.semJuizo
                              ? 'bg-slate-100 border-slate-200 text-slate-800'
                              : classePosicao(linha.posicaoFoco, linha.comDado)
                          }`}
                        >
                          {linha.posicaoFoco}º de {linha.comDado}
                        </span>
                      )}
                    </td>
                  </tr>
                  {expandido && (
                    <tr className="bg-slate-50/70">
                      <td colSpan={cidade ? 7 : 6} className="px-4 py-3">
                        <div className="space-y-2.5 max-w-[calc(100vw-6.5rem)] sm:max-w-none">
                        <p className="text-slate-700">{indicador.descricao}</p>
                        <p className="text-[11px] text-slate-500">
                          Fonte: {indicador.fonte}, {indicador.ano}, via {dados.fonte}. Cidades com
                          dado: {linha.comDado} de {linha.totalGrupo}.
                          {indicador.semEvolucao && ` ${indicador.semEvolucao}`}
                        </p>
                        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1">
                          {linha.ranking.map((r) => (
                            <li
                              key={r.cidade.ibge}
                              className={`flex justify-between gap-2 px-1.5 py-0.5 rounded tabular-nums ${
                                r.cidade.ibge === IBGE_JOINVILLE
                                  ? 'bg-teal-100 font-bold text-teal-900'
                                  : r.cidade.ibge === cidadeIbge
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'text-slate-700'
                              }`}
                            >
                              <span>
                                {!indicador.naoComparavel && `${r.posicao}º `}
                                {r.cidade.nome}/{r.cidade.uf}
                              </span>
                              <span>{valor(r.valor)}</span>
                            </li>
                          ))}
                        </ol>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={cidade ? 7 : 6} className="py-6 text-center text-slate-500">
                  Nenhum indicador encontrado com esses filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-slate-500">
        Fonte: {dados.fonte}. A ligação de cada indicador com a Pasta é uma sugestão, ainda não
        validada.{dados.omitidos && ` ${dados.omitidos}`}
      </p>
    </section>
  );
};
