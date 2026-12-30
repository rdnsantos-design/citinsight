import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { BOTAO, CARTAO, LINK, TITULO } from '../components/prefeita/estilos';
import {
  ELEICOES,
  nomeDoVotado,
  somar,
  validosEm,
  votosEm,
  type Resultado,
  type Votado,
} from '../data/eleicoes';
import { semAcento } from '../utils/texto';

const CAMPO =
  'block w-full min-h-11 mt-1 px-3 text-sm font-normal bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700';
const POR_VEZ = 20;

const inteiro = (n: number) => n.toLocaleString('pt-BR');
const parte = (n: number, total: number) =>
  total > 0
    ? `${((n / total) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
    : '';

const Cabecalho: React.FC<{ colunas: string[] }> = ({ colunas }) => (
  <thead className="text-xs text-slate-600">
    <tr>
      {colunas.map((nome, i) => (
        <th key={nome} scope="col" className={`py-2 font-semibold ${i === 0 ? 'pr-2' : 'pl-3 text-right'}`}>
          {nome}
        </th>
      ))}
    </tr>
  </thead>
);

/** Onde um candidato teve votos, do bairro em que pesou mais ao em que pesou menos. */
const PorBairro: React.FC<{ resultado: Resultado; votado: Votado; onVoltar: () => void }> = ({
  resultado,
  votado,
  onVoltar,
}) => {
  const total = somar(votado.votos);
  const linhas = resultado.bairros
    .map((bairro, i) => ({ bairro, votos: votado.votos[i], validos: validosEm(resultado, i) }))
    .sort((a, b) => b.votos / b.validos - a.votos / a.validos || a.bairro.localeCompare(b.bairro, 'pt-BR'));
  return (
    <section className={CARTAO} aria-labelledby="votado">
      <button type="button" onClick={onVoltar} className={`${LINK} inline-flex min-h-11 items-center gap-1.5`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Todos os candidatos
      </button>
      <h2 id="votado" className={TITULO}>{nomeDoVotado(votado)}</h2>
      <p className="mt-0.5 text-sm text-slate-700">
        {[votado.nome && votado.partido, votado.situacao, votado.aviso, `${inteiro(total)} votos na cidade`]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <table className="mt-3 w-full text-left text-sm tabular-nums text-slate-800">
        <Cabecalho colunas={['Bairro', 'Votos', 'Parte dos válidos do bairro']} />
        <tbody>
          {linhas.map((l) => (
            <tr key={l.bairro} className="border-t border-slate-200">
              <th scope="row" className="py-2.5 pr-2 font-medium text-slate-900">{l.bairro}</th>
              <td className="pl-3 text-right">{inteiro(l.votos)}</td>
              <td className="pl-3 text-right font-semibold text-slate-900">
                {votado.valido && parte(l.votos, l.validos)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

const Votacao: React.FC<{ resultado: Resultado }> = ({ resultado }) => {
  const [bairro, setBairro] = useState<number | null>(null);
  const [busca, setBusca] = useState('');
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const [aberto, setAberto] = useState<Votado | null>(null);

  // O lugar é o do bairro escolhido, e continua o mesmo quando a busca esconde os outros.
  const emOrdem = useMemo(
    () =>
      resultado.candidatos
        .map((votado) => ({ votado, votos: votosEm(votado.votos, bairro) }))
        .sort((a, b) => b.votos - a.votos || nomeDoVotado(a.votado).localeCompare(nomeDoVotado(b.votado), 'pt-BR')),
    [resultado, bairro]
  );
  const validos = validosEm(resultado, bairro);
  const termo = semAcento(busca);
  const achados = emOrdem.filter(({ votado }) =>
    semAcento(`${nomeDoVotado(votado)} ${votado.partido} ${votado.numero}`).includes(termo)
  );

  if (aberto) return <PorBairro resultado={resultado} votado={aberto} onVoltar={() => setAberto(null)} />;

  return (
    <section className={CARTAO} aria-label="Resultado">
      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <label className="text-sm font-semibold text-slate-900">
          Bairro
          <select
            value={bairro ?? ''}
            onChange={(e) => setBairro(e.target.value === '' ? null : Number(e.target.value))}
            className={CAMPO}
          >
            <option value="">Cidade toda</option>
            {resultado.bairros.map((nome, i) => (
              <option key={nome} value={i}>{nome}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-900">
          Candidato, número ou partido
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
      </div>
      <p className="mt-4 text-sm text-slate-700">
        {inteiro(validos)} votos válidos, {inteiro(votosEm(resultado.brancos, bairro))} brancos e{' '}
        {inteiro(votosEm(resultado.nulos, bairro))} nulos.
      </p>
      {achados.length === 0 ? (
        <p className="mt-4 text-sm text-slate-700">Ninguém encontrado com essa busca.</p>
      ) : (
        <table className="mt-2 w-full text-left text-sm tabular-nums text-slate-800">
          <Cabecalho colunas={['Candidato', 'Votos', 'Válidos']} />
          <tbody>
            {achados.slice(0, mostrar).map(({ votado, votos }) => (
              <tr key={votado.numero} className="border-t border-slate-200">
                <th scope="row" className="py-2 pr-2 font-normal">
                  <button
                    type="button"
                    onClick={() => setAberto(votado)}
                    className={`${LINK} min-h-11 lg:min-h-0`}
                  >
                    {nomeDoVotado(votado)}
                    <span className="sr-only">: ver por bairro</span>
                  </button>
                  <span className="block text-xs text-slate-600">
                    {[votado.nome && votado.partido, votado.situacao, votado.aviso]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </th>
                <td className="pl-3 text-right">{inteiro(votos)}</td>
                <td className="pl-3 text-right font-semibold text-slate-900">
                  {votado.valido && parte(votos, validos)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {achados.length > mostrar && (
        <button type="button" onClick={() => setMostrar(achados.length)} className={`${BOTAO} mt-4`}>
          Mostrar todos os {achados.length}
        </button>
      )}
    </section>
  );
};

const Eleicoes: React.FC = () => {
  const [id, setId] = useState(ELEICOES[0].id);
  const [lido, setLido] = useState<{ id: string; resultado: Resultado | null } | null>(null);
  const eleicao = ELEICOES.find((e) => e.id === id) ?? ELEICOES[0];

  useEffect(() => {
    let vale = true;
    eleicao
      .carregar()
      .then((m) => vale && setLido({ id: eleicao.id, resultado: m.default }))
      .catch(() => vale && setLido({ id: eleicao.id, resultado: null }));
    return () => {
      vale = false;
    };
  }, [eleicao]);
  const atual = lido?.id === eleicao.id ? lido : null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Eleições</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-700">
          Em quem cada bairro votou. Abra um candidato para ver os votos dele bairro por bairro.
        </p>
      </header>
      <div role="group" aria-label="Cargo" className="flex flex-wrap gap-2">
        {ELEICOES.map((e) => (
          <button
            key={e.id}
            type="button"
            aria-pressed={e.id === id}
            onClick={() => setId(e.id)}
            className={
              e.id === id
                ? 'min-h-11 rounded-lg border border-teal-700 bg-teal-700 px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700'
                : BOTAO
            }
          >
            {e.cargo} ({e.ano})
          </button>
        ))}
      </div>
      {atual?.resultado ? (
        <Votacao key={atual.id} resultado={atual.resultado} />
      ) : (
        <p className="text-sm text-slate-700" role="status">
          {atual ? 'Não foi possível abrir este resultado. Recarregue a página.' : 'Abrindo…'}
        </p>
      )}
      <p className="text-xs text-slate-600">
        TSE, {eleicao.ano}
        {atual?.resultado && `, ${atual.resultado.turno}º turno`}. O bairro é o do local de votação.{' '}
        {eleicao.nota}
      </p>
    </div>
  );
};

/** Consulta aos votos por bairro. Não alimenta semáforo, prioridade, meta nem a IA. */
export const EleicoesView: React.FC = () => (
  <SoJoinville titulo="Eleições" texto="Por enquanto, os votos por bairro são só de Joinville.">
    <Eleicoes />
  </SoJoinville>
);
