import React from 'react';
import {
  useArrecadacao,
  type EmpresasComparadas,
  type FiltrosArrecadacao,
  type ReducaoIss,
  type ReducoesIss,
} from '../../services/arrecadacaoApi';
import { CARTAO, RodapeFontes, dataBr, milhoes, percentual, variacaoTexto } from './comuns';

const vezes = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes`;

const LUGAR = {
  acima: 'Cresceu mais que a maioria',
  no_meio: 'Como a maioria',
  abaixo: 'Cresceu menos que a maioria',
};

const Linha: React.FC<{ nome: string; v: EmpresasComparadas }> = ({ nome, v }) => (
  <tr>
    <th className="py-2 pr-3 text-left font-medium text-slate-900 min-w-[10rem]">{nome}</th>
    <td className="py-2 px-2 whitespace-nowrap">
      {v.inicio.toLocaleString('pt-BR')} para {v.fim.toLocaleString('pt-BR')}
    </td>
    <td className="py-2 px-2 whitespace-nowrap font-semibold text-slate-900">
      {variacaoTexto(v.valor)}
    </td>
    <td className="py-2 px-2 whitespace-nowrap">{variacaoTexto(v.mediana)}</td>
    <td className="py-2 px-2 whitespace-nowrap">
      {v.baixo === null ? 'Sem dado' : `${variacaoTexto(v.baixo)} a ${variacaoTexto(v.alto)}`}
    </td>
    <td className="py-2 px-2">{v.n}</td>
    <td className="py-2 pl-3 text-left whitespace-nowrap">
      {v.lugar === null ? 'Sem comparação' : LUGAR[v.lugar]}
    </td>
  </tr>
);

const Reducao: React.FC<{ r: ReducaoIss; cidade: string }> = ({ r, cidade }) => (
  <li className="py-6 first:pt-0 last:pb-0">
    <p className="text-xs font-medium text-slate-500">
      Desde {dataBr(r.desde)}, de {percentual(r.aliquota_antes)} para {percentual(r.aliquota_depois)}
    </p>
    <h3 className="text-sm font-semibold text-slate-900">{r.titulo}</h3>
    <p className="mt-1 text-sm font-semibold text-slate-900">{r.conclusao.texto}</p>
    <div className="mt-3 overflow-x-auto coluna-fixa">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
            <th className="py-2 pr-3 text-left font-medium">Empresas fora do Simples</th>
            <th className="py-2 px-2 font-medium">{cidade}</th>
            <th className="py-2 px-2 font-medium">Variação</th>
            <th className="py-2 px-2 font-medium">Cidade do meio sem redução</th>
            <th className="py-2 px-2 font-medium">Metade do meio delas</th>
            <th className="py-2 px-2 font-medium">Cidades</th>
            <th className="py-2 pl-3 text-left font-medium">{cidade} ao lado delas</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-right text-slate-700">
          <Linha nome={`Antes: ${r.antes.de} a ${r.antes.ate}`} v={r.antes} />
          <Linha nome={`Depois: ${r.depois.de} a ${r.depois.ate}`} v={r.depois} />
        </tbody>
      </table>
    </div>

    {r.receita && (
      <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
        <p>
          <strong className="text-slate-900">A receita do setor subiu.</strong> Em preços de{' '}
          {r.receita.ano_depois}, foi de {milhoes(r.receita.antes)} em {r.receita.ano_antes} para {milhoes(r.receita.depois)} em{' '}
          {r.receita.ano_depois}, {variacaoTexto(r.receita.variacao)}, mesmo com a
          alíquota menor. Para só empatar, o valor dos serviços tributados teria de ser{' '}
          {vezes(1 + r.equilibrio_pct / 100)} o de antes. Pela nossa conta, foi perto de{' '}
          {vezes(Math.round(1 + r.receita.servicos_variacao / 100))}.
        </p>
        <p className="mt-1 text-xs">
          {r.receita.limite}{' '}
          <a href={r.receita.url} target="_blank" rel="noreferrer" className="underline">
            {r.receita.fonte}
          </a>
        </p>
      </div>
    )}
    {!r.receita && (
      <p className="mt-3 text-sm text-slate-700">
        <strong>Receita do setor:</strong> Sem dado. Para só empatar, o valor dos serviços tributados
        teria de ser {vezes(1 + r.equilibrio_pct / 100)} o de antes.
        {r.estimativa_de_queda && (
          <>
            {' '}
            {r.estimativa_de_queda.texto}{' '}
            <a
              href={r.estimativa_de_queda.url}
              target="_blank"
              rel="noreferrer"
              className="text-teal-800 underline"
            >
              {r.estimativa_de_queda.fonte}
            </a>
          </>
        )}
      </p>
    )}

    <p className="mt-3 text-xs text-slate-600 leading-relaxed">
      {r.limite} {r.fora_da_conta}
    </p>
    <details className="mt-2 text-sm text-slate-700">
      <summary className="cursor-pointer">
        {r.firme
          ? 'O resultado é o mesmo feito de outros jeitos'
          : 'O resultado muda conforme a conta'}
      </summary>
      <div className="mt-2 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-3 text-left font-medium">Outra conta</th>
              <th className="py-2 px-2 font-medium">{cidade}</th>
              <th className="py-2 px-2 font-medium">Variação</th>
              <th className="py-2 px-2 font-medium">Cidade do meio sem redução</th>
              <th className="py-2 px-2 font-medium">Metade do meio delas</th>
              <th className="py-2 px-2 font-medium">Cidades</th>
              <th className="py-2 pl-3 text-left font-medium">{cidade} ao lado delas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {r.outras_leituras.map((o) => (
              <Linha key={o.nome} nome={o.nome} v={o} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-600">
        {cidade}, fora do Simples, em 30 de novembro de cada ano:{' '}
        {r.serie.map((p) => `${p.ano}: ${p.fora}`).join('; ')}.
      </p>
    </details>
  </li>
);

/** Antes e depois de cada redução, ao lado de cidades que seguem com a alíquota antiga. */
export const ReducoesIssSecao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<ReducoesIss>('reducoes', {
    codigo_base: filtros.codigo_base,
  });
  if (!dados || dados.reducoes.length === 0) return null;
  const { nome } = dados.cidade;
  return (
    <section className={`${CARTAO} transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <h2 className="text-base font-semibold text-slate-900">
        Com o ISS menor, apareceram mais empresas?
      </h2>
      <p className="mt-1 text-sm text-slate-700">
        Comparamos as empresas de cada setor em {nome} com as de cidades que seguem cobrando{' '}
        {percentual(dados.reducoes[0].aliquota_antes)}. Se {nome} muda como elas, não dá para
        dizer que foi a redução. Contamos só empresas fora do Simples, porque no Simples e no MEI o imposto
        segue a tabela nacional.
      </p>
      <ul className="mt-5 divide-y divide-slate-200">
        {dados.reducoes.map((r) => (
          <Reducao key={r.id} r={r} cidade={nome} />
        ))}
      </ul>
      <div className="mt-4 space-y-2">
        <p className="text-xs text-slate-600 leading-relaxed">
          A comparação não prova causa, e só uma diferença grande apareceria, porque as cidades variam
          muito entre si. Entram cidades com pelo menos {dados.minimo_de_empresas} empresas do setor na
          partida. Empresa no cadastro pode estar parada. A atividade e a cidade são as de hoje. O
          filtro de cidades desta tela não muda este grupo.
        </p>
        <RodapeFontes fontes={dados.fontes} />
      </div>
    </section>
  );
};
