import React, { useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type Precos,
  type SerieReceita,
  type Tributo,
} from '../../services/arrecadacaoApi';
import {
  Alertas,
  CARTAO,
  EXPLICACAO_IRRF,
  RodapeFonte,
  SemResposta,
  Selecao,
  TRIBUTOS,
  milhoes,
  moeda,
  posicaoTexto,
} from './comuns';

type Medida = 'por_habitante' | 'valor';

interface Props {
  filtros: FiltrosArrecadacao;
  tributo: Tributo;
  onMudarTributo: (tributo: Tributo) => void;
  /** Escolha entre valor líquido e bruto, igual à do Resumo. */
  selecoes: React.ReactNode;
}

export const EvolucaoArrecadacao: React.FC<Props> = ({
  filtros,
  tributo,
  onMudarTributo,
  selecoes,
}) => {
  const [precos, setPrecos] = useState<Precos>('real');
  const [medida, setMedida] = useState<Medida>('por_habitante');
  const { dados, carregando } = useArrecadacao<SerieReceita>('serie', {
    ...filtros,
    tributo,
    precos,
  });

  const controles = (
    <section className={`${CARTAO} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`}>
      <Selecao rotulo="Tributo" valor={tributo} opcoes={TRIBUTOS} onMudar={onMudarTributo} />
      <Selecao
        rotulo="Preços"
        valor={precos}
        opcoes={[
          { id: 'real', nome: 'Reais (sem a inflação)' },
          { id: 'nominal', nome: 'Nominais (da época)' },
        ]}
        onMudar={setPrecos}
      />
      <Selecao
        rotulo="Medida"
        valor={medida}
        opcoes={[
          { id: 'por_habitante', nome: 'Por habitante' },
          { id: 'valor', nome: 'Total da cidade' },
        ]}
        onMudar={setMedida}
      />
      {selecoes}
    </section>
  );
  if (!dados) {
    return (
      <div className="space-y-6">
        {controles}
        <SemResposta carregando={carregando} />
      </div>
    );
  }

  const { cidade, pontos } = dados;
  const porHabitante = medida === 'por_habitante';
  const formatar = porHabitante ? moeda : milhoes;
  const comDado = pontos.filter((p) => p[medida] !== null);
  const primeiro = comDado[0];
  const ultimo = comDado[comDado.length - 1];
  const variacao =
    primeiro && ultimo && primeiro.ano !== ultimo.ano && primeiro[medida]
      ? ((ultimo[medida] ?? 0) / (primeiro[medida] ?? 1) - 1) * 100
      : null;
  const rotuloPrecos = dados.ano_precos
    ? `em preços de ${dados.ano_precos}`
    : 'em preços de cada ano';
  const grafico = pontos.map((p) => ({
    ano: String(p.ano),
    cidade: p[medida],
    mediana: p.mediana,
  }));

  return (
    <div className="space-y-6">
      {controles}
      <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            {dados.nome} {porHabitante ? 'por habitante' : 'no total da cidade'}, {rotuloPrecos}
          </h2>
          {variacao !== null && primeiro && ultimo && (
            <p className="mt-1 text-sm text-slate-700">
              {cidade.nome} foi de {formatar(primeiro[medida])} em {primeiro.ano} para{' '}
              {formatar(ultimo[medida])} em {ultimo.ano}:{' '}
              <strong>
                {variacao >= 0 ? 'alta' : 'queda'} de{' '}
                {Math.abs(variacao).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
              </strong>
              {precos === 'real' ? ', já sem a inflação.' : ', com a inflação do período.'}
            </p>
          )}
          <div className="mt-4 h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={grafico} margin={{ top: 20, right: 20, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="ano"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 'auto']}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    (porHabitante ? v : v / 1e6).toLocaleString('pt-BR', {
                      maximumFractionDigits: 0,
                    })
                  }
                />
                <Tooltip
                  contentStyle={{ borderColor: '#E2E8F0', borderRadius: 8, fontSize: 12 }}
                  formatter={(v: unknown, nome: unknown) => [formatar(Number(v)), String(nome)]}
                />
                {porHabitante && (
                  <ReferenceLine
                    x={String(dados.ano_censo)}
                    stroke="#94A3B8"
                    strokeDasharray="4 4"
                    label={{ value: 'Censo', position: 'top', fontSize: 11, fill: '#475569' }}
                  />
                )}
                {porHabitante && <Legend wrapperStyle={{ fontSize: 12 }} />}
                <Line
                  dataKey="cidade"
                  name={cidade.nome}
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0F766E' }}
                  isAnimationActive={false}
                />
                {porHabitante && (
                  <Line
                    dataKey="mediana"
                    name="Cidade do meio entre as outras"
                    stroke="#64748B"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    dot={{ r: 3, fill: '#64748B' }}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 space-y-1 text-xs text-slate-600 leading-relaxed">
            {!porHabitante && <p>Valores do eixo em milhões de reais.</p>}
            {porHabitante && (
              <p>
                Até 2021, a população é a estimada antes do Censo de {dados.ano_censo}. Parte da
                mudança de 2021 para {dados.ano_censo} vem da nova contagem, e não da receita. Ano
                sem dado fica com espaço vazio.
              </p>
            )}
            {tributo === 'IRRF' && <p>{EXPLICACAO_IRRF}</p>}
            {tributo === 'COSIP' && (
              <p>A COSIP só pode ser usada em iluminação e serviços ligados a ela.</p>
            )}
            {dados.alertas.map((a) => (
              <div key={`${a.ano}-${a.tipo}`} className="flex gap-1">
                <span className="tabular-nums text-amber-800">{a.ano}:</span>
                <Alertas alertas={[a]} />
              </div>
            ))}
          </div>
        </section>

        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">Ano a ano</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {dados.grupo.descricao}. Valores {rotuloPrecos}.
          </p>
          <div className="mt-3 overflow-x-auto coluna-fixa">
            <table className="w-full text-sm tabular-nums whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                  <th className="py-2 pr-3 text-left font-medium">Ano</th>
                  <th className="py-2 px-3 font-medium">Total da cidade</th>
                  <th className="py-2 px-3 font-medium">Por habitante</th>
                  <th className="py-2 px-3 font-medium">Cidade do meio entre as outras</th>
                  <th className="py-2 px-3 font-medium">Posição</th>
                  <th className="py-2 px-3 font-medium">Com dado</th>
                  <th className="py-2 pl-3 font-medium">População usada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                {pontos.map((p) => (
                  <tr key={p.ano}>
                    <th className="py-2 pr-3 text-left font-semibold text-slate-900">{p.ano}</th>
                    <td className="py-2 px-3" title={p.motivo_ausencia ?? undefined}>
                      {milhoes(p.valor)}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-900">
                      {moeda(p.por_habitante)}
                    </td>
                    <td className="py-2 px-3">{moeda(p.mediana)}</td>
                    <td className="py-2 px-3">{posicaoTexto(p)}</td>
                    <td className="py-2 px-3">
                      {p.n} de {p.N}
                    </td>
                    <td className="py-2 pl-3">
                      {p.populacao.toLocaleString('pt-BR')} ({p.ano_populacao})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <RodapeFonte fonte={dados.fonte}>
          {precos === 'real' &&
            `Inflação medida pelo IPCA médio de cada ano (IBGE), trazida para ${dados.ano_precos}.`}
        </RodapeFonte>
      </div>
    </div>
  );
};
