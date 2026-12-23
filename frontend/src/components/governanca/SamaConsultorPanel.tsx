import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BookOpen,
  BookmarkPlus,
  Check,
  Compass,
  Copy,
  EyeOff,
  Info,
  Target,
} from 'lucide-react';
import {
  SAMA_CONSULTOR_POC,
  type FatorTresFatores,
  type IndicadorIpaSama,
  type OkrSamaPactuacao,
} from '../../data/samaConsultorData';
import { salvarOkrLocal } from '../../data/okrsLocalStore';

interface SamaConsultorPanelProps {
  onNavigateOkrs?: (pastaSigla?: string) => void;
}

const FATOR_META: Record<
  FatorTresFatores,
  { label: string; badgeClass: string; descricao: string }
> = {
  BASICO: {
    label: 'Fator Básico',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
    descricao: 'Obrigatório — falha gera forte insatisfação',
  },
  DESEMPENHO: {
    label: 'Fator Desempenho',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
    descricao: 'Linear — quanto melhor, maior o ganho percebido',
  },
  ENCANTAMENTO: {
    label: 'Fator Encantamento',
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-900',
    descricao: 'Diferencial — eleva reputação e qualidade de vida',
  },
};

const CardIndicadorIpa: React.FC<{ item: IndicadorIpaSama }> = ({ item }) => {
  const fator = FATOR_META[item.fator3F];
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <p className="text-xs font-semibold text-slate-900 leading-snug">{item.nome}</p>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap ${fator.badgeClass}`}
        >
          {fator.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="inline-flex items-center px-1.5 py-0.5 font-medium rounded border border-slate-200 bg-slate-50 text-slate-700">
          {item.pesoResumo}
        </span>
        {item.destaqueOuro && (
          <span className="inline-flex items-center px-1.5 py-0.5 font-bold rounded border border-amber-300 bg-amber-100/80 text-amber-950">
            Indicador Ouro
          </span>
        )}
        {item.alertaClp && (
          <span className="inline-flex items-center px-1.5 py-0.5 font-semibold rounded border border-rose-300 bg-rose-50 text-rose-900">
            {item.alertaClp}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-100 text-[10px]">
        <span
          className={`inline-flex items-center gap-1 font-semibold ${
            item.statusOperacional === 'CEGUEIRA_OPERACIONAL'
              ? 'text-rose-700'
              : 'text-amber-800'
          }`}
        >
          <EyeOff className="w-3 h-3 shrink-0" />
          {item.statusOperacional === 'CEGUEIRA_OPERACIONAL'
            ? 'Cegueira Operacional'
            : 'Sem Dados'}
        </span>
        <span className="text-slate-500 truncate">{item.statusDetalhe}</span>
      </div>
    </div>
  );
};

export const SamaConsultorPanel: React.FC<SamaConsultorPanelProps> = ({
  onNavigateOkrs,
}) => {
  const [okrsCopiados, setOkrsCopiados] = useState(false);
  const [okrsSalvosIds, setOkrsSalvosIds] = useState<Record<string, boolean>>({});

  const { diagnostico, indicadoresIpa, benchmarking, playbook, okrsPactuacao } =
    SAMA_CONSULTOR_POC;

  const q1Itens = indicadoresIpa.filter((i) => i.quadranteIpa === 'Q1');
  const q2Itens = indicadoresIpa.filter((i) => i.quadranteIpa === 'Q2');
  const q3Itens = indicadoresIpa.filter((i) => i.quadranteIpa === 'Q3');
  const q4Itens = indicadoresIpa.filter((i) => i.quadranteIpa === 'Q4');
  const cegueiraSemDadosItens = indicadoresIpa.filter(
    (i) => i.quadranteIpa === 'CEGUEIRA_SEM_DADOS'
  );

  const copiarTodosOkrs = async () => {
    const blocos = okrsPactuacao.map((okr) =>
      [
        `${okr.codigo} — ${okr.titulo} (Pasta ${SAMA_CONSULTOR_POC.pastaSigla})`,
        `Indicador vinculado: ${okr.indicadorVinculado}`,
        `Objetivo: ${okr.objetivo}`,
        ...okr.krs,
      ].join('\n')
    );
    const texto = [
      `CONSULTOR DA PASTA ${SAMA_CONSULTOR_POC.pastaSigla} (${SAMA_CONSULTOR_POC.municipio} · IBGE ${SAMA_CONSULTOR_POC.ibge})`,
      `Referenciais: ${SAMA_CONSULTOR_POC.referenciais.join(' · ')}`,
      '',
      ...blocos.flatMap((b) => [b, '']),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const area = document.createElement('textarea');
      area.value = texto;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setOkrsCopiados(true);
    window.setTimeout(() => setOkrsCopiados(false), 2200);
  };

  const handleSalvarOkrSama = (okr: OkrSamaPactuacao) => {
    salvarOkrLocal({
      pastaSigla: SAMA_CONSULTOR_POC.pastaSigla,
      objetivo: okr.objetivo,
      cicloReferencia: '2026-Q1/Q2',
      status: 'PLANEJADO',
      origem: 'CONSULTOR_PASTA',
      indicadorOrigem: okr.indicadorVinculado,
      scoreAlavancagem: okr.scoreAlavancagem,
      statusFepese: 'INEXISTENTE',
      indicesImpactados: okr.indicesImpactados,
      alertaClpPilar: okr.alertaClpPilar,
      krs: okr.krs.map((kr) => ({
        descricao: kr.replace(/^KR\d+:\s*/i, ''),
        progressoPct: 0,
      })),
    });
    setOkrsSalvosIds((prev) => ({ ...prev, [okr.id]: true }));
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho da PoC */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-teal-300 bg-teal-50 text-teal-900">
                PoC · Pasta {SAMA_CONSULTOR_POC.pastaSigla}
              </span>
              {SAMA_CONSULTOR_POC.referenciais.map((ref) => (
                <span
                  key={ref}
                  className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 bg-slate-50 text-slate-700"
                >
                  {ref}
                </span>
              ))}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Consultor da Pasta {SAMA_CONSULTOR_POC.pastaSigla} — {SAMA_CONSULTOR_POC.pastaNome}
            </h2>
            <p className="text-xs text-slate-600">
              Piloto metodológico para Joinville/SC (IBGE {SAMA_CONSULTOR_POC.ibge}) combinando
              priorização IPA, Teoria dos 3 Fatores, Playbook técnico, Benchmarking nacional e OKRs
              pactuáveis.
            </p>
          </div>
        </div>

        {/* Diagnóstico Real da SAMA (4 KPIs auditados) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-lg border border-rose-200 bg-rose-50/55 p-3.5 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800">
              Cegueira Operacional FEPESE
            </p>
            <p className="text-xl font-bold text-rose-900 tabular-nums">
              {diagnostico.cegueiraFepese.semPainel} / {diagnostico.cegueiraFepese.total}
            </p>
            <p className="text-[11px] text-rose-800/90 leading-snug">
              Indicadores da Pasta sem painel operacional entregue no Joinville 360.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/75 p-3.5 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              CLP 2025 · Meio Ambiente
            </p>
            <div className="flex items-baseline gap-2 tabular-nums">
              <p className="text-xl font-bold text-slate-900">
                {diagnostico.clpMeioAmbiente.colocacao}º
              </p>
              <span className="text-xs font-semibold text-slate-700">
                Nota {diagnostico.clpMeioAmbiente.nota.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-semibold text-rose-700">
                (Δ {diagnostico.clpMeioAmbiente.delta})
              </span>
            </div>
            <p className="text-[11px] text-slate-600 tabular-nums">
              Peso no ranking: {diagnostico.clpMeioAmbiente.pesoPct.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% · Zona de proteção (Q2).
            </p>
          </div>

          <div className="rounded-lg border border-rose-200 bg-rose-50/55 p-3.5 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800">
              CLP 2025 · Saneamento (&gt; 100º)
            </p>
            <div className="flex items-baseline gap-2 tabular-nums">
              <p className="text-xl font-bold text-rose-900">
                {diagnostico.clpSaneamento.colocacao}º
              </p>
              <span className="text-xs font-semibold text-slate-800">
                Nota {diagnostico.clpSaneamento.nota.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-semibold text-emerald-700">
                (Δ +{diagnostico.clpSaneamento.delta})
              </span>
            </div>
            <p className="text-[11px] text-rose-900/90 tabular-nums">
              Peso: {diagnostico.clpSaneamento.pesoPct.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% · Alerta crítico compartilhado (SAMA/CAJ).
            </p>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/55 p-3.5 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900">
              IEGM (TCE-SC) · {diagnostico.iegmIAmb.dimensao}
            </p>
            <p className="text-base font-bold text-amber-950">
              SEM_DADOS municipal
            </p>
            <p className="text-[11px] text-amber-900/90 leading-snug">
              Base atual apenas em escopo estadual ({diagnostico.iegmIAmb.escopo}).
            </p>
          </div>
        </div>

        {/* Aviso de calibração com Ouvidoria 156 */}
        <div className="rounded-lg border border-teal-200 bg-teal-50/50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-teal-950">
          <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold">Calibração da percepção cidadã:</span>{' '}
            {SAMA_CONSULTOR_POC.avisoCalibracao156}
          </p>
        </div>
      </section>

      {/* Grade Visual: Matriz IPA (Q1-Q4 + Faixa Cegueira/Sem Dados) + Teoria dos 3 Fatores */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-teal-700 shrink-0" />
              <h3 className="text-base font-semibold text-slate-900">
                Matriz IPA × Teoria dos 3 Fatores — Portfólio da Pasta SAMA
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Eixo vertical: Importância nos rankings &amp; percepção cidadã · Eixo horizontal:
              Desempenho atual e maturidade operacional.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(['BASICO', 'DESEMPENHO', 'ENCANTAMENTO'] as const).map((key) => (
              <span
                key={key}
                title={FATOR_META[key].descricao}
                className={`inline-flex items-center px-2 py-0.5 font-semibold rounded border ${FATOR_META[key].badgeClass}`}
              >
                {FATOR_META[key].label}
              </span>
            ))}
          </div>
        </div>

        {/* 2x2 Matriz IPA */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Q1: Concentrar Aqui */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-rose-900">
                  Q1 · Concentrar Aqui
                </p>
                <p className="text-[11px] text-rose-800">
                  Alta importância · Baixo desempenho atual — prioridade máxima de intervenção
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-rose-100 text-rose-900 tabular-nums">
                {q1Itens.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {q1Itens.map((item) => (
                <CardIndicadorIpa key={item.id} item={item} />
              ))}
            </div>
          </div>

          {/* Q2: Manter e Proteger */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                  Q2 · Manter e Proteger
                </p>
                <p className="text-[11px] text-emerald-800">
                  Alta importância · Bom desempenho relativo — evitar erosão (Δ -6 em Meio Ambiente)
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-emerald-100 text-emerald-900 tabular-nums">
                {q2Itens.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {q2Itens.map((item) => (
                <CardIndicadorIpa key={item.id} item={item} />
              ))}
            </div>
          </div>

          {/* Q3: Baixa Prioridade */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-800">
                  Q3 · Baixa Prioridade
                </p>
                <p className="text-[11px] text-slate-600">
                  Baixa visibilidade cidadã direta · Manter conformidade regulatória básica
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-slate-200 text-slate-800 tabular-nums">
                {q3Itens.length}
              </span>
            </div>
            <div className="space-y-2.5">
              {q3Itens.map((item) => (
                <CardIndicadorIpa key={item.id} item={item} />
              ))}
            </div>
          </div>

          {/* Q4: Possível Excesso de Foco */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Q4 · Possível Excesso de Foco
                </p>
                <p className="text-[11px] text-slate-500">
                  Baixa importância relativa · Alto desempenho — avaliar realocação de esforço
                </p>
              </div>
              <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-slate-100 text-slate-600 tabular-nums">
                {q4Itens.length}
              </span>
            </div>
            {q4Itens.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 p-4 text-xs text-slate-500 leading-relaxed">
                Nenhum indicador da Pasta SAMA classificado em excesso de foco no ciclo atual.
                Reavaliar após a calibração com volume de chamados da Ouvidoria 156.
              </div>
            ) : (
              <div className="space-y-2.5">
                {q4Itens.map((item) => (
                  <CardIndicadorIpa key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Faixa Cegueira Operacional / Sem Dados */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-950">
                  Faixa Cegueira Operacional / Sem Dados (Q1 Potencial)
                </p>
                <p className="text-[11px] text-amber-900">
                  Temas críticos sem série operacional para posicionamento definitivo na matriz IPA
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-amber-100 text-amber-950 tabular-nums">
              {cegueiraSemDadosItens.length}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cegueiraSemDadosItens.map((item) => (
              <CardIndicadorIpa key={item.id} item={item} />
            ))}
          </div>
        </div>
      </section>

      {/* Playbook (4 Eixos) & Benchmarking Nacional */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Playbook da Pasta SAMA — 4 Eixos de Intervenção
              </h3>
              <p className="text-xs text-slate-600">
                Base acadêmica + execução prática vinculada diretamente aos indicadores estratégicos
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {playbook.map((eixo, idx) => (
              <article
                key={eixo.id}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                    {idx + 1}. {eixo.titulo}
                  </h4>
                  <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-900">
                    {eixo.indicadorAfetado}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Visão acadêmica:</span>{' '}
                  {eixo.visaoAcademica}
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <span className="font-semibold text-teal-900">Aplicação prática:</span>{' '}
                  {eixo.aplicacaoPratica}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Benchmarking · Referências Acima de Joinville
              </h3>
              <p className="text-xs text-slate-600">
                Municípios líderes nos rankings em gestão ambiental, resíduos e resiliência
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {benchmarking.map((bench) => (
              <div
                key={bench.id}
                className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{bench.cidadeUf}</span>
                  <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-semibold rounded border border-emerald-200 bg-emerald-50 text-emerald-800 whitespace-nowrap tabular-nums">
                    {bench.posicaoRanking}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-teal-800">{bench.temaReferencia}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{bench.praticaDestaque}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* OKRs Prontos para Pactuar (vinculados a Q1/Q2) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                OKRs Prontos para Pactuar — Vinculados a Indicadores Q1/Q2
              </h3>
              <p className="text-xs text-slate-600">
                Cada objetivo está amarrado explicitamente a um indicador estratégico da Matriz IPA
                da Pasta SAMA
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void copiarTodosOkrs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            {okrsCopiados ? (
              <>
                <Check className="w-3.5 h-3.5" />
                OKRs copiados!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar OKRs
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {okrsPactuacao.map((okr) => {
            const salvo = Boolean(okrsSalvosIds[okr.id]);
            return (
              <article
                key={okr.id}
                className="rounded-xl border border-teal-200/90 bg-teal-50/30 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-bold rounded border border-teal-300 bg-white text-teal-900">
                      {okr.codigo} · {okr.quadranteOrigem}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-teal-900 tabular-nums">
                      Alavancagem {okr.scoreAlavancagem}/100
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{okr.titulo}</h4>
                    <p className="mt-0.5 text-[11px] text-teal-900 font-medium">
                      Indicador vinculado: {okr.indicadorVinculado}
                    </p>
                  </div>

                  <p className="text-xs text-slate-800 leading-relaxed">
                    <span className="font-semibold text-slate-900">Objetivo:</span> {okr.objetivo}
                  </p>

                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {okr.krs.map((kr) => (
                      <li
                        key={kr}
                        className="rounded-md border border-teal-100 bg-white/85 px-3 py-2 leading-relaxed"
                      >
                        {kr}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-teal-200/70">
                  <div className="flex flex-wrap items-center gap-1">
                    {okr.indicesImpactados.map((idx) => (
                      <span
                        key={idx}
                        className="px-1.5 py-0.5 text-[10px] font-mono rounded border border-teal-200 bg-white text-teal-900"
                      >
                        {idx}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {salvo ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <Check className="w-3.5 h-3.5" />
                          Salvo na aba OKRs
                        </span>
                        {onNavigateOkrs && (
                          <button
                            type="button"
                            onClick={() => onNavigateOkrs(SAMA_CONSULTOR_POC.pastaSigla)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-50 rounded-md transition-colors"
                          >
                            Abrir OKRs
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSalvarOkrSama(okr)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-900 bg-white border border-teal-300 hover:bg-teal-100/70 rounded-md transition-colors whitespace-nowrap"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        Salvar na aba OKRs
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
