import React, { useState } from 'react';
import {
  useArrecadacao,
  type ComoFazem,
  type FiltrosArrecadacao,
  type FuncaoDoIss,
} from '../../services/arrecadacaoApi';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { Selecao, dataBr, milhoes } from './comuns';

const TODAS = 'todas';
const TITULO_BLOCO = 'text-base font-bold text-slate-900';
const AVISO = 'mt-1 text-xs text-slate-600 leading-relaxed';
const FONTE = 'text-xs text-teal-800 underline';

const Fonte: React.FC<{ url: string; conferido: boolean }> = ({ url, conferido }) => (
  <>
    <a href={url} target="_blank" rel="noreferrer" className={FONTE}>
      Ver documento
    </a>
    {!conferido && (
      <span className="block text-xs text-slate-600">
        Citado pela pesquisa; ainda não conferido no original.
      </span>
    )}
  </>
);

const Funcao: React.FC<{
  funcao: FuncaoDoIss;
  nomes: Record<string, string>;
  filtrada: boolean;
}> = ({ funcao, nomes, filtrada }) => {
  const comDocumento = [...new Set(funcao.registros.map((r) => nomes[r.cidade]))];
  return (
    <details className="group py-3">
      <summary className="cursor-pointer text-sm">
        <span className="font-medium text-slate-900">{funcao.nome}</span>
        <span className="block pl-4 text-xs text-slate-600">
          {comDocumento.length > 0
            ? `Há documento de ${comDocumento.join(', ')}`
            : 'Nenhum documento achado'}
        </span>
      </summary>
      <ul className="mt-3 space-y-3 pl-4">
        {funcao.registros.map((r) => (
          <li key={r.id} className="text-sm text-slate-700 leading-relaxed">
            <strong className="font-medium text-slate-900">
              {nomes[r.cidade]}, {r.tipo.charAt(0).toLowerCase() + r.tipo.slice(1)}
              {r.data ? ` (${dataBr(r.data)})` : ' (sem data)'}:
            </strong>{' '}
            {r.texto} {r.url && <Fonte url={r.url} conferido={r.conferido_na_fonte} />}
            <span className="block text-xs text-slate-600">{r.limite}</span>
          </li>
        ))}
        {!filtrada && funcao.sem_documento.length > 0 && (
          <li className="text-sm text-slate-700">
            <strong className="font-medium text-slate-900">Não sabemos:</strong>{' '}
            {funcao.sem_documento.map((c) => nomes[c]).join(', ')}.
          </li>
        )}
        {funcao.caso !== 'iss' && (
          <li>
            <LinkInterno
              para={{ secao: 'arrecadacao', caso: funcao.caso }}
              className="text-sm font-medium text-teal-800 underline"
            >
              Abrir a pergunta sobre Joinville
            </LinkInterno>
          </li>
        )}
      </ul>
    </details>
  );
};

