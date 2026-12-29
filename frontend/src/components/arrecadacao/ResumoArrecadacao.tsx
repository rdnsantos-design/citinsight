import React from 'react';
import { ConfiancaBadge } from '../ConfiancaBadge';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type QuadroTributo,
  type ResumoReceita,
} from '../../services/arrecadacaoApi';
import {
  Alertas,
  CARTAO,
  EXPLICACAO_IRRF,
  RodapeFonte,
  SemResposta,
  milhoes,
  moeda,
  percentual,
  posicaoTexto,
} from './comuns';

const Numero: React.FC<{ rotulo: string; valor: string; detalhe: string }> = ({
  rotulo,
  valor,
  detalhe,
}) => (
  <div className={CARTAO}>
    <p className="text-xs font-medium text-slate-500">{rotulo}</p>
    <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">{valor}</p>
    <p className="mt-1 text-xs text-slate-500">{detalhe}</p>
  </div>
);

const Campo: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div>
    <dt className="text-xs text-slate-500 md:hidden">{rotulo}</dt>
    <dd className="text-sm tabular-nums text-slate-900">{children}</dd>
  </div>
);

const LINHA = 'md:grid md:grid-cols-[1.6fr_1fr_1fr_1fr_1fr] md:gap-4 md:items-start';

const LinhaTributo: React.FC<{ q: QuadroTributo }> = ({ q }) => (
  <li className={`${LINHA} py-3.5`}>
    <div className="space-y-1 mb-2 md:mb-0">
      <p className="text-sm font-semibold text-slate-900">{q.nome}</p>
      {q.motivo_ausencia && <p className="text-xs text-amber-800">{q.motivo_ausencia}</p>}
      <Alertas alertas={q.alertas} />
      {q.tributo === 'IRRF' && <p className="text-xs text-slate-500">{EXPLICACAO_IRRF}</p>}
    </div>
    <dl className="grid grid-cols-2 gap-3 md:contents">
      <Campo rotulo="Por habitante">
        <strong>{moeda(q.por_habitante)}</strong>
      </Campo>
      <Campo rotulo="Cidade do meio entre as outras">{moeda(q.mediana)}</Campo>
      <Campo rotulo="Posição">
        {posicaoTexto(q)}
        <span className="block text-xs text-slate-500">
          {q.n} de {q.N} com dado
        </span>
      </Campo>
      <Campo rotulo="Total no ano">{milhoes(q.valor)}</Campo>
    </dl>
  </li>
);

export const ResumoArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<ResumoReceita>('resumo', filtros);
  if (!dados) return <SemResposta carregando={carregando} />;

  const { total, cosip, tributos, cidade, grupo } = dados;
  const composicao = [...tributos].sort(
    (a, b) => (b.participacao_pct ?? -1) - (a.participacao_pct ?? -1)
  );
  const tipoValor = dados.base === 'liquida' ? 'valor líquido' : 'valor bruto';
  const deducaoPct =
    cosip.valor_bruto && cosip.valor_liquido !== null
      ? ((cosip.valor_bruto - cosip.valor_liquido) / cosip.valor_bruto) * 100
      : null;

  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Numero
          rotulo={`Impostos e taxas em ${dados.ano}`}
          valor={milhoes(total.valor)}
          detalhe={`${cidade.nome}, ${tipoValor}, sem a COSIP`}
        />
        <Numero
          rotulo="Por habitante"
          valor={moeda(total.por_habitante)}
          detalhe={`População de ${dados.ano_populacao}`}
        />
        <Numero
          rotulo="Cidade do meio entre as outras"
          valor={moeda(total.mediana)}
          detalhe="Metade das cidades arrecada mais, metade menos"
        />
        <div className={CARTAO}>
          <p className="text-xs font-medium text-slate-500">Posição por habitante</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {posicaoTexto(total)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <ConfiancaBadge confianca={total.confianca} compact />
            {total.n} de {total.N} com dado
          </div>
        </div>
      </section>

      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">Tributo por tributo</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {grupo.descricao}. A posição 1 é o maior valor por habitante: arrecadar mais não é
          sinônimo de melhor.
        </p>
        <div
          aria-hidden="true"
          className={`hidden ${LINHA} mt-4 pb-2 border-b border-slate-200 text-xs font-medium text-slate-500`}
        >
          <span>Tributo</span>
          <span>Por habitante</span>
          <span>Cidade do meio entre as outras</span>
          <span>Posição</span>
          <span>Total no ano</span>
        </div>
        <ul className="divide-y divide-slate-100">
          {tributos.map((q) => (
            <LinhaTributo key={q.tributo} q={q} />
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">Peso de cada tributo no total</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {cidade.nome} em {dados.ano}. O traço escuro marca a cidade do meio do grupo.
          </p>
          <ul className="mt-4 space-y-3.5">
            {composicao.map((q) => (
              <li key={q.tributo}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-900">{q.nome}</span>
                  <span className="tabular-nums text-slate-600">
                    <strong className="text-slate-900">{percentual(q.participacao_pct)}</strong>
                    {q.participacao_mediana_pct !== null &&
                      ` (cidade do meio ${percentual(q.participacao_mediana_pct)})`}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 bg-slate-100 rounded-sm" aria-hidden="true">
                  {q.participacao_pct !== null && (
                    <div
                      className="h-full bg-teal-700 rounded-r-sm"
                      style={{ width: `${Math.max(0, Math.min(100, q.participacao_pct))}%` }}
                    />
                  )}
                  {q.participacao_mediana_pct !== null && (
                    <div
                      className="absolute -top-1 -bottom-1 w-0.5 bg-slate-900 ring-1 ring-white"
                      style={{ left: `${Math.min(100, q.participacao_mediana_pct)}%` }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            A soma pode ficar abaixo de 100%, porque o total inclui receitas menores, como a
            contribuição de melhoria.
          </p>
        </section>

        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            COSIP, a contribuição da iluminação pública
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Fica fora do total, porque só pode ser usada em iluminação e serviços ligados a ela.
          </p>
          {cosip.motivo_ausencia ? (
            <p className="mt-4 text-sm text-amber-800">Sem dado. {cosip.motivo_ausencia}.</p>
          ) : (
            <dl className="mt-4 grid grid-cols-2 gap-4">
              {[
                ['Valor bruto', milhoes(cosip.valor_bruto)],
                ['Valor líquido', milhoes(cosip.valor_liquido)],
                [
                  dados.base === 'liquida' ? 'Líquido por habitante' : 'Bruto por habitante',
                  moeda(cosip.por_habitante),
                ],
                ['Cidade do meio entre as outras', moeda(cosip.mediana)],
                ['Posição', `${posicaoTexto(cosip)} (${cosip.n} de ${cosip.N} com dado)`],
                [
                  'Parte deduzida do bruto',
                  percentual(deducaoPct === null ? null : Math.round(deducaoPct * 10) / 10),
                ],
              ].map(([rotulo, valor]) => (
                <div key={rotulo}>
                  <dt className="text-xs text-slate-500">{rotulo}</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">
                    {valor}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {cosip.alertas.length > 0 && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 space-y-1">
              <Alertas alertas={cosip.alertas} />
              {cosip.alertas.some((a) => a.tipo === 'deducao_alta') && (
                <p className="text-xs text-amber-900">
                  O motivo da dedução não está nos dados públicos: é uma pergunta para a equipe da Fazenda.
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      <RodapeFonte fonte={dados.fonte}>
        Valores nominais de {dados.ano}. O valor líquido é o bruto menos as deduções informadas pela
        cidade.
      </RodapeFonte>
    </div>
  );
};
