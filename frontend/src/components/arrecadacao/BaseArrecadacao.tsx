import React from 'react';
import {
  useArrecadacao,
  type BaseArrecadacao,
  type FiltrosArrecadacao,
  type VariacaoComparada,
} from '../../services/arrecadacaoApi';
import { CARTAO, RodapeFontes, milhoes, moeda, posicaoTexto, variacaoTexto } from './comuns';

const RECUO = ['font-semibold text-slate-900', 'pl-4 font-normal text-slate-700', 'pl-8 font-normal text-slate-600'];
const quantidade = (v: number | null) => (v === null ? 'Sem dado' : v.toLocaleString('pt-BR'));

const Comparacao: React.FC<{ v: VariacaoComparada }> = ({ v }) => (
  <>
    <td className="py-2 px-2 whitespace-nowrap font-semibold text-slate-900">
      {variacaoTexto(v.valor)}
    </td>
    <td className="py-2 px-2 whitespace-nowrap">{variacaoTexto(v.mediana)}</td>
    <td className="py-2 px-2 whitespace-nowrap">{posicaoTexto(v)}</td>
    <td className="py-2 px-2 whitespace-nowrap">
      {v.n} de {v.N}
    </td>
  </>
);

/** Mostra se cada tributo cresce por habitante e, no ISS, se o ganho veio de mais empresas. */
export const BaseArrecadacaoSecao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<BaseArrecadacao>('base', filtros);
  if (!dados) return null;
  const { ano_inicio: inicio, ano_fim: fim, cidade, iss } = dados;
  const partes = [
    { nome: 'ISS arrecadado', v: iss.receita, formatar: milhoes },
    { nome: 'Empresas e filiais em atividade', v: iss.empresas, formatar: quantidade },
    { nome: 'ISS por empresa ou filial', v: iss.por_empresa, formatar: moeda },
  ];

  return (
    <section className={`${CARTAO} transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <h2 className="text-base font-semibold text-slate-900">A base está crescendo?</h2>
      <p className="mt-1 text-sm text-slate-700">
        A base é a quantidade de empresas, imóveis, vendas e serviços que pagam. A receita por
        habitante mostra se a cidade arrecada mais, mas não diz se há mais gente pagando ou se cada um
        paga mais. Para isso, é preciso contar quem paga.
      </p>

      <h3 className="mt-5 text-sm font-semibold text-slate-900">
        No ISS, dá para separar com dados públicos: {inicio} a {iss.ano_fim}
      </h3>
      <div className="mt-2 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-3 text-left font-medium">Medida</th>
              <th className="py-2 px-2 font-medium">{inicio}</th>
              <th className="py-2 px-2 font-medium">{iss.ano_fim}</th>
              <th className="py-2 px-2 font-medium">Variação</th>
              <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
              <th className="py-2 px-2 font-medium">Posição</th>
              <th className="py-2 px-2 font-medium">Com dado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {partes.map(({ nome, v, formatar }) => (
              <tr key={nome}>
                <th className="py-2 pr-3 text-left font-semibold text-slate-900">{nome}</th>
                <td className="py-2 px-2 whitespace-nowrap">{formatar(v.inicio)}</td>
                <td className="py-2 px-2 whitespace-nowrap">{formatar(v.fim)}</td>
                <Comparacao v={v} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-600 leading-relaxed">
        É uma aproximação: o cadastro do IBGE conta empresas de todos os setores, e não só as que pagam
        ISS. O último ano publicado é {iss.ano_fim}.
      </p>

      <h3 className="mt-6 text-sm font-semibold text-slate-900">
        Receita por habitante em cada tributo e taxa: {inicio} a {fim}
      </h3>
      <div className="mt-2 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-3 text-left font-medium">Tributo ou taxa</th>
              <th className="py-2 px-2 font-medium">{inicio}</th>
              <th className="py-2 px-2 font-medium">{fim}</th>
              <th className="py-2 px-2 font-medium">Variação</th>
              <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
              <th className="py-2 px-2 font-medium">Posição</th>
              <th className="py-2 px-2 font-medium">Com dado</th>
              <th className="py-2 pl-3 text-left font-medium">O que é a base</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {dados.linhas.map((l) => (
              <tr key={l.tipo}>
                <th className={`py-2 pr-3 text-left ${RECUO[l.nivel]}`}>{l.nome}</th>
                <td className="py-2 px-2 whitespace-nowrap">{moeda(l.inicio)}</td>
                <td className="py-2 px-2 whitespace-nowrap">{moeda(l.fim)}</td>
                <Comparacao v={l} />
                <td className="py-2 pl-3 min-w-[12rem] text-left text-xs text-slate-600">{l.base}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 space-y-1 text-xs text-slate-600 leading-relaxed">
        <p>
          As linhas recuadas já estão dentro da linha acima delas. A posição 1 é a maior alta. Valores em
          preços de {dados.ano_precos}, sem a inflação e depois das deduções.
        </p>
        <p>
          A população de {inicio} é a contada no Censo, e a de {fim} é estimada. Parte da diferença vem
          dessa mudança, em todas as cidades.
        </p>
        {cidade.codigo_ibge === '4209102' && (
          <p>
            As taxas de fiscalização de Joinville subiram muito só no segundo semestre de 2025. O número
            desse ano pode não ser o de um ano comum. Na vigilância sanitária, a{' '}
            <a
              href="https://www.joinville.sc.gov.br/public/portaladm/pdf/jornal/318301eba601bcfeaea383cad7ab3c9f.pdf"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              lei de janeiro de 2023
            </a>{' '}
            isenta as atividades de baixo risco, o que pode explicar parte da queda.
          </p>
        )}
      </div>
      <div className="mt-4">
        <RodapeFontes fontes={dados.fontes} />
      </div>
    </section>
  );
};
