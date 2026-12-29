import React from 'react';
import {
  useArrecadacao,
  type EconomiaCidade,
  type FiltrosArrecadacao,
  type MedidaEconomica,
} from '../../services/arrecadacaoApi';
import { CARTAO, RodapeFontes, SemResposta, percentual, posicaoTexto } from './comuns';

function formatar(valor: number | null, unidade: MedidaEconomica['unidade']): string {
  if (valor === null) return 'Sem dado';
  if (unidade === 'pct') return percentual(valor);
  if (unidade === 'reais') return `R$ ${valor.toLocaleString('pt-BR')}`;
  return valor.toLocaleString('pt-BR');
}

export const EconomiaArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<EconomiaCidade>('economia', filtros);
  if (!dados) return <SemResposta carregando={carregando} />;
  const { cidade, historico } = dados;
  const primeiro = historico[0];
  const ultimo = historico[historico.length - 1];

  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">
          Receita ao lado do tamanho da economia
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {dados.grupo.descricao}. Cada linha usa receita e economia do mesmo ano. A posição 1 é o
          maior valor, menos onde está escrito que a ordem vai do menor para o maior. Nenhuma das duas
          diz o que é bom ou ruim. O IBGE publica o PIB com cerca de dois anos de atraso.
        </p>
        <div className="mt-3 overflow-x-auto coluna-fixa">
          <table className="w-full text-sm tabular-nums whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                <th className="py-2 pr-3 text-left font-medium">Medida</th>
                <th className="py-2 px-3 font-medium">{cidade.nome}</th>
                <th className="py-2 px-3 font-medium">Cidade do meio entre as outras</th>
                <th className="py-2 px-3 font-medium">Posição</th>
                <th className="py-2 pl-3 font-medium">Com dado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-right text-slate-700">
              {dados.medidas.map((m) => (
                <tr key={m.id}>
                  <th className="py-2.5 pr-3 text-left font-semibold text-slate-900 whitespace-normal min-w-32">
                    {m.nome}
                    <span className="block text-xs font-normal text-slate-500">
                      {m.ano}
                      {m.natureza === 'aproximacao' && ', aproximação'}
                    </span>
                  </th>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {formatar(m.valor, m.unidade)}
                  </td>
                  <td className="py-2.5 px-3">{formatar(m.mediana, m.unidade)}</td>
                  <td className="py-2.5 px-3">{posicaoTexto(m)}</td>
                  <td className="py-2.5 pl-3">
                    {m.n} de {m.N}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 space-y-1 text-xs text-slate-600 leading-relaxed">
          <p>
            As aproximações contam empresas, órgãos públicos e entidades de todos os setores, sem os
            microempreendedores individuais. Elas não mostram quantos pagam ISS nem quanto cada um
            paga.
          </p>
          <p>
            Receita baixa em relação à economia pode vir de imposto menor, de muita indústria (que
            paga mais ICMS do que ISS) ou de cobrança a melhorar. Estes números não separam as causas.
          </p>
        </div>
      </section>

      {primeiro && ultimo && (
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            Estabelecimentos e pessoas ocupadas em {cidade.nome}
          </h2>
          <div className="mt-3 overflow-x-auto coluna-fixa">
            <table className="w-full max-w-xl text-sm tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                  <th className="py-2 pr-3 text-left font-medium">Ano</th>
                  <th className="py-2 px-3 font-medium">Estabelecimentos</th>
                  <th className="py-2 pl-3 font-medium">Pessoas ocupadas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                {historico.map((h) => (
                  <tr key={h.ano}>
                    <th className="py-2 pr-3 text-left font-semibold text-slate-900">{h.ano}</th>
                    <td className="py-2 px-3">{h.estabelecimentos.toLocaleString('pt-BR')}</td>
                    <td className="py-2 pl-3">
                      {h.pessoas_ocupadas?.toLocaleString('pt-BR') ?? 'Sem dado'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            A série começa em {primeiro.ano}, porque o IBGE mudou o método do cadastro.
          </p>
        </section>
      )}
      <RodapeFontes fontes={dados.fontes} />
    </div>
  );
};
