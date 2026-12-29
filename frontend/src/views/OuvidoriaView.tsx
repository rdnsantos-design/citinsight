import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  MessageSquareText,
  Search,
  Target,
} from 'lucide-react';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import {
  OUVIDORIA_2025_POR_PASTA,
  OUVIDORIA_2025_RESUMO,
  OUVIDORIA_2025_TIPOS,
  OUVIDORIA_2025_TOP_DENUNCIAS,
  OUVIDORIA_2025_TOP_ELOGIOS,
  OUVIDORIA_2025_TOP_RECLAMACOES,
  OUVIDORIA_EVOLUCAO_2024_2025,
  encontrarOkrsAtacandoDemanda,
  reclamacoesParaIndicadores,
} from '../data/ouvidoria2025Data';
import {
  OKRS_UPDATED_EVENT,
  carregarOkrs,
  getPastaPorSigla,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
import { useEstadoMetas } from '../components/metas/AcessoMetas';
import { formatarNumeroPtBr } from '../data/indicesCatalogoHome';

export interface OuvidoriaViewProps {
  onSelectPasta: (pastaSigla: string) => void;
}

type AbaDetalhamento = 'RECLAMACOES' | 'DENUNCIAS' | 'ELOGIOS';
type FiltroStatusOkr = 'TODOS' | 'COM_OKR' | 'SEM_OKR';

function fmtInt(n: number): string {
  return n.toLocaleString('pt-BR');
}

function fmtPct(n: number, casas = 2): string {
  return `${formatarNumeroPtBr(n, casas)}%`;
}

export const OuvidoriaView: React.FC<OuvidoriaViewProps> = ({ onSelectPasta }) => {
  const [abaDetalhe, setAbaDetalhe] = useState<AbaDetalhamento>('RECLAMACOES');
  const [mostrarTodasPastas, setMostrarTodasPastas] = useState(false);
  const [buscaMatriz, setBuscaMatriz] = useState('');
  const [filtroStatusOkr, setFiltroStatusOkr] = useState<FiltroStatusOkr>('TODOS');
  const [filtroPastaMatriz, setFiltroPastaMatriz] = useState<string>('TODAS');
  const { conhecidas } = useEstadoMetas();
  const [okrs, setOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrs());

  useEffect(() => {
    const sync = () => setOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const maxVolumePasta = OUVIDORIA_2025_POR_PASTA[0]?.quantidade ?? 21871;
  const pastasExibidas = mostrarTodasPastas
    ? OUVIDORIA_2025_POR_PASTA
    : OUVIDORIA_2025_POR_PASTA.slice(0, 10);

  const matrizComOkrs = useMemo(() => {
    return reclamacoesParaIndicadores.map((item) => {
      const okrsAtacando = encontrarOkrsAtacandoDemanda(item, okrs);
      return {
        ...item,
        okrsAtacando,
        atacadoPorOkr: okrsAtacando.length > 0,
      };
    });
  }, [okrs]);

  const totaisMatriz = useMemo(() => {
    const comOkr = matrizComOkrs.filter((m) => m.atacadoPorOkr).length;
    const semOkr = matrizComOkrs.length - comOkr;
    return { total: matrizComOkrs.length, comOkr, semOkr };
  }, [matrizComOkrs]);

  const pastasNaMatriz = useMemo(() => {
    return Array.from(new Set(reclamacoesParaIndicadores.map((d) => d.pastaSigla)));
  }, []);

  const matrizFiltrada = useMemo(() => {
    const termo = buscaMatriz.trim().toLowerCase();
    return matrizComOkrs.filter((item) => {
      if (filtroStatusOkr === 'COM_OKR' && !item.atacadoPorOkr) return false;
      if (filtroStatusOkr === 'SEM_OKR' && item.atacadoPorOkr) return false;
      if (filtroPastaMatriz !== 'TODAS' && item.pastaSigla !== filtroPastaMatriz) return false;
      if (!termo) return true;
      return (
        item.demanda.toLowerCase().includes(termo) ||
        item.indicadorEstrategico.toLowerCase().includes(termo) ||
        item.pastaSigla.toLowerCase().includes(termo)
      );
    });
  }, [matrizComOkrs, buscaMatriz, filtroStatusOkr, filtroPastaMatriz]);

  const maxReclamacao = OUVIDORIA_2025_TOP_RECLAMACOES[0]?.quantidade ?? 7803;
  const maxDenuncia = OUVIDORIA_2025_TOP_DENUNCIAS[0]?.quantidade ?? 1614;
  const maxElogio = OUVIDORIA_2025_TOP_ELOGIOS[0]?.quantidade ?? 775;

  return (
    <div className="space-y-8">
      {/* Cabeçalho */}
      <header className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <MessageSquareText className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
              <span>Joinville/SC · Relatório anual 2025</span>
              <span aria-hidden="true">·</span>
              <span>Data de corte: {OUVIDORIA_2025_RESUMO.dataCorte}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Ouvidoria (Voz do Cidadão)
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Leitura das {fmtInt(OUVIDORIA_2025_RESUMO.totalProcessos)} manifestações registradas em
              2025, conectando o que a população mais reclama às Pastas responsáveis, aos rankings
              oficiais e às metas em andamento.
            </p>
          </div>
        </div>

        <AvisoModeloReferenciaBanner />

        {/* Aviso transparente sobre recorte por bairro */}
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-950">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="font-semibold">Transparência dos dados:</strong> Relatório anual sem
            recorte por bairro (<code className="font-mono text-[11px]">recortePorBairro: null</code>
            ). Os números abaixo refletem exclusivamente o consolidado oficial da Ouvidoria 2025
            (corte em {OUVIDORIA_2025_RESUMO.dataCorte}), sem estimativas territoriais.
          </p>
        </div>
      </header>

      {/* BLOCO 1 — Cards de resumo + distribuição por tipo */}
      <section aria-label="Resumo geral da Ouvidoria 2025" className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Total de processos (2025)</p>
            <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {fmtInt(OUVIDORIA_2025_RESUMO.totalProcessos)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Corte {OUVIDORIA_2025_RESUMO.dataCorte} · Base oficial Joinville
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Processos respondidos</p>
            <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-teal-800 tabular-nums">
              {formatarNumeroPtBr(OUVIDORIA_2025_RESUMO.respondidosPct, 1)}%
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              {fmtInt(OUVIDORIA_2025_RESUMO.respondidos)} respondidos ·{' '}
              {fmtInt(OUVIDORIA_2025_RESUMO.emAberto)} em aberto (
              {formatarNumeroPtBr(OUVIDORIA_2025_RESUMO.emAbertoPct, 1)}%)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Reclamações registradas</p>
            <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-rose-800 tabular-nums">
              {fmtInt(31113)}
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              41,17% de todas as manifestações
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">Denúncias registradas</p>
            <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-amber-800 tabular-nums">
              {fmtInt(12495)}
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              16,53% do total · foco em fiscalização
            </p>
          </div>
        </div>

        {/* Faixa de composição pelos 7 tipos */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Distribuição por tipo de manifestação
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              7 categorias oficiais · 100% dos {fmtInt(OUVIDORIA_2025_RESUMO.totalProcessos)} processos
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {OUVIDORIA_2025_TIPOS.map((item) => (
              <div
                key={item.id}
                className="border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0 sm:border-r sm:last:border-r-0 sm:pr-3"
              >
                <p className="text-xs font-medium text-slate-600">{item.tipo}</p>
                <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                  {fmtInt(item.quantidade)}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {fmtPct(item.percentual)}
                </p>
                {item.detalhe && (
                  <p className="mt-0.5 text-[10px] text-slate-500 leading-snug tabular-nums">
                    {item.detalhe}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BLOCO 2 — Volume por Pasta (1º despacho) */}
      <section
        aria-label="Evolução da Ouvidoria de 2024 para 2025"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">O que mudou de 2024 para 2025</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Assuntos que os dois relatórios anuais publicam com a mesma descrição.
          </p>
        </div>
        <div className="overflow-x-auto coluna-fixa">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-xs text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-2 text-left font-medium">Assunto</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">2024</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">2025</th>
                <th scope="col" className="px-5 py-2 text-right font-medium">Variação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {OUVIDORIA_EVOLUCAO_2024_2025.map((item) => {
                const variacao = (item.valor2025 / item.valor2024 - 1) * 100;
                return (
                  <tr key={item.assunto}>
                    <th scope="row" className="px-5 py-2.5 text-left font-medium text-slate-900">
                      {item.assunto}
                      {item.aviso && (
                        <span className="block text-[11px] font-normal text-slate-500">{item.aviso}</span>
                      )}
                    </th>
                    <td className="px-3 py-2.5 text-right text-slate-600">{fmtInt(item.valor2024)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-900">{fmtInt(item.valor2025)}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                      {variacao > 0 ? '+' : ''}
                      {fmtPct(variacao, 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-label="Volume de manifestações por Pasta no primeiro despacho"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Volume por Pasta (1º despacho)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
              <strong className="font-semibold text-slate-900">SEINFRA, SAMA e SES</strong>{' '}
              concentram{' '}
              <strong className="font-semibold text-teal-800">
                65,9% ({fmtInt(OUVIDORIA_2025_RESUMO.top3PastasConcentracao.totalProcessos)}{' '}
                processos)
              </strong>{' '}
              de toda a Ouvidoria 2025. Clique em qualquer Pasta para abrir sua página completa.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMostrarTodasPastas((atual) => !atual)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            {mostrarTodasPastas ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                Mostrar Top 10
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                Ver todas ({OUVIDORIA_2025_POR_PASTA.length})
              </>
            )}
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {pastasExibidas.map((item, idx) => {
            const larguraPct = Math.max(1.5, Math.round((item.quantidade / maxVolumePasta) * 100));
            const pastaInfo = item.ehPastaMunicipal ? getPastaPorSigla(item.sigla) : null;
            const ehTop3 = item.sigla === 'SEINFRA' || item.sigla === 'SAMA' || item.sigla === 'SES';

            return (
              <div
                key={item.sigla}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="sm:w-64 shrink-0 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400 w-5 text-right tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <span
                      className={`text-sm font-semibold truncate ${
                        item.ehPastaMunicipal ? 'text-slate-900' : 'text-slate-600'
                      }`}
                    >
                      {item.rotulo}
                    </span>
                  </div>
                  {pastaInfo && (
                    <p className="pl-7 text-[11px] text-slate-500 truncate">{pastaInfo.nome}</p>
                  )}
                  {!item.ehPastaMunicipal && (
                    <p className="pl-7 text-[11px] text-slate-500">
                      {item.motivoSemPasta ?? 'Fora da competência municipal ou sem dados suficientes'}
                    </p>
                  )}
                </div>

                <div className="flex-1 flex items-center gap-3 min-w-0">
                  <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        !item.ehPastaMunicipal
                          ? 'bg-slate-400'
                          : ehTop3
                            ? 'bg-teal-700'
                            : 'bg-teal-500/80'
                      }`}
                      style={{ width: `${larguraPct}%` }}
                    />
                  </div>
                  <div className="w-32 text-right shrink-0 tabular-nums">
                    <span className="text-sm font-semibold text-slate-900">
                      {fmtInt(item.quantidade)}
                    </span>
                    <span className="ml-1.5 text-xs text-slate-500">
                      ({fmtPct(item.percentual)})
                    </span>
                  </div>
                </div>

                <div className="sm:w-28 flex sm:justify-end shrink-0">
                  {item.ehPastaMunicipal ? (
                    <button
                      type="button"
                      onClick={() => onSelectPasta(item.sigla)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                    >
                      Abrir Pasta
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      Sem Pasta
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* BLOCO 3 — Abas de detalhamento: Reclamações | Denúncias | Elogios */}
      <section
        aria-label="Detalhamento das principais manifestações"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              O que a população mais registra
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Principais assuntos de reclamações e denúncias e as Pastas mais elogiadas em 2025.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Tipo de detalhamento da Ouvidoria"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
          >
            {(
              [
                { id: 'RECLAMACOES', label: 'Reclamações (31.113)' },
                { id: 'DENUNCIAS', label: 'Denúncias (12.495)' },
                { id: 'ELOGIOS', label: 'Elogios (1.332)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={abaDetalhe === tab.id}
                onClick={() => setAbaDetalhe(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  abaDetalhe === tab.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {abaDetalhe === 'RECLAMACOES' &&
            OUVIDORIA_2025_TOP_RECLAMACOES.map((item, idx) => {
              const larguraPct = Math.max(4, Math.round((item.quantidade / maxReclamacao) * 100));
              return (
                <div
                  key={item.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="sm:w-72 shrink-0 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400 w-5 text-right tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="text-sm font-medium text-slate-900">{item.assunto}</span>
                    </div>
                    {item.pastaSigla && (
                      <p className="pl-7 text-[11px] text-slate-500">
                        Pasta principal: <strong className="font-semibold text-slate-700">{item.pastaSigla}</strong>
                      </p>
                    )}
                  </div>
                  <div className="flex-1 flex items-center gap-3 min-w-0">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-600/85"
                        style={{ width: `${larguraPct}%` }}
                      />
                    </div>
                    <div className="w-32 text-right shrink-0 tabular-nums">
                      <span className="text-sm font-semibold text-slate-900">
                        {fmtInt(item.quantidade)}
                      </span>
                      <span className="ml-1.5 text-xs text-slate-500">
                        ({fmtPct(item.percentual)})
                      </span>
                    </div>
                  </div>
                  <div className="sm:w-28 flex sm:justify-end shrink-0">
                    {item.pastaSigla && (
                      <button
                        type="button"
                        onClick={() => onSelectPasta(item.pastaSigla!)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950 transition-colors whitespace-nowrap"
                      >
                        Abrir Pasta
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {abaDetalhe === 'DENUNCIAS' &&
            OUVIDORIA_2025_TOP_DENUNCIAS.map((item, idx) => {
              const larguraPct = Math.max(4, Math.round((item.quantidade / maxDenuncia) * 100));
              return (
                <div
                  key={item.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="sm:w-72 shrink-0 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400 w-5 text-right tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="text-sm font-medium text-slate-900">{item.assunto}</span>
                    </div>
                    {item.pastaSigla && (
                      <p className="pl-7 text-[11px] text-slate-500">
                        Pasta principal: <strong className="font-semibold text-slate-700">{item.pastaSigla}</strong>
                      </p>
                    )}
                  </div>
                  <div className="flex-1 flex items-center gap-3 min-w-0">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-600/85"
                        style={{ width: `${larguraPct}%` }}
                      />
                    </div>
                    <div className="w-32 text-right shrink-0 tabular-nums">
                      <span className="text-sm font-semibold text-slate-900">
                        {fmtInt(item.quantidade)}
                      </span>
                      <span className="ml-1.5 text-xs text-slate-500">
                        ({fmtPct(item.percentual)})
                      </span>
                    </div>
                  </div>
                  <div className="sm:w-28 flex sm:justify-end shrink-0">
                    {item.pastaSigla && (
                      <button
                        type="button"
                        onClick={() => onSelectPasta(item.pastaSigla!)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950 transition-colors whitespace-nowrap"
                      >
                        Abrir Pasta
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

          {abaDetalhe === 'ELOGIOS' &&
            OUVIDORIA_2025_TOP_ELOGIOS.map((item, idx) => {
              const larguraPct = Math.max(4, Math.round((item.quantidade / maxElogio) * 100));
              const pastaInfo = getPastaPorSigla(item.pastaSigla);
              return (
                <div
                  key={item.pastaSigla}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="sm:w-72 shrink-0 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-400 w-5 text-right tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {item.pastaSigla}
                      </span>
                    </div>
                    <p className="pl-7 text-[11px] text-slate-500 truncate">{pastaInfo.nome}</p>
                  </div>
                  <div className="flex-1 flex items-center gap-3 min-w-0">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600/85"
                        style={{ width: `${larguraPct}%` }}
                      />
                    </div>
                    <div className="w-32 text-right shrink-0 tabular-nums">
                      <span className="text-sm font-semibold text-slate-900">
                        {fmtInt(item.quantidade)}
                      </span>
                      <span className="ml-1.5 text-xs text-slate-500">
                        ({fmtPct(item.percentual)})
                      </span>
                    </div>
                  </div>
                  <div className="sm:w-28 flex sm:justify-end shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectPasta(item.pastaSigla)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950 transition-colors whitespace-nowrap"
                    >
                      Abrir Pasta
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      {/* BLOCO 4 — Matriz Demanda → Indicador Estratégico → OKRs */}
      <section
        aria-label="Matriz de conexão entre Ouvidoria, Indicadores Estratégicos e metas"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">
                  Da demanda do cidadão ao indicador e às metas
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Cruzamento automático entre as principais demandas de 2025, o indicador oficial
                impactado e as metas salvas nas Pastas.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs tabular-nums shrink-0">
              <span className="text-emerald-800 font-semibold">
                {conhecidas ? totaisMatriz.comOkr : '—'} com meta
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-rose-800 font-semibold">
                {conhecidas ? totaisMatriz.semOkr : '—'} sem meta ativa
              </span>
            </div>
          </div>

          {/* Barra de filtros */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Filtrar por metas"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
              >
                {(
                  [
                    ['TODOS', `Todas (${totaisMatriz.total})`],
                    ['SEM_OKR', `Sem meta ativa (${conhecidas ? totaisMatriz.semOkr : '—'})`],
                    ['COM_OKR', `Com meta (${conhecidas ? totaisMatriz.comOkr : '—'})`],
                  ] as const
                ).map(([valor, rotulo]) => (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setFiltroStatusOkr(valor)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      filtroStatusOkr === valor
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rotulo}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filtrar matriz por Pasta"
                value={filtroPastaMatriz}
                onChange={(e) => setFiltroPastaMatriz(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-teal-600"
              >
                <option value="TODAS">Todas as Pastas</option>
                {pastasNaMatriz.map((sigla) => (
                  <option key={sigla} value={sigla}>
                    Pasta {sigla}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full md:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={buscaMatriz}
                onChange={(e) => setBuscaMatriz(e.target.value)}
                placeholder="Buscar demanda ou indicador..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        {matrizFiltrada.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-600 space-y-2">
            <p>Nenhuma demanda encontrada para os filtros atuais.</p>
            <button
              type="button"
              onClick={() => {
                setBuscaMatriz('');
                setFiltroStatusOkr('TODOS');
                setFiltroPastaMatriz('TODAS');
              }}
              className="text-teal-800 font-semibold hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto coluna-fixa">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <tr>
                  <th className="py-2.5 pl-5 pr-3">Demanda da Ouvidoria</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">Peso</th>
                  <th className="py-2.5 px-3">Indicador Estratégico Oficial</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Pasta</th>
                  <th className="py-2.5 px-3">Tem meta?</th>
                  <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {matrizFiltrada.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors align-top"
                  >
                    <td className="py-3.5 pl-5 pr-3">
                      <p className="font-semibold text-slate-900 leading-snug">{item.demanda}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {item.tipo} · {fmtInt(item.quantidade)} registros (
                        {fmtPct(item.percentualCategoria)})
                      </p>
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-1">
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {item.pesoOuvidoria}/100
                        </span>
                        <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-700"
                            style={{ width: `${item.pesoOuvidoria}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 max-w-xs">
                      <p className="font-medium text-slate-800 leading-snug">
                        {item.indicadorEstrategico}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {item.indicesReferencia.join(' · ')}
                      </p>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-mono font-bold text-slate-900">{item.pastaSigla}</span>
                    </td>

                    <td className="py-3.5 px-3 min-w-[200px]">
                      {!conhecidas ? (
                        <p className="text-[11px] text-slate-500">
                          Metas não carregadas. Veja em Pastas e metas.
                        </p>
                      ) : item.atacadoPorOkr ? (
                        <div className="space-y-1">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Com meta ({item.okrsAtacando.length})</span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                            {item.okrsAtacando[0].objetivo}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-rose-800">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Sem meta ativa</span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Nenhuma meta cadastrada para este tema na Pasta {item.pastaSigla}.
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectPasta(item.pastaSigla)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700 ${
                          item.atacadoPorOkr
                            ? 'bg-white text-teal-800 border border-teal-200 hover:bg-teal-50'
                            : 'bg-teal-700 text-white hover:bg-teal-800'
                        }`}
                      >
                        <span>Abrir Pasta / Criar meta</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
