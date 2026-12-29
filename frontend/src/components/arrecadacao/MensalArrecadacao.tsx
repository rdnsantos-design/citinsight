import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type ReceitaMensal,
  type Tributo,
} from '../../services/arrecadacaoApi';
import {
  CARTAO,
  EXPLICACAO_IRRF,
  MESES,
  RodapeFontes,
  SemResposta,
  Selecao,
  TRIBUTOS,
  dataBr,
  milhoes,
  percentual,
  periodoAte,
  posicaoTexto,
  variacaoTexto,
} from './comuns';

interface Props {
  filtros: FiltrosArrecadacao;
  tributo: Tributo;
  onMudarTributo: (tributo: Tributo) => void;
}

/** Para colunas que já trazem "milhões de reais" na legenda. */
function emMilhoes(valor: number | null): string {
  return milhoes(valor).replace(/^R\$ (.*) milhões$/, '$1');
}

const CABECALHO = 'py-2 px-3 font-medium';

const DividaAtiva: React.FC<{ dados: ReceitaMensal }> = ({ dados }) => {
  const { divida, cidade } = dados;
  const parte = divida.parte_da_receita;
  return (
    <section className={CARTAO}>
      <h2 className="text-base font-semibold text-slate-900">
        Dívida ativa: impostos e taxas não pagos no prazo e inscritos para cobrança
      </h2>
      <p className="mt-0.5 text-xs text-slate-500">
        O saldo é tudo o que {cidade.nome} tem a receber. Os dados públicos não dizem quanto disso
        ainda pode ser recuperado.
      </p>
      <div className="mt-4 space-y-6">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Saldo e valor recebido</h3>
          <div className="mt-2 overflow-x-auto coluna-fixa">
            <table className="w-full text-sm tabular-nums whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                  <th className="py-2 pr-3 text-left font-medium">Ano</th>
                  <th className={CABECALHO}>Saldo em 31/12</th>
                  <th className={CABECALHO}>Recebido no ano</th>
                  <th className="py-2 pl-3 font-medium">Recebido sobre o saldo inicial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                {divida.anos.map((a) => (
                  <tr key={a.ano}>
                    <th className="py-2 pr-3 text-left font-semibold text-slate-900">{a.ano}</th>
                    <td className="py-2 px-3">{milhoes(a.saldo)}</td>
                    <td className="py-2 px-3">{milhoes(a.recebido)}</td>
                    <td className="py-2 pl-3">{percentual(a.recebido_sobre_saldo_inicial_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {divida.anos
            .filter((a) => a.variacao_atipica)
            .map((a) => (
              <p key={a.ano} className="mt-2 text-xs text-amber-800">
                Atenção: o saldo mudou muito de {a.ano - 1} para {a.ano}. Os dados públicos não dizem
                o motivo: é uma pergunta para a equipe da Fazenda.
              </p>
            ))}
          <p className="mt-2 text-xs text-slate-500">
            Não há posição para o saldo: só {divida.cidades_com_saldo} de {divida.N} cidades do
            grupo informaram as duas partes dele, de curto e de longo prazo, em {parte.ano}.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Parte da receita de {parte.ano} que veio de dívida ativa
          </h3>
          <div className="mt-2 overflow-x-auto coluna-fixa">
            <table className="w-full text-sm tabular-nums whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                  <th className="py-2 pr-3 text-left font-medium">Tributo</th>
                  <th className={CABECALHO}>{cidade.nome}</th>
                  <th className={CABECALHO}>Cidade do meio entre as outras</th>
                  <th className={CABECALHO}>Posição</th>
                  <th className="py-2 pl-3 font-medium">Com dado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                {parte.tributos.map((t) => (
                  <tr key={t.tributo}>
                    <th className="py-2 pr-3 text-left font-semibold text-slate-900">{t.nome}</th>
                    <td className="py-2 px-3 font-semibold text-slate-900">{percentual(t.valor)}</td>
                    <td className="py-2 px-3">{percentual(t.mediana)}</td>
                    <td className="py-2 px-3">{posicaoTexto(t)}</td>
                    <td className="py-2 pl-3">
                      {t.n} de {t.N}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Uma parte alta pode ser boa cobrança de atrasados ou muita gente que não paga no prazo.
            O número sozinho não diz qual dos dois.
          </p>
        </div>
      </div>
      <div className="mt-4">
        <RodapeFontes fontes={divida.fontes}>Saldo de curto e de longo prazo somados.</RodapeFontes>
      </div>
    </section>
  );
};

export const MensalArrecadacao: React.FC<Props> = ({ filtros, tributo, onMudarTributo }) => {
  const { dados, carregando } = useArrecadacao<ReceitaMensal>('mensal', { ...filtros, tributo });
  if (!dados) return <SemResposta carregando={carregando} />;

  const { cidade, ultimo_mes: ultimo, meses, acumulado, comparacao } = dados;
  if (!ultimo || !meses || !acumulado || !comparacao) {
    return (
      <div className="space-y-6">
        <p className={`${CARTAO} text-sm text-slate-700`}>
          {cidade.nome} não enviou a receita mês a mês ao Tesouro Nacional.
        </p>
        <DividaAtiva dados={dados} />
      </div>
    );
  }

  const { ausentes } = comparacao;
  const real = acumulado.variacao_real;
  const grupo = comparacao.tributos.find((q) => q.tributo === tributo)?.variacao_real;
  const periodo = periodoAte(ultimo.mes);
  const nomeAtual = String(ultimo.ano);
  const nomeAnterior = String(ultimo.ano - 1);

  return (
    <div className="space-y-6">
      <section className={`${CARTAO} grid grid-cols-1 sm:grid-cols-2 gap-4`}>
        <Selecao rotulo="Tributo" valor={tributo} opcoes={TRIBUTOS} onMudar={onMudarTributo} />
      </section>
      <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            {dados.nome} mês a mês, {nomeAnterior} e {nomeAtual}
          </h2>
          <p className="mt-1 text-sm text-slate-700">
            De {periodo} de {ultimo.ano}, {cidade.nome} arrecadou{' '}
            <strong>{milhoes(acumulado.acumulado)}</strong>.
            {real.valor !== null && (
              <>
                {' '}
                São <strong>{variacaoTexto(real.valor)}</strong> sobre os mesmos meses de{' '}
                {ultimo.ano - 1}, já sem a inflação.
              </>
            )}
            {grupo && grupo.valor !== null && (
              <>
                {' '}
                Até {MESES[comparacao.ate - 1]}, último mês que quase todas as cidades enviaram, foram{' '}
                <strong>{variacaoTexto(grupo.valor)}</strong>, contra{' '}
                <strong>{variacaoTexto(grupo.mediana)}</strong> na cidade do meio do grupo, com{' '}
                {grupo.n} de {grupo.N} cidades.
              </>
            )}
          </p>
          {!dados.confere_com_anual && (
            <p className="mt-1 text-xs text-amber-800">
              Atenção: a soma dos meses de {dados.ano_conferido} difere da declaração anual da
              cidade. Por isso não há comparação com as outras.
            </p>
          )}
          <div className="mt-4 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={meses.map((m) => ({
                  mes: MESES[m.mes - 1].slice(0, 3),
                  atual: m.atual,
                  anterior: m.anterior,
                }))}
                margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                barGap={2}
              >
                <CartesianGrid stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="mes"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tickFormatter={(v: number) =>
                    (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
                  }
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  contentStyle={{ borderColor: '#E2E8F0', borderRadius: 8, fontSize: 12 }}
                  formatter={(v: unknown, nome: unknown) => [milhoes(Number(v)), String(nome)]}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="anterior"
                  name={nomeAnterior}
                  fill="#94A3B8"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="atual"
                  name={nomeAtual}
                  fill="#0F766E"
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-600 leading-relaxed">
            <p>
              Valores do eixo em milhões de reais, da época. O último mês enviado é{' '}
              {MESES[ultimo.mes - 1]} de {ultimo.ano}.
            </p>
            {(tributo === 'IPTU' || tributo === 'TOTAL_IMPOSTOS_TAXAS') && (
              <p>
                O IPTU entra quase todo na data da cota única. Compare o acumulado, e não um mês
                sozinho.
              </p>
            )}
            {tributo === 'IRRF' && <p>{EXPLICACAO_IRRF}</p>}
            {(dados.eventos ?? []).length > 0 && (
              <div className="pt-2">
                <p className="font-medium text-slate-900">O que muda a leitura de 2026</p>
                <ul className="mt-1 list-disc pl-5 space-y-1">
                  {dados.eventos?.map((e) => (
                    <li key={e.inicio + e.texto}>
                      {e.fim
                        ? `De ${dataBr(e.inicio)} a ${dataBr(e.fim)}`
                        : `Desde ${dataBr(e.inicio)}`}
                      : {e.texto}{' '}
                      <a href={e.url} target="_blank" rel="noreferrer" className="underline">
                        {e.fonte}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            Comparação com outras cidades, de {periodoAte(comparacao.ate)} de {ultimo.ano}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Valores em milhões de reais. {dados.grupo.descricao}. A posição 1 é a maior alta sobre{' '}
            {ultimo.ano - 1}, sem a inflação.
          </p>
          <div className="mt-3 overflow-x-auto coluna-fixa">
            <table className="w-full text-sm tabular-nums whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                  <th className="py-2 pr-3 text-left font-medium">Tributo</th>
                  <th className={CABECALHO}>{ultimo.ano}</th>
                  <th className={CABECALHO}>{ultimo.ano - 1}</th>
                  <th className={CABECALHO}>Com a inflação</th>
                  <th className={CABECALHO}>Sem a inflação</th>
                  <th className={CABECALHO}>Cidade do meio entre as outras</th>
                  <th className={CABECALHO}>Posição</th>
                  <th className="py-2 pl-3 font-medium">Com dado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                {comparacao.tributos.map((q) => (
                  <tr key={q.tributo}>
                    <th className="py-2 pr-3 text-left font-semibold text-slate-900">{q.nome}</th>
                    <td className="py-2 px-3">{emMilhoes(q.acumulado)}</td>
                    <td className="py-2 px-3">{emMilhoes(q.acumulado_anterior)}</td>
                    <td className="py-2 px-3">{variacaoTexto(q.variacao_nominal_pct)}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {variacaoTexto(q.variacao_real.valor)}
                    </td>
                    <td className="py-2 px-3">{variacaoTexto(q.variacao_real.mediana)}</td>
                    <td className="py-2 px-3">{posicaoTexto(q.variacao_real)}</td>
                    <td className="py-2 pl-3">
                      {q.variacao_real.n} de {q.variacao_real.N}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {ausentes.length > 0 && (
            <details className="mt-3 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-700">
                Cidades fora da comparação de {dados.nome} ({ausentes.length})
              </summary>
              <ul className="mt-1 space-y-0.5">
                {ausentes.map((a) => (
                  <li key={a.cidade}>
                    {a.cidade}: {a.motivo.charAt(0).toLowerCase() + a.motivo.slice(1)}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <RodapeFontes fontes={dados.fontes}>
          Valores líquidos, depois das deduções. Os meses de {ultimo.ano} ainda podem ser corrigidos
          pela cidade.
        </RodapeFontes>
        <DividaAtiva dados={dados} />
      </div>
    </div>
  );
};
