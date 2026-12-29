import React from 'react';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type TaxasPorTipo,
} from '../../services/arrecadacaoApi';
import { CARTAO, MESES, RodapeFontes, milhoes, moeda, posicaoTexto } from './comuns';

// Os códigos das contas de taxas mudaram em 2022: antes disso, não há a mesma divisão.
export const PRIMEIRO_ANO_TAXAS = 2022;

function nomeSemestre(s: TaxasPorTipo['semestres'][number]): string {
  const fim = s.semestre === 1 ? 6 : 12;
  const parcial = s.ate < fim ? `, até ${MESES[s.ate - 1]}` : '';
  return `${s.semestre}º semestre de ${s.ano}${parcial}`;
}

/** Taxas separadas em fiscalização e serviços, com o aviso sobre a coleta de lixo. */
export const TaxasArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<TaxasPorTipo>('taxas', filtros);
  if (!dados) return null;
  const { cidade, lixo, tipos, semestres } = dados;
  const maior = Math.max(1, ...semestres.map((s) => s.fiscalizacao));

  return (
    <section className={`${CARTAO} transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <h2 className="text-base font-semibold text-slate-900">Taxas por tipo em {dados.ano}</h2>
      <p className="mt-1 text-sm text-slate-700">
        Taxa de fiscalização é a do alvará, da licença e da vigilância. Taxa de serviço é a de um
        serviço prestado a quem paga, como a coleta de lixo.
      </p>
      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        {lixo.cidades} de {lixo.N} cidades informam a coleta de lixo como taxa.{' '}
        {lixo.cidade_informa
          ? `${cidade.nome} é uma delas.`
          : `${cidade.nome} não informa.`}{' '}
        {cidade.codigo_ibge === '4209102' &&
          'Em Joinville, o lixo é cobrado como tarifa pela empresa da coleta e não passa por esta conta. '}
        Por isso, a posição em taxas de serviço não mostra quem cobra bem ou mal.
      </p>

      <div className="mt-4 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-3 text-left font-medium">Tipo</th>
              <th className="py-2 px-2 font-medium">Por habitante</th>
              <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
              <th className="py-2 px-2 font-medium">Posição</th>
              <th className="py-2 px-2 font-medium">Com dado</th>
              <th className="py-2 pl-2 font-medium">Total no ano</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {tipos.map((t) => (
              <tr key={t.tipo}>
                <th
                  className={`py-2 pr-3 text-left ${
                    t.dentro_de ? 'pl-4 font-normal text-slate-700' : 'font-semibold text-slate-900'
                  }`}
                >
                  {t.nome}
                </th>
                <td className="py-2 px-2 whitespace-nowrap text-slate-900">{moeda(t.valor)}</td>
                <td className="py-2 px-2 whitespace-nowrap">{moeda(t.mediana)}</td>
                <td className="py-2 px-2 whitespace-nowrap">{posicaoTexto(t)}</td>
                <td className="py-2 px-2 whitespace-nowrap">
                  {t.n} de {t.N}
                </td>
                <td className="py-2 pl-2 whitespace-nowrap">{milhoes(t.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        As linhas recuadas já estão dentro da linha em negrito acima delas. A conta da cidade do meio usa só as cidades
        que informaram a conta.
      </p>

      {semestres.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-slate-900">
            Taxas de fiscalização de {cidade.nome} por semestre
          </h3>
          <ul className="mt-3 space-y-2">
            {semestres.map((s) => (
              <li
                key={`${s.ano}-${s.semestre}`}
                className="grid grid-cols-1 sm:grid-cols-[14rem_1fr] sm:items-center gap-x-3 gap-y-1 text-xs"
              >
                <span className="text-slate-700">{nomeSemestre(s)}</span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-3 rounded-r bg-teal-700"
                    style={{ width: `${(Math.max(0, s.fiscalizacao) / maior) * 65}%` }}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums text-slate-900 whitespace-nowrap">
                    {milhoes(s.fiscalizacao)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            O segundo semestre de 2025 foi fora do comum, quase todo na conta de inspeção e
            fiscalização geral. O motivo não está nos dados públicos. A posição de 2025 pode parecer
            melhor do que a de um ano comum.
          </p>
        </div>
      )}
      <div className="mt-4">
        <RodapeFontes fontes={dados.fontes}>
          Valor líquido, sem descontar a inflação.
        </RodapeFontes>
      </div>
    </section>
  );
};
