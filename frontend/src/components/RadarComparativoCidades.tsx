import React, { useMemo, useState } from 'react';
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  Text,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AlertCircle, Check, Compass, RotateCcw } from 'lucide-react';
import { useTelaEstreita } from '../hooks/useTelaEstreita';
import {
  CIDADES_OFICIAIS_CATALOGO,
  JOINVILLE_PADRAO,
  type CidadeReferencia,
} from '../data/cidadesCatalogo';
import {
  COMPARATIVO_CLP_2026,
  COMPARATIVO_CSC_2026,
  notaGeralNoIndice,
} from '../data/comparativoIndicadores';

type ModoComparacaoRadar = 'porte' | 'cidade';

type EixoRadarId =
  | 'saude'
  | 'educacao'
  | 'qualidade_vida'
  | 'meio_ambiente'
  | 'conectividade'
  | 'cidade_inteligente'
  | 'competitividade'
  | 'seguranca'
  | 'moradia';

interface DefinicaoEixoRadar {
  id: EixoRadarId;
  labelChip: string;
  labelEixo: string;
  pastaTag: string;
  fonte: string;
  extrairValorCidade: (cidade: CidadeReferencia) => number | null;
}

function arredondar1(valor: number): number {
  return Math.round(valor * 10) / 10;
}

function mediaDeDois(a: number | undefined, b: number | undefined): number | null {
  const validos = [a, b].filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  if (validos.length === 0) return null;
  return arredondar1(validos.reduce((acc, v) => acc + v, 0) / validos.length);
}

function valorComponente(
  cidade: CidadeReferencia,
  chave: string
): number | null {
  const v = cidade.ips2026?.componentes?.[chave];
  return typeof v === 'number' && Number.isFinite(v) ? arredondar1(v) : null;
}

const EIXOS_RADAR: readonly DefinicaoEixoRadar[] = [
  {
    id: 'saude',
    labelChip: 'Saúde (SES)',
    labelEixo: 'Saúde (SES)',
    pastaTag: 'SES',
    fonte: 'IPS Brasil 2026 · Nutrição/Cuidados + Saúde e Bem-estar (0–100)',
    extrairValorCidade: (c) =>
      mediaDeDois(c.ips2026?.componentes?.nutricao, c.ips2026?.componentes?.saude_bem_estar),
  },
  {
    id: 'educacao',
    labelChip: 'Educação (SED)',
    labelEixo: 'Educação (SED)',
    pastaTag: 'SED',
    fonte: 'IPS Brasil 2026 · Acesso ao Conhecimento Básico (0–100)',
    extrairValorCidade: (c) => valorComponente(c, 'conhecimento_basico'),
  },
  {
    id: 'qualidade_vida',
    labelChip: 'Qualidade de Vida',
    labelEixo: 'Qualidade de Vida',
    pastaTag: 'IPS 2026',
    fonte: 'Qualidade de Vida do Cidadão · IPS Brasil 2026 (0–100)',
    extrairValorCidade: (c) =>
      c.ips2026 && Number.isFinite(c.ips2026.ipsScore)
        ? arredondar1(c.ips2026.ipsScore)
        : null,
  },
  {
    id: 'meio_ambiente',
    labelChip: 'Meio Ambiente & Saneamento (SAMA)',
    labelEixo: 'Meio Amb. / San. (SAMA)',
    pastaTag: 'SAMA',
    fonte: 'IPS Brasil 2026 · Qualidade do Meio Ambiente + Água e Saneamento (0–100)',
    extrairValorCidade: (c) =>
      mediaDeDois(
        c.ips2026?.componentes?.meio_ambiente,
        c.ips2026?.componentes?.agua_saneamento
      ),
  },
  {
    id: 'conectividade',
    labelChip: 'Conectividade (SITEC)',
    labelEixo: 'Conectividade (SITEC)',
    pastaTag: 'SITEC',
    fonte: 'IPS Brasil 2026 · Acesso à Informação e Comunicação (0–100)',
    extrairValorCidade: (c) => valorComponente(c, 'info_comunicacao'),
  },
  {
    id: 'cidade_inteligente',
    labelChip: 'Cidade Inteligente',
    labelEixo: 'Cidade Inteligente',
    pastaTag: 'CSC 2026',
    fonte: 'Cidade Inteligente e Conectada · CSC 2026 (0–100)',
    extrairValorCidade: (c) => {
      const nota =
        notaGeralNoIndice(COMPARATIVO_CSC_2026, c.nome, c.uf) ?? c.csc2026?.nota2026;
      return typeof nota === 'number' && Number.isFinite(nota) ? arredondar1(nota) : null;
    },
  },
  {
    id: 'competitividade',
    labelChip: 'Competitividade',
    labelEixo: 'Competitividade',
    pastaTag: 'CLP 2026',
    fonte: 'Competitividade da Cidade · CLP 2026 (0–100)',
    extrairValorCidade: (c) => {
      const nota = notaGeralNoIndice(COMPARATIVO_CLP_2026, c.nome, c.uf);
      return nota === null ? null : arredondar1(nota);
    },
  },
  {
    id: 'seguranca',
    labelChip: 'Segurança (SEPROT)',
    labelEixo: 'Segurança (SEPROT)',
    pastaTag: 'SEPROT',
    fonte: 'IPS Brasil 2026 · Segurança Pessoal (0–100)',
    extrairValorCidade: (c) => valorComponente(c, 'seguranca_pessoal'),
  },
  {
    id: 'moradia',
    labelChip: 'Moradia (SEHAB)',
    labelEixo: 'Moradia (SEHAB)',
    pastaTag: 'SEHAB',
    fonte: 'IPS Brasil 2026 · Moradia (0–100)',
    extrairValorCidade: (c) => valorComponente(c, 'moradia'),
  },
];

