import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { NumeroComAno } from '../components/dados/NumeroComAno';
import { SemDado } from '../components/dados/SemDado';
import { CARTAO, LINK, TITULO } from '../components/prefeita/estilos';
import {
  APOIO_BASE,
  APOIO_NA_CIDADE,
  OUVIDORIA_POR_BAIRRO,
  PESQUISA_POR_BAIRRO,
  juntarBairros,
  type LinhaDoBairro,
  type OuvidoriaDoBairro,
  type PesquisaDoBairro,
} from '../data/percepcaoPorBairro';
import { LinkInterno } from '../navegacao/LinkInterno';
import { semAcento } from '../utils/texto';

const CAMPO =
  'block w-full min-h-11 mt-1 px-3 text-sm font-normal bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700';

const inteiro = (n: number) => n.toLocaleString('pt-BR');
const umaCasa = (n: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const arredondar = (n: number) => Math.round(n * 10) / 10;

const CIDADE = arredondar(APOIO_NA_CIDADE.percentual ?? 0);

/** Diferença entre os números como aparecem na tela, para a conta fechar. */
function diferencaDaCidade(apoio: number): string {
  const pontos = arredondar(arredondar(apoio) - CIDADE);
  if (pontos === 0) return 'igual';
  return `${pontos > 0 ? '+' : '−'}${umaCasa(Math.abs(pontos))}`;
}

const ORDENS = {
  maior: 'Maior apoio primeiro',
  menor: 'Menor apoio primeiro',
  nome: 'Nome do bairro',
} as const;
type Ordem = keyof typeof ORDENS;

const porNome = (a: LinhaDoBairro, b: LinhaDoBairro) => a.bairro.localeCompare(b.bairro, 'pt-BR');

/** Bairro sem o dado fica no fim, nas duas direções. */
function ordenar(linhas: LinhaDoBairro[], ordem: Ordem): LinhaDoBairro[] {
  if (ordem === 'nome') return [...linhas].sort(porNome);
  const sinal = ordem === 'maior' ? -1 : 1;
  return [...linhas].sort((a, b) => {
    if (a.apoio === null || b.apoio === null) {
      return Number(a.apoio === null) - Number(b.apoio === null) || porNome(a, b);
    }
    return sinal * (a.apoio - b.apoio) || porNome(a, b);
  });
}

export interface PercepcaoProps {
  ouvidoria?: { ano: number; bairros: OuvidoriaDoBairro[] } | null;
  pesquisa?: { ano: number; bairros: PesquisaDoBairro[] } | null;
}

export const Percepcao: React.FC<PercepcaoProps> = ({
  ouvidoria = OUVIDORIA_POR_BAIRRO,
  pesquisa = PESQUISA_POR_BAIRRO,
}) => {
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('maior');
  const linhas = useMemo(
    () => juntarBairros(APOIO_BASE.bairros, ouvidoria?.bairros, pesquisa?.bairros),
    [ouvidoria, pesquisa]
  );
  const visiveis = ordenar(
    linhas.filter((l) => semAcento(l.bairro).includes(semAcento(busca))),
    ordem
  );
  const respostas = pesquisa?.bairros.reduce((soma, b) => soma + b.respostas, 0) ?? 0;
  const satisfeitos = pesquisa?.bairros.reduce((soma, b) => soma + b.satisfeitos, 0) ?? 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Percepção da população</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-700">O que cada bairro diz da gestão.</p>
      </header>

      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <li className={`${CARTAO} space-y-2`}>
          <h2 className={TITULO}>Apoio base</h2>
          <NumeroComAno valor={CIDADE} unidade="%" ano={APOIO_BASE.ano} tamanho="destaque" />
          <p className="text-sm text-slate-700">
            {inteiro(APOIO_NA_CIDADE.votos)} votos em Adriano Silva e Rejane Gambin
          </p>
        </li>
        <li className={`${CARTAO} space-y-2`}>
          <h2 className={TITULO}>Ouvidoria por bairro</h2>
          {ouvidoria ? (
            <NumeroComAno
              valor={ouvidoria.bairros.reduce((soma, b) => soma + b.manifestacoes, 0)}
              unidade="registros"
              ano={ouvidoria.ano}
              tamanho="destaque"
            />
          ) : (
            <SemDado motivo="Falta a base da Ouvidoria com o bairro de cada registro" />
          )}
          <LinkInterno
            para={{ secao: 'ouvidoria' }}
            className={`${LINK} flex min-h-11 items-center lg:min-h-8`}
          >
            Ver a Ouvidoria da cidade toda
          </LinkInterno>
        </li>
        <li className={`${CARTAO} space-y-2`}>
          <h2 className={TITULO}>Pesquisa de satisfação</h2>
          {pesquisa && respostas > 0 ? (
            <>
              <NumeroComAno
                valor={arredondar((satisfeitos / respostas) * 100)}
                unidade="%"
                ano={pesquisa.ano}
                tamanho="destaque"
              />
              <p className="text-sm text-slate-700">satisfeitos, em {inteiro(respostas)} respostas</p>
            </>
          ) : (
            <SemDado motivo="A pesquisa ainda não começou" />
          )}
        </li>
      </ul>

      <section className={CARTAO} aria-labelledby="bairro-por-bairro">
        <h2 id="bairro-por-bairro" className={TITULO}>
          Bairro por bairro
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <label className="text-sm font-semibold text-slate-900">
            Buscar bairro
            <span className="relative block">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className={`${CAMPO} pl-9`}
              />
            </span>
          </label>
          <label className="text-sm font-semibold text-slate-900">
            Ordem
            <select value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className={CAMPO}>
              {Object.entries(ORDENS).map(([id, nome]) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
          </label>
        </div>
        {visiveis.length === 0 ? (
          <p className="mt-4 text-sm text-slate-700">Nenhum bairro com esse nome.</p>
        ) : (
          <div className="coluna-fixa mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums text-slate-800">
              <thead className="text-xs text-slate-600">
                <tr>
                  <th scope="col" className="py-2 pr-2 font-semibold">Bairro</th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">Apoio base</th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">Diferença da cidade, em pontos</th>
                  <th scope="col" className="py-2 pl-2 text-right font-semibold">Votos</th>
                  {ouvidoria && (
                    <>
                      <th scope="col" className="py-2 pl-4 text-right font-semibold">Ouvidoria</th>
                      <th scope="col" className="py-2 pl-4 font-semibold">Principal assunto</th>
                    </>
                  )}
                  {pesquisa && (
                    <th scope="col" className="py-2 pl-4 text-right font-semibold">Satisfeitos na pesquisa</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {visiveis.map((l) => (
                  <tr key={l.bairro} className="border-t border-slate-200">
                    <th scope="row" className="py-2.5 pr-2 font-medium text-slate-900">{l.bairro}</th>
                    <td className="px-2 text-right font-semibold text-slate-900">
                      {l.apoio === null ? <SemDado /> : `${umaCasa(l.apoio)}%`}
                    </td>
                    <td className="px-2 text-right">{l.apoio !== null && diferencaDaCidade(l.apoio)}</td>
                    <td className="pl-2 text-right">{l.votos !== null && inteiro(l.votos)}</td>
                    {ouvidoria && (
                      <>
                        <td className="pl-4 text-right">
                          {l.manifestacoes === null ? <SemDado /> : inteiro(l.manifestacoes)}
                        </td>
                        <td className="pl-4">{l.principalAssunto}</td>
                      </>
                    )}
                    {pesquisa && (
                      <td className="pl-4 text-right">
                        {l.satisfacao === null ? (
                          <SemDado />
                        ) : (
                          `${umaCasa(l.satisfacao)}% de ${inteiro(l.respostas ?? 0)}`
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-slate-600">
          TSE, eleição para prefeito de {APOIO_BASE.ano}, 1º turno: parte dos votos válidos, pelo bairro
          do local de votação ({APOIO_NA_CIDADE.locais} locais).
        </p>
      </section>
    </div>
  );
};

/** O que a população diz da gestão, por bairro: urna, Ouvidoria e pesquisa. */
export const PercepcaoView: React.FC = () => (
  <SoJoinville titulo="Percepção da população" texto="Por enquanto, os votos por bairro são só de Joinville.">
    <Percepcao />
  </SoJoinville>
);
