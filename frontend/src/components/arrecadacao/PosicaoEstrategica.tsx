import React, { useState } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useArrecadacao,
  type CondicoesIguais,
  type FiltrosArrecadacao,
  type PontoMatriz,
  type Posicionamento,
  type TributoMatriz,
  type UnidadeMatriz,
} from '../../services/arrecadacaoApi';
import { LeiturasDoIss } from './LeiturasDoIss';
import {
  CARTAO,
  CIDADE_COM_CASOS,
  RodapeFontes,
  SemResposta,
  Selecao,
  dataBr,
  moeda,
  posicaoTexto,
  variacaoTexto,
} from './comuns';

type Modo = 'registradas' | 'pagadores' | 'mesmas_regras';
type Ordem = 'unidade' | 'habitante';

const TRIBUTOS_DA_MATRIZ: { id: TributoMatriz; nome: string }[] = [
  { id: 'ISS', nome: 'ISS' },
  { id: 'IPTU', nome: 'IPTU' },
  { id: 'ITBI', nome: 'ITBI' },
  { id: 'TAXAS', nome: 'Taxas' },
];
const UNIDADES: { id: UnidadeMatriz; nome: string }[] = [
  { id: 'estabelecimento', nome: 'Empresas de todos os setores' },
  { id: 'empresa_servicos', nome: 'Só empresas de serviços' },
  { id: 'ocupado', nome: 'Pessoas ocupadas' },
];
const MODOS: { id: Modo; nome: string; situacao: string }[] = [
  { id: 'registradas', nome: 'Empresas registradas', situacao: 'com dado público' },
  { id: 'pagadores', nome: 'Empresas que pagam', situacao: 'falta dado' },
  { id: 'mesmas_regras', nome: 'Com as mesmas regras', situacao: 'falta dado' },
];
const ESTADOS: Record<CondicoesIguais['requisitos'][number]['estado'], string> = {
  pronto: 'Pronto',
  parcial: 'Em parte',
  falta: 'Falta',
};
const COR_CIDADE = '#0f766e';
const COR_OUTRAS = '#94a3b8';
const COR_ESCOLHIDA = '#0f172a';

const eixo = (v: number) =>
  v >= 1000
    ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`
    : v.toLocaleString('pt-BR');

/** Marcas que dobram de valor, para uma cidade muito alta não espremer as outras. */
function marcas(valores: number[]): number[] {
  const inicio = 100 * 2 ** Math.floor(Math.log2(Math.min(...valores) / 100));
  const passos = Math.max(1, Math.ceil(Math.log2(Math.max(...valores) / inicio)));
  return Array.from({ length: passos + 1 }, (_, i) => inicio * 2 ** i);
}

function escala(valores: number[]) {
  // Com valor zero, só a escala comum serve.
  if (valores.length === 0 || Math.min(...valores) <= 0) return {};
  const ticks = marcas(valores);
  return { scale: 'log' as const, ticks, domain: [ticks[0], ticks[ticks.length - 1]] };
}

export const PosicaoEstrategica: React.FC<{
  filtros: FiltrosArrecadacao;
  onAbrirCaso: (caso: string) => void;
}> = ({ filtros, onAbrirCaso }) => {
  const [tributo, setTributo] = useState<TributoMatriz>('ISS');
  const [unidade, setUnidade] = useState<UnidadeMatriz>('estabelecimento');
  const [modo, setModo] = useState<Modo>('registradas');
  const { dados, carregando } = useArrecadacao<Posicionamento>('posicionamento', {
    ...filtros,
    tributo,
    unidade,
  });

  return (
    <div className="space-y-6">
      <section className={`${CARTAO} space-y-4`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Selecao
            rotulo="Tributo"
            valor={tributo}
            opcoes={TRIBUTOS_DA_MATRIZ}
            onMudar={setTributo}
          />
          {tributo === 'ISS' && modo === 'registradas' && (
            <Selecao
              rotulo="Dividir o ISS por"
              valor={unidade}
              opcoes={UNIDADES}
              onMudar={setUnidade}
            />
          )}
        </div>
        {tributo === 'ISS' && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Forma de contar">
            {MODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={modo === m.id}
                onClick={() => setModo(m.id)}
                className={`px-3 py-1.5 text-left text-xs rounded-lg border ${
                  modo === m.id
                    ? 'bg-teal-50 border-teal-300 text-teal-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block font-semibold">{m.nome}</span>
                {m.situacao}
              </button>
            ))}
          </div>
        )}
      </section>

      {tributo === 'ISS' && modo !== 'registradas' ? (
        <FaltaParaComparar filtros={filtros} modo={modo} />
      ) : !dados ? (
        <SemResposta carregando={carregando} />
      ) : dados.matriz ? (
        <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
          <Matriz
            key={dados.cidade.codigo_ibge}
            dados={dados}
            matriz={dados.matriz}
            onAbrirCaso={onAbrirCaso}
          />
          <RodapeFontes fontes={dados.fontes} />
        </div>
      ) : (
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            {dados.nome}: ainda não há posição a mostrar
          </h2>
          <p className="mt-1 text-sm text-slate-700 leading-relaxed">{dados.motivo_sem_matriz}</p>
          <p className="mt-2 text-xs text-slate-500">
            A receita por habitante deste tributo está em Lista de cidades.
          </p>
        </section>
      )}
    </div>
  );
};

