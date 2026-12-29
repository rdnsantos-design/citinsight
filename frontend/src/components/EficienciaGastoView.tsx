import React, { useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  FAIXA_POP_MAX_PADRAO,
  FAIXA_POP_MIN_PADRAO,
  type MunicipioBenchmark,
} from '../data/citinsightData';
import type { ApiMedicao } from '../services/api';
import { filtrarPorFaixaPopulacional } from '../utils/benchmarkStats';
import { EIXOS_ENTREGA, calcularEficienciaProxy } from '../utils/eficienciaProxy';
import { ConfiancaBadge } from './ConfiancaBadge';

interface EficienciaGastoViewProps {
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
}

const CODIGO_JOINVILLE = '4209102';

function fmt(valor: number | null, casas: number): string {
  if (valor === null) return '—';
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function fmtReais(valor: number | null): string {
  return valor === null ? '—' : `R$ ${fmt(valor, 0)}`;
}

export const EficienciaGastoView: React.FC<EficienciaGastoViewProps> = ({
  municipios,
  medicoes,
}) => {
  const resultado = useMemo(
    () =>
      calcularEficienciaProxy(
        filtrarPorFaixaPopulacional(municipios, FAIXA_POP_MIN_PADRAO, FAIXA_POP_MAX_PADRAO),
        medicoes,
        CODIGO_JOINVILLE
      ),
    [municipios, medicoes]
  );

  const { base, n, N, safra_referencia: safra } = resultado;
  const calculadas = resultado.cidades.filter((c) => c.eficiencia !== null);
  const semDado = resultado.cidades.filter((c) => c.eficiencia === null);
  const amostra = `n = ${n} / N = ${N}`;

  const kpis = [
    {
      titulo: 'Eficiência de Joinville',
      valor: fmt(base?.eficiencia ?? null, 2),
      detalhe: `pontos por R$ 1.000/hab · cidade do meio ${fmt(resultado.medianaEficiencia, 2)}`,
    },
    {
      titulo: 'Posição de Joinville',
      valor: base?.posicao ? `${base.posicao}º de ${n}` : '—',
      detalhe: 'entre as cidades com dado completo',
    },
    {
      titulo: 'Entregas (0 a 1)',
      valor: fmt(base?.entregas ?? null, 3),
      detalhe: `cidade do meio ${fmt(resultado.medianaEntregas, 3)}`,
    },
    {
      titulo: `Receita por habitante (${safra.receita ?? '—'})`,
      valor: fmtReais(base?.receitaPerCapita ?? null),
      detalhe: `cidade do meio ${fmtReais(resultado.medianaReceitaPerCapita)}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Eficiência do Gasto (Proxy REM-F)
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Quanto cada cidade entrega em Educação, Saúde e Saneamento para cada R$ 1.000 de receita
          por habitante. Grupo: cidades de 500 mil a 1 milhão de habitantes.
        </p>
      </div>

      <div
        role="note"
        className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-950"
      >
        <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p>
            <strong>Cálculo próprio do CitInsight, não é a nota da Folha.</strong> Nota oficial do
            REM-F: <code className="font-mono">null</code> (conteúdo pago, não carregado).
          </p>
          <p>
            <strong>Valores em conferência na fonte oficial</strong>
            {resultado.medicoesAConfirmar > 0 &&
              ` (${resultado.medicoesAConfirmar} deste cálculo já marcados como a confirmar)`}
            . Não cite como resultado definitivo.
          </p>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.titulo} className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{kpi.titulo}</p>
            <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
              {kpi.valor}
            </p>
            <p className="mt-1 text-xs text-slate-500">{kpi.detalhe}</p>
            <p className="mt-1 text-[11px] font-mono text-slate-500">{amostra}</p>
          </div>
        ))}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Comparação entre cidades</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Notas de 0 a 1 · ano-base entre parênteses · {amostra}
            </p>
          </div>
          <ConfiancaBadge confianca={resultado.confianca} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-4">Posição</th>
                <th className="py-3 px-4">Cidade</th>
                {EIXOS_ENTREGA.map((eixo) => (
                  <th
                    key={eixo.id}
                    className="py-3 px-4 text-right"
                    title={`${eixo.indicadorNome} · ${eixo.fonte} · Pasta ${eixo.pasta}`}
                  >
                    {eixo.label} ({safra[eixo.id] ?? '—'})
                  </th>
                ))}
                <th className="py-3 px-4 text-right">Entregas</th>
                <th className="py-3 px-4 text-right">Receita/hab ({safra.receita ?? '—'})</th>
                <th className="py-3 pl-4 pr-6 text-right">Eficiência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums text-slate-700">
              {calculadas.map((c) => (
                <tr key={c.codigo_ibge} className={c.ehBase ? 'bg-teal-50' : 'hover:bg-slate-50'}>
                  <td className="py-3 pl-6 pr-4">{c.posicao}º</td>
                  <td className="py-3 px-4 font-sans font-semibold text-slate-900 whitespace-nowrap">
                    {c.nome}/{c.uf}
                  </td>
                  {EIXOS_ENTREGA.map((eixo) => (
                    <td key={eixo.id} className="py-3 px-4 text-right">
                      {fmt(c.notas[eixo.id], 3)}
                    </td>
                  ))}
                  <td className="py-3 px-4 text-right">{fmt(c.entregas, 3)}</td>
                  <td className="py-3 px-4 text-right">{fmtReais(c.receitaPerCapita)}</td>
                  <td className="py-3 pl-4 pr-6 text-right font-bold text-teal-900">
                    {fmt(c.eficiencia, 2)}
                  </td>
                </tr>
              ))}
              {calculadas.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-6 px-6 font-sans text-slate-500">
                    Nenhuma cidade tem os quatro dados no mesmo ano-base.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {semDado.length > 0 && (
          <p className="px-6 py-4 border-t border-slate-200 text-xs text-slate-600">
            <strong>Sem cálculo ({semDado.length}), por falta de dado no ano-base:</strong>{' '}
            {semDado.map((c) => `${c.nome}/${c.uf}`).join(', ')}.
          </p>
        )}
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-600 space-y-2">
        <h2 className="text-base font-semibold text-slate-900">Como ler</h2>
        <p>
          <strong>Conta:</strong> média das três notas × 100 ÷ (receita por habitante ÷ 1.000).
          Educação = IDEB anos iniciais ÷ 10; Saúde = cobertura da atenção básica ÷ 100; Saneamento =
          cobertura de esgoto ÷ 100.
        </p>
        <p>
          <strong>Cuidado:</strong> cidade com receita menor tende a parecer mais eficiente. Leia
          sempre junto com a coluna Entregas. O resultado não mede desperdício nem o gasto de cada
          Pasta.
        </p>
        <p>
          <strong>Fontes:</strong> Siconfi/IBGE (receita), Inep/IDEB, DataSUS/e-Gestor AB e
          SNIS/SINISA.
        </p>
      </section>
    </div>
  );
};