const Sistemas: React.FC<{ sistemas: ComoFazem['sistemas'] }> = ({ sistemas }) => (
  <details className="text-sm text-slate-700">
    <summary className="cursor-pointer text-teal-800">
      Ver os sistemas contratados ({sistemas.length})
    </summary>
    <p className={AVISO}>
      Cada contrato cobre coisas e prazos diferentes: os valores não servem para dizer qual sistema é
      mais caro. Valor de contrato também não é valor pago.
    </p>
    <div className="mt-2 overflow-x-auto coluna-fixa">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs text-slate-600">
            <th className="py-2 pr-3 font-medium">Cidade e empresa</th>
            <th className="py-2 px-2 font-medium">O que foi contratado</th>
            <th className="py-2 px-2 font-medium">Prazo</th>
            <th className="py-2 pl-2 font-medium">Valor do contrato</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 align-top">
          {sistemas.map((s) => (
            <tr key={s.url + s.inicio}>
              <th className="py-2 pr-3 text-left font-normal text-slate-900">
                {s.cidade.nome}
                <span className="block text-xs text-slate-600">{s.fornecedor}</span>
              </th>
              <td className="min-w-52 py-2 px-2">
                {s.objeto}. <Fonte url={s.url} conferido={s.conferido_na_fonte} />
              </td>
              <td className="whitespace-nowrap py-2 px-2">
                {dataBr(s.inicio)}
                <span className="block">{s.fim ? `a ${dataBr(s.fim)}` : 'fim não informado'}</span>
              </td>
              <td className="min-w-44 py-2 pl-2">
                {milhoes(s.valor)}
                <span className="block text-xs text-slate-600">{s.cobre}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);

const CidadeEmDetalhe: React.FC<{ detalhe: ComoFazem['cidade_em_detalhe'] }> = ({ detalhe }) => {
  const anos = Object.keys(detalhe.series[0].valores);
  return (
    <details className="text-sm text-slate-700">
      <summary className="cursor-pointer text-teal-800">
        Ver o tamanho do trabalho em {detalhe.cidade.nome}
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-600">
        {[...detalhe.limites, ...detalhe.depois].map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1">
        {detalhe.universo.map((u) => (
          <div key={u.nome} className="flex justify-between gap-4 border-b border-slate-200 py-1">
            <dt>{u.nome}</dt>
            <dd className="font-semibold tabular-nums text-slate-900">
              {u.valor.toLocaleString('pt-BR')}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-right text-xs text-slate-600">
              <th className="py-2 pr-3 text-left font-medium">Documentos no ano</th>
              {anos.map((a) => (
                <th key={a} className="py-2 px-2 font-medium">
                  {a}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-right">
            {detalhe.series.map((s) => (
              <tr key={s.nome}>
                <th className="py-2 pr-3 text-left font-normal text-slate-900">{s.nome}</th>
                {anos.map((a) => (
                  <td key={a} className="whitespace-nowrap py-2 px-2">
                    {s.valores[a]?.toLocaleString('pt-BR') ?? 'Sem dado'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-600">
        Dados de dezembro de {detalhe.ano}. Fonte:{' '}
        <a href={detalhe.url} target="_blank" rel="noreferrer" className={FONTE}>
          {detalhe.fonte}
        </a>
        .
      </p>
    </details>
  );
};

/** Como quatro cidades trabalham o ISS, função por função. Sem nota, contagem ou ordem entre elas. */
export const ComoFazemSecao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados } = useArrecadacao<ComoFazem | null>('como-fazem', filtros);
  const [cidade, setCidade] = useState(TODAS);
  const [tipo, setTipo] = useState(TODAS);
  if (!dados) return null;

  const nomes = Object.fromEntries(dados.cidades.map((c) => [c.codigo_ibge, c.nome]));
  const tipos = [...new Set(dados.funcoes.flatMap((f) => f.registros.map((r) => r.tipo)))].sort();
  const filtrada = cidade !== TODAS || tipo !== TODAS;
  const funcoes = dados.funcoes
    .map((f) => ({
      ...f,
      registros: f.registros.filter(
        (r) => (cidade === TODAS || r.cidade === cidade) && (tipo === TODAS || r.tipo === tipo)
      ),
    }))
    .filter((f) => !filtrada || f.registros.length > 0);

  return (
    <div>
      <h3 className={TITULO_BLOCO}>Como as cidades fazem</h3>
      <p className={AVISO}>{dados.aviso}</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Selecao
          rotulo="Cidade"
          valor={cidade}
          onMudar={setCidade}
          opcoes={[
            { id: TODAS, nome: `As ${dados.cidades.length} cidades` },
            ...dados.cidades.map((c) => ({ id: c.codigo_ibge, nome: c.nome })),
          ]}
        />
        <Selecao
          rotulo="Tipo de documento"
          valor={tipo}
          onMudar={setTipo}
          opcoes={[{ id: TODAS, nome: 'Todos' }, ...tipos.map((t) => ({ id: t, nome: t }))]}
        />
      </div>
      <p className="mt-3 text-xs text-slate-600" aria-live="polite">
        {filtrada
          ? `${funcoes.length} de ${dados.funcoes.length} tarefas com documento neste filtro.`
          : `${dados.funcoes.length} tarefas. Abra uma para ver o que há em cada cidade.`}
      </p>
      <div className="divide-y divide-slate-200">
        {funcoes.map((f) => (
          <Funcao key={f.id} funcao={f} nomes={nomes} filtrada={filtrada} />
        ))}
      </div>
      <div className="mt-3 space-y-3">
        <Sistemas sistemas={dados.sistemas} />
        <CidadeEmDetalhe detalhe={dados.cidade_em_detalhe} />
      </div>
    </div>
  );
};