const EIXOS_PADRAO: EixoRadarId[] = [
  'saude',
  'educacao',
  'qualidade_vida',
  'meio_ambiente',
  'conectividade',
  'cidade_inteligente',
];

function formatarNotaPtBr(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return 'null';
  return val.toFixed(1).replace('.', ',');
}

/** Nome do eixo no celular: quebra em linhas para não sair da tela. */
const NomeDoEixo: React.FC<{
  x?: number;
  y?: number;
  textAnchor?: 'start' | 'middle' | 'end';
  payload?: { value: string };
}> = ({ x, y, textAnchor, payload }) => (
  <Text
    x={x}
    y={y}
    width={textAnchor === 'middle' ? 140 : 74}
    textAnchor={textAnchor}
    verticalAnchor="middle"
    fill="#334155"
    fontSize={11}
    fontWeight={500}
  >
    {payload?.value ?? ''}
  </Text>
);

export const RadarComparativoCidades: React.FC = () => {
  const estreita = useTelaEstreita();
  const [modo, setModo] = useState<ModoComparacaoRadar>('porte');
  const [eixosAtivos, setEixosAtivos] = useState<EixoRadarId[]>(EIXOS_PADRAO);

  const cidadesComparaveis = useMemo(
    () =>
      CIDADES_OFICIAIS_CATALOGO.filter(
        (c) => !c.ehJoinville && (c.ips2026 !== null || c.csc2026?.nota2026 !== null)
      ),
    []
  );

  const [cidadeSelecionadaChave, setCidadeSelecionadaChave] = useState<string>(() => {
    const floripa = cidadesComparaveis.find((c) => c.chave === 'Florianópolis|SC');
    return floripa?.chave ?? cidadesComparaveis[0]?.chave ?? '';
  });

  const paresMesmoPorte = useMemo(
    () =>
      CIDADES_OFICIAIS_CATALOGO.filter(
        (c) => !c.ehJoinville && c.ips2026?.posicaoPorte500k1m !== null && c.ips2026 !== null
      ),
    []
  );

  const cidadeComparada = useMemo(
    () =>
      cidadesComparaveis.find((c) => c.chave === cidadeSelecionadaChave) ??
      cidadesComparaveis[0] ??
      null,
    [cidadesComparaveis, cidadeSelecionadaChave]
  );

  const nomeSerieComparada =
    modo === 'porte'
      ? `Média do mesmo porte (${paresMesmoPorte.length} cidades)`
      : cidadeComparada
        ? `${cidadeComparada.nome}/${cidadeComparada.uf}`
        : 'Cidade selecionada';

  const { pontosComparaveis, eixosSemDado } = useMemo(() => {
    const selecionados = EIXOS_RADAR.filter((eixo) => eixosAtivos.includes(eixo.id));

    const comparaveis: Array<{
      id: EixoRadarId;
      eixo: string;
      labelCompleto: string;
      fonte: string;
      joinville: number;
      comparado: number;
      diferenca: number;
    }> = [];

    const semDado: Array<{
      id: EixoRadarId;
      label: string;
      fonte: string;
      joinville: number | null;
      comparado: number | null;
    }> = [];

    for (const def of selecionados) {
      const valorJoinville = def.extrairValorCidade(JOINVILLE_PADRAO);

      let valorComparado: number | null = null;
      if (modo === 'porte') {
        const valoresPares = paresMesmoPorte
          .map((cidade) => def.extrairValorCidade(cidade))
          .filter((v): v is number => v !== null && Number.isFinite(v));
        if (valoresPares.length > 0) {
          valorComparado = arredondar1(
            valoresPares.reduce((acc, v) => acc + v, 0) / valoresPares.length
          );
        }
      } else if (cidadeComparada) {
        valorComparado = def.extrairValorCidade(cidadeComparada);
      }

      // Regra anti-alucinação: nunca converte null em 0.
      // Somente eixos com dado real (0–100) em ambas as séries entram no polígono do Radar.
      if (valorJoinville !== null && valorComparado !== null) {
        comparaveis.push({
          id: def.id,
          eixo: def.labelEixo,
          labelCompleto: def.labelChip,
          fonte: def.fonte,
          joinville: valorJoinville,
          comparado: valorComparado,
          diferenca: arredondar1(valorJoinville - valorComparado),
        });
      } else {
        semDado.push({
          id: def.id,
          label: def.labelChip,
          fonte: def.fonte,
          joinville: valorJoinville,
          comparado: valorComparado,
        });
      }
    }

    return { pontosComparaveis: comparaveis, eixosSemDado: semDado };
  }, [eixosAtivos, modo, paresMesmoPorte, cidadeComparada]);

  const alternarEixo = (id: EixoRadarId) => {
    setEixosAtivos((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 3) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  return (
    <section
      aria-label="Comparação em Radar por Tema ou Pasta"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
    >
      {/* Cabeçalho + seletor de comparação */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Comparação em Radar (por Tema / Pasta)
            </h2>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl">
            Escala compatível de 0 a 100 usando exclusivamente dados oficiais carregados. Eixos sem
            nota publicada para uma das séries nunca são zerados — aparecem listados abaixo como{' '}
            <code className="font-mono">null</code>.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          <div
            role="tablist"
            aria-label="Série de comparação do radar"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modo === 'porte'}
              onClick={() => setModo('porte')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                modo === 'porte'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Joinville × Mesmo porte
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modo === 'cidade'}
              onClick={() => setModo('cidade')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                modo === 'cidade'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Joinville × Cidade
            </button>
          </div>

          {modo === 'cidade' && (
            <select
              aria-label="Selecionar cidade para comparação no radar"
              value={cidadeComparada?.chave ?? ''}
              onChange={(e) => setCidadeSelecionadaChave(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
            >
              {cidadesComparaveis.map((cidade) => (
                <option key={cidade.chave} value={cidade.chave}>
                  {cidade.nome}/{cidade.uf}
                  {cidade.ips2026 ? ` (IPS ${cidade.ips2026.ipsScore.toFixed(1).replace('.', ',')})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Chips de seleção de eixos */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Eixos do Radar ({eixosAtivos.length} selecionados · mín. 3)
          </span>
          <button
            type="button"
            onClick={() => setEixosAtivos(EIXOS_PADRAO)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-800 hover:text-teal-950 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Restaurar padrão
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {EIXOS_RADAR.map((eixo) => {
            const ativo = eixosAtivos.includes(eixo.id);
            const travadoMinimo = ativo && eixosAtivos.length <= 3;
            return (
              <button
                key={eixo.id}
                type="button"
                aria-pressed={ativo}
                disabled={travadoMinimo}
                title={
                  travadoMinimo
                    ? 'Mantenha ao menos 3 eixos ativos'
                    : eixo.fonte
                }
                onClick={() => alternarEixo(eixo.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                  ativo
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-500 hover:text-teal-900'
                } disabled:opacity-75`}
              >
                {ativo && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                <span>{eixo.labelChip}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Gráfico + Tabela resumo lateral */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7">
          {pontosComparaveis.length < 3 ? (
            <div className="h-[320px] rounded-xl border border-dashed border-slate-300 bg-slate-50/70 flex flex-col items-center justify-center p-6 text-center space-y-2">
              <AlertCircle className="w-5 h-5 text-amber-600" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800">
                Selecione ao menos 3 eixos com dados comparáveis
              </p>
              <p className="text-xs text-slate-500 max-w-md">
                Os eixos sem nota publicada para a série comparada não são convertidos em zero.
                Ative mais temas com base oficial 0–100 para exibir o polígono.
              </p>
            </div>
          ) : (
            <div className="h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius={estreita ? '50%' : '72%'}
                  data={pontosComparaveis}
                >
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis
                    dataKey="eixo"
                    tick={estreita ? <NomeDoEixo /> : { fill: '#334155', fontSize: 11, fontWeight: 500 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tickCount={5}
                    tick={estreita ? false : { fill: '#64748b', fontSize: 10 }}
                  />
                  <Radar
                    name="Joinville/SC"
                    dataKey="joinville"
                    stroke="#0f766e"
                    strokeWidth={2}
                    fill="#14b8a6"
                    fillOpacity={0.28}
                  />
                  <Radar
                    name={nomeSerieComparada}
                    dataKey="comparado"
                    stroke="#475569"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    fill="#94a3b8"
                    fillOpacity={0.18}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                  />
                  <Tooltip
                    formatter={(value: number | string, name: string) => [
                      typeof value === 'number'
                        ? `${value.toFixed(1).replace('.', ',')} / 100`
                        : String(value),
                      name,
                    ]}
                    contentStyle={{
                      borderRadius: '0.75rem',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Leitura numérica exata dos eixos plotados */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Leitura numérica (0–100)
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              Joinville vs. Ref.
            </span>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {pontosComparaveis.length === 0 ? (
              <p className="p-4 text-xs text-slate-500">
                Nenhum eixo com dados em ambas as séries no filtro atual.
              </p>
            ) : (
              pontosComparaveis.map((ponto) => {
                const corDiff =
                  ponto.diferenca > 0
                    ? 'text-emerald-700'
                    : ponto.diferenca < 0
                      ? 'text-rose-700'
                      : 'text-slate-600';
                return (
                  <div
                    key={ponto.id}
                    title={ponto.fonte}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50/70 transition-colors"
                  >
                    <span className="font-medium text-slate-800 sm:truncate">
                      {ponto.labelCompleto}
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums whitespace-nowrap shrink-0">
                      <span className="font-bold text-teal-900">
                        {formatarNotaPtBr(ponto.joinville)}
                      </span>
                      <span className="text-slate-400">×</span>
                      <span className="text-slate-600">
                        {formatarNotaPtBr(ponto.comparado)}
                      </span>
                      <span className={`text-[11px] font-semibold w-11 text-right ${corDiff}`}>
                        {ponto.diferenca > 0 ? '+' : ''}
                        {formatarNotaPtBr(ponto.diferenca)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Transparência explícita: Eixos sem dado comparável (nunca convertidos em zero) */}
      {eixosSemDado.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              Eixo sem dado comparável ({eixosSemDado.length}) — preservado como{' '}
              <code className="font-mono">null</code> (nunca convertido em 0)
            </span>
          </div>
          <ul className="space-y-1 text-[11px] text-amber-950/90 pl-6 list-disc">
            {eixosSemDado.map((item) => (
              <li key={item.id}>
                <span className="font-semibold">{item.label}:</span> Joinville ={' '}
                <span className="font-mono font-semibold tabular-nums">
                  {formatarNotaPtBr(item.joinville)}
                </span>{' '}
                · {nomeSerieComparada} ={' '}
                <span className="font-mono font-semibold">
                  {item.comparado !== null ? formatarNotaPtBr(item.comparado) : 'null (sem nota publicada)'}
                </span>
                .
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
