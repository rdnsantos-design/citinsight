import React, { useState } from 'react';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type QualidadeReceita,
} from '../../services/arrecadacaoApi';
import { CARTAO, SemResposta, dataBr } from './comuns';

export const QualidadeArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<QualidadeReceita>('qualidade', filtros);
  const [verTodas, setVerTodas] = useState(false);
  if (!dados) return <SemResposta carregando={carregando} />;

  const { criterios_alerta: criterio, cidade } = dados;
  const nomes = new Map(dados.cobertura.map((c) => [c.tributo, c.nome]));
  const ausencias = new Map<string, number[]>();
  for (const c of dados.cobertura) {
    for (const { ano, ausentes } of c.anos) {
      for (const cidadeSemDado of ausentes) {
        const chave = `${c.nome}: ${cidadeSemDado}`;
        ausencias.set(chave, [...(ausencias.get(chave) ?? []), ano]);
      }
    }
  }
  const alertas = dados.alertas
    .filter((a) => verTodas || a.codigo_ibge === cidade.codigo_ibge)
    .sort((a, b) => b.ano - a.ano);

  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">De onde vêm os números</h2>
        <ul className="mt-3 divide-y divide-slate-100">
          {dados.fontes.map((f) => (
            <li
              key={f.conjunto}
              className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 text-sm"
            >
              <a
                href={f.url}
                target="_blank"
                rel="noreferrer"
                className="text-teal-800 underline underline-offset-2"
              >
                {f.fonte}
              </a>
              <span className="text-xs text-slate-500 sm:text-right shrink-0">
                Coletado em {dataBr(f.coletado_em)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 space-y-1.5 text-xs text-slate-600 leading-relaxed">
          <p>
            A receita é a que cada cidade declarou ao Tesouro. A única estimativa é a população, feita
            pelo IBGE fora do ano do Censo. Não há simulação.
          </p>
          <p>
            População: o IBGE não estimou 2023, e o valor por habitante desse ano usa a de 2024. De
            2019 a 2021 as estimativas são anteriores ao Censo de 2022, que encontrou menos gente em
            várias cidades. Por isso, a variação por habitante de 2021 para 2022 mistura mudança de
            receita e mudança de contagem.
          </p>
          <p>
            Contas: em 2022 o Tesouro mudou o código do ISS, do IPTU e do ITBI. A série junta o
            código antigo e o novo do mesmo imposto.
          </p>
        </div>
      </section>

      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">Cidades com dado, por ano</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {dados.grupo.descricao}: {dados.grupo.total} cidades.
        </p>
        <div className="mt-3 overflow-x-auto coluna-fixa">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 pr-4 text-left font-medium">Tributo</th>
                {dados.anos_disponiveis.map((ano) => (
                  <th key={ano} className="py-2 px-2 text-right font-medium">
                    {ano}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dados.cobertura.map((c) => (
                <tr key={c.tributo}>
                  <th className="py-2 pr-4 text-left font-medium text-slate-900 whitespace-nowrap">
                    {c.nome}
                  </th>
                  {c.anos.map((a) => (
                    <td
                      key={a.ano}
                      className={`py-2 px-2 text-right tabular-nums ${
                        a.n < a.N ? 'font-semibold text-amber-800' : 'text-slate-600'
                      }`}
                    >
                      {a.n}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ausencias.size > 0 && (
          <div className="mt-3 text-xs text-slate-600 space-y-1">
            <p className="font-medium text-slate-900">
              Quem não informou a conta ao Tesouro (fica sem dado, e não zero):
            </p>
            {[...ausencias].map(([chave, anos]) => (
              <p key={chave}>
                {chave}, {anos.length === dados.anos_disponiveis.length ? 'todos os anos' : anos.join(', ')}
              </p>
            ))}
          </div>
        )}
      </section>

      <section className={CARTAO}>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Valores fora do comum</h2>
            <p className="mt-0.5 text-xs text-slate-500 max-w-2xl">
              Aparecem como estão na fonte, sem correção. O aviso surge quando o valor sobe mais de{' '}
              {criterio.variacao_alta_pct}% ou cai mais de {-criterio.variacao_queda_pct}% em um ano,
              quando mais de {criterio.deducao_pct}% do bruto é deduzido ou quando a soma dos
              tributos fica a mais de {criterio.diferenca_soma_pct}% do total.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={verTodas}
            onClick={() => setVerTodas((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap self-start"
          >
            {verTodas
              ? `Ver só ${cidade.nome}`
              : `Ver todas as cidades (${dados.alertas.length} avisos)`}
          </button>
        </div>
        {alertas.length === 0 ? (
          <p className="mt-4 text-sm text-slate-600">Nenhum aviso para {cidade.nome}.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 text-sm max-h-[28rem] overflow-y-auto">
            {alertas.map((a) => (
              <li
                key={`${a.codigo_ibge}-${a.ano}-${a.tributo}-${a.tipo}`}
                className="py-2 sm:grid sm:grid-cols-[4rem_1.2fr_1fr_2fr] sm:gap-4"
              >
                <span className="tabular-nums text-slate-500">{a.ano} </span>
                <span className="font-medium text-slate-900">{a.cidade}</span>
                <span className="block text-slate-600">{nomes.get(a.tributo)}</span>
                <span className="block text-slate-700">{a.texto}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