const Matriz: React.FC<{
  dados: Posicionamento;
  matriz: NonNullable<Posicionamento['matriz']>;
  onAbrirCaso: (caso: string) => void;
}> = ({ dados, matriz, onAbrirCaso }) => {
  const { cidade } = dados;
  const [escolhida, setEscolhida] = useState(cidade.codigo_ibge);
  const [ordem, setOrdem] = useState<Ordem>('unidade');
  const ponto =
    matriz.pontos.find((p) => p.codigo_ibge === escolhida) ??
    matriz.pontos.find((p) => p.codigo_ibge === cidade.codigo_ibge);
  const linhas = [...matriz.pontos].sort((a, b) =>
    ordem === 'unidade' ? a.por_unidade - b.por_unidade : b.por_habitante - a.por_habitante
  );
  const cor = (p: PontoMatriz) =>
    p.codigo_ibge === cidade.codigo_ibge
      ? COR_CIDADE
      : p.codigo_ibge === ponto?.codigo_ibge
        ? COR_ESCOLHIDA
        : COR_OUTRAS;
  const temPosicao = linhas.some((l) => l.posicao_unidade !== null);

  return (
    <>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">
          ISS por habitante e {dados.unidade.rotulo.replace('ISS ', '')} em {matriz.ano}
        </h2>
        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
          Cada ponto é uma cidade: {matriz.n} de {matriz.N} com dado. As linhas tracejadas marcam a
          cidade do meio entre as outras cidades, sem {cidade.nome}. Nos eixos, cada marca
          vale o dobro da anterior. Toque em um ponto para abrir a ficha.
        </p>
        <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 leading-relaxed">
          {dados.aviso} {dados.unidade.explica}
        </p>

        <div className="mt-4 h-96" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 24, right: 16, bottom: 24, left: 8 }}>
              <CartesianGrid stroke="#f1f5f9" />
              <XAxis
                type="number"
                dataKey="por_unidade"
                name={dados.unidade.rotulo}
                {...escala(matriz.pontos.map((p) => p.por_unidade))}
                tickFormatter={eixo}
                tick={{ fontSize: 11, fill: '#64748b' }}
                stroke="#cbd5e1"
                label={{
                  value: `${dados.unidade.rotulo} (R$)`,
                  position: 'insideBottom',
                  offset: -14,
                  fontSize: 11,
                  fill: '#475569',
                }}
              />
              <YAxis
                type="number"
                dataKey="por_habitante"
                name="ISS por habitante"
                {...escala(matriz.pontos.map((p) => p.por_habitante))}
                tickFormatter={eixo}
                tick={{ fontSize: 11, fill: '#64748b' }}
                stroke="#cbd5e1"
                width={56}
                label={{
                  value: 'ISS por habitante (R$)',
                  position: 'insideTopLeft',
                  offset: 0,
                  dy: -20,
                  fontSize: 11,
                  fill: '#475569',
                }}
              />
              {matriz.mediana_unidade !== null && (
                <ReferenceLine x={matriz.mediana_unidade} stroke="#475569" strokeDasharray="4 4" />
              )}
              {matriz.mediana_habitante !== null && (
                <ReferenceLine y={matriz.mediana_habitante} stroke="#475569" strokeDasharray="4 4" />
              )}
              <Tooltip
                cursor={false}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as PontoMatriz | undefined;
                  return active && p ? (
                    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 shadow-sm">
                      <p className="font-semibold text-slate-900">
                        {p.nome} ({p.uf})
                      </p>
                      <p>ISS por habitante: {moeda(p.por_habitante)}</p>
                      <p>
                        {dados.unidade.rotulo}: {moeda(p.por_unidade)}
                      </p>
                    </div>
                  ) : null;
                }}
              />
              <Scatter
                data={matriz.pontos}
                isAnimationActive={false}
                shape={(props: { cx?: number; cy?: number; payload?: PontoMatriz }) => {
                  const { cx = 0, cy = 0, payload: p } = props;
                  if (!p) return <g />;
                  const destaque = p.codigo_ibge === cidade.codigo_ibge;
                  return (
                    <g className="cursor-pointer" onClick={() => setEscolhida(p.codigo_ibge)}>
                      <circle cx={cx} cy={cy} r={14} fill="transparent" />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={destaque ? 7 : 5}
                        fill={cor(p)}
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                      {(destaque || p.codigo_ibge === ponto?.codigo_ibge) && (
                        <text
                          x={cx}
                          y={cy - 12}
                          textAnchor="middle"
                          fontSize={12}
                          fontWeight={600}
                          fill="#0f172a"
                          stroke="#ffffff"
                          strokeWidth={3}
                          paintOrder="stroke"
                        >
                          {p.nome}
                        </text>
                      )}
                    </g>
                  );
                }}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        {matriz.sem_dado.length > 0 && (
          <p className="mt-2 text-xs text-slate-600">Sem dado: {matriz.sem_dado.join(', ')}.</p>
        )}
      </section>

      {ponto ? (
        <Ficha dados={dados} matriz={matriz} ponto={ponto} onAbrirCaso={onAbrirCaso} />
      ) : (
        <p className={`${CARTAO} text-sm text-slate-700`}>
          {cidade.nome} não tem os dois números de {matriz.ano}, e por isso não aparece no gráfico.
        </p>
      )}

      <section className={CARTAO}>
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">As cidades em lista</h2>
            <p className="mt-1 text-xs text-slate-500">
              A ordem não diz qual cidade é melhor.
              {!temPosicao &&
                ` Sem posição: é preciso ter ${dados.grupo.minimo_para_posicao} cidades com dado e ${cidade.nome} dentro do grupo.`}
            </p>
          </div>
          <div className="sm:w-72">
            <Selecao
              rotulo="Ordenar por"
              valor={ordem}
              opcoes={[
                { id: 'unidade', nome: `${dados.unidade.rotulo}, do menor ao maior` },
                { id: 'habitante', nome: 'ISS por habitante, do maior ao menor' },
              ]}
              onMudar={setOrdem}
            />
          </div>
        </div>
        <div className="mt-3 overflow-x-auto coluna-fixa">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                <th className="py-2 pr-2 text-left font-medium">Posição</th>
                <th className="py-2 px-2 text-left font-medium">Cidade</th>
                <th className="py-2 px-2 font-medium">Por habitante</th>
                <th className="py-2 pl-2 font-medium">Por {dados.unidade.por}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-right text-slate-700">
              {linhas.map((l) => {
                const posicao = ordem === 'unidade' ? l.posicao_unidade : l.posicao_habitante;
                return (
                  <tr
                    key={l.codigo_ibge}
                    className={
                      l.codigo_ibge === cidade.codigo_ibge
                        ? 'bg-teal-50 font-semibold text-teal-900'
                        : ''
                    }
                  >
                    <td className="py-1.5 pr-2 text-left text-xs text-slate-500">
                      {posicao === null ? '' : `${posicao}º`}
                    </td>
                    <th
                      className={`py-1.5 px-2 text-left ${
                        l.codigo_ibge === cidade.codigo_ibge ? 'font-semibold' : 'font-normal'
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={l.codigo_ibge === ponto?.codigo_ibge}
                        onClick={() => setEscolhida(l.codigo_ibge)}
                        className="text-left underline decoration-slate-300 underline-offset-2 hover:decoration-slate-700"
                      >
                        {l.nome} ({l.uf})
                      </button>
                    </th>
                    <td className="py-1.5 px-2">{moeda(l.por_habitante)}</td>
                    <td className="py-1.5 pl-2">{moeda(l.por_unidade)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};

const Ficha: React.FC<{
  dados: Posicionamento;
  matriz: NonNullable<Posicionamento['matriz']>;
  ponto: PontoMatriz;
  onAbrirCaso: (caso: string) => void;
}> = ({ dados, matriz, ponto, onAbrirCaso }) => {
  const lado = ponto.quadrante && dados.quadrantes[ponto.quadrante];
  const linhas = [
    {
      nome: 'ISS por habitante',
      valor: ponto.por_habitante,
      mediana: matriz.mediana_habitante,
      diferenca: ponto.diferenca_habitante_pct,
      posicao: posicaoTexto({ posicao: ponto.posicao_habitante, n: matriz.n }),
    },
    {
      nome: dados.unidade.rotulo,
      valor: ponto.por_unidade,
      mediana: matriz.mediana_unidade,
      diferenca: ponto.diferenca_unidade_pct,
      posicao: posicaoTexto({ posicao: ponto.posicao_unidade, n: matriz.n, ordem: 'menor' }),
    },
  ];
  return (
    <section className={CARTAO} aria-live="polite">
      <p className="text-xs font-medium text-slate-500">
        Ficha de {ponto.nome} ({ponto.uf})
      </p>
      <h2 className="mt-0.5 text-base font-semibold text-slate-900">
        {lado?.titulo ?? 'Sem cidades para comparar'}
      </h2>
      {lado && <p className="mt-1 text-sm text-slate-700 leading-relaxed">{lado.leitura}</p>}
      <div className="mt-3 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-2 text-left font-medium">Medida, {matriz.ano}</th>
              <th className="py-2 px-2 font-medium">{ponto.nome}</th>
              <th className="py-2 px-2 font-medium">Cidade do meio sem {dados.cidade.nome}</th>
              <th className="py-2 px-2 font-medium">Diferença</th>
              <th className="py-2 pl-2 font-medium">Posição</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {linhas.map((l) => (
              <tr key={l.nome}>
                <th className="py-2 pr-2 text-left font-semibold text-slate-900">{l.nome}</th>
                <td className="py-2 px-2 font-semibold text-slate-900">{moeda(l.valor)}</td>
                <td className="py-2 px-2">{moeda(l.mediana)}</td>
                <td className="py-2 px-2">{variacaoTexto(l.diferenca)}</td>
                <td className="py-2 pl-2">{l.posicao}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-600 leading-relaxed">
        A cada mil habitantes, {ponto.nome} tem{' '}
        {ponto.unidades_por_mil_habitantes.toLocaleString('pt-BR')} na contagem usada (
        {dados.unidade.nome.toLowerCase()}). A diferença não é dinheiro a recuperar. Para saber a
        causa, faltam as empresas que pagam, o imposto devido e o imposto pago.
      </p>
      {ponto.codigo_ibge === CIDADE_COM_CASOS ? (
        <button
          type="button"
          onClick={() => onAbrirCaso('iss')}
          className="mt-3 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg"
        >
          Abrir a investigação do ISS
        </button>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          Não há investigação escrita para {ponto.nome}.
        </p>
      )}
    </section>
  );
};

const FaltaParaComparar: React.FC<{
  filtros: FiltrosArrecadacao;
  modo: Exclude<Modo, 'registradas'>;
}> = ({ filtros, modo }) => {
  const { dados, carregando } = useArrecadacao<CondicoesIguais>('condicoes-iguais', filtros);
  if (!dados) return <SemResposta carregando={carregando} />;
  const requisitos = dados.requisitos.filter(
    (r) => modo === 'mesmas_regras' || ['total', 'pago', 'pagadores'].includes(r.id)
  );
  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">
          {modo === 'mesmas_regras'
            ? 'Quanto cada cidade receberia com a mesma regra de ISS'
            : 'Quanto paga, em média, cada empresa que recolhe ISS'}
        </h2>
        <p className="mt-1 text-sm text-slate-700 leading-relaxed">
          Nenhum valor aparece aqui: {dados.cidades_prontas} de {dados.N} cidades têm todos os dados
          de {dados.ano}. Uma conta com parte deles daria um número falso.
        </p>
        <div className="mt-3 overflow-x-auto coluna-fixa">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="py-2 pr-3 font-medium">O que é preciso</th>
                <th className="py-2 px-3 font-medium">Situação</th>
                <th className="py-2 pl-3 font-medium text-right">Cidades</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {requisitos.map((r) => (
                <tr key={r.id} className="align-top">
                  <th className="py-2.5 pr-3 text-left font-semibold text-slate-900">
                    {r.nome}
                    <span className="block text-xs font-normal text-slate-500">{r.nota}</span>
                  </th>
                  <td className="py-2.5 px-3 whitespace-nowrap">{ESTADOS[r.estado]}</td>
                  <td className="py-2.5 pl-3 text-right tabular-nums whitespace-nowrap">
                    {r.n} de {dados.N}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-600 leading-relaxed">
          Em {dados.cidade.nome}, quem pode fornecer é a Pasta que cuida da arrecadação, só com
          totais por serviço e mês, sem nome, CPF ou CNPJ.
        </p>
        {modo === 'mesmas_regras' &&
          dados.regras_que_mudaram_depois.map((m) => (
            <p key={m.desde} className="mt-2 text-xs text-slate-600 leading-relaxed">
              Desde {dataBr(m.desde)} vale regra nova para {m.servicos.length} serviços (
              <a href={m.url} target="_blank" rel="noreferrer" className="underline">
                {m.ato ?? 'cadastro da NFS-e'}
              </a>
              ). Ela não entra na conta de {dados.ano}.
            </p>
          ))}
      </section>
      {modo === 'mesmas_regras' && dados.leituras && (
        <section className={CARTAO}>
          <LeiturasDoIss dados={dados} />
        </section>
      )}
      <RodapeFontes fontes={dados.fontes} />
    </div>
  );
};
