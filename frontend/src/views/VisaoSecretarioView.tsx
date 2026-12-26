import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Building2, Compass, Search, X } from 'lucide-react';
import { AvisoModeloReferenciaBanner, SeletorCidade } from '../components/SeletorCidade';
import { useEstadoMetas } from '../components/metas/AcessoMetas';
import { useCobrancas } from '../data/cobrancasStore';
import { useImplantacao } from '../data/implantacaoStore';
import { CONSULTORES_POR_PASTA } from '../data/consultores';
import {
  calcularLacunasOperacionais,
  getIndicadoresCoberturaPorPasta,
} from '../data/lacunasOperacionaisData';
import {
  OKRS_UPDATED_EVENT,
  PASTAS_JOINVILLE_CATALOGO,
  carregarOkrs,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';

type FiltroPastasSecretario = 'TODAS' | 'DIRETA' | 'INDIRETA' | 'CONSULTOR';

export interface VisaoSecretarioViewProps {
  onSelectPasta: (pastaSigla: string) => void;
}

export const VisaoSecretarioView: React.FC<VisaoSecretarioViewProps> = ({
  onSelectPasta,
}) => {
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<FiltroPastasSecretario>('TODAS');
  const { conhecidas } = useEstadoMetas();
  const { cobrancas } = useCobrancas();
  const { implantacao } = useImplantacao();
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

  const lacunas = useMemo(() => calcularLacunasOperacionais(null), []);

  const pastasEnriquecidas = useMemo(() => {
    return PASTAS_JOINVILLE_CATALOGO.map((pasta) => {
      const cobertura = getIndicadoresCoberturaPorPasta(lacunas, pasta.sigla);
      const consultor = CONSULTORES_POR_PASTA[pasta.sigla] ?? null;
      const totalIndicadores = consultor?.coberturaFepese.totalIndicadores ?? cobertura.total;
      const totalCegueira = consultor?.coberturaFepese.semDado ?? cobertura.inexistentes;
      const totalOkrs = okrs.filter((o) => o.pastaSigla === pasta.sigla).length;

      return {
        ...pasta,
        temConsultor: Boolean(consultor),
        totalIndicadores,
        totalCegueira,
        totalOkrs,
      };
    });
  }, [lacunas, okrs]);

  /** O que a prefeita espera de cada Pasta: metas a confirmar e cobranças sem resposta. */
  const pendencias = useMemo(() => {
    const porPasta = new Map<string, { confirmar: number; semResposta: number }>();
    const somar = (sigla: string | undefined, campo: 'confirmar' | 'semResposta') => {
      if (!sigla) return;
      const atual = porPasta.get(sigla) ?? { confirmar: 0, semResposta: 0 };
      porPasta.set(sigla, { ...atual, [campo]: atual[campo] + 1 });
    };
    for (const p of implantacao?.prioridades ?? []) {
      if (p.situacao !== 'AGUARDANDO_PASTA') continue;
      somar(implantacao?.candidatas.find((c) => c.id === p.id)?.pastaSigla, 'confirmar');
    }
    for (const c of cobrancas) {
      if (c.situacao === 'AGUARDANDO_PASTA') somar(c.pastaSigla, 'semResposta');
    }
    return porPasta;
  }, [implantacao, cobrancas]);

  const contagens = useMemo(
    () => ({
      todas: pastasEnriquecidas.length,
      direta: pastasEnriquecidas.filter((p) => p.tipo === 'DIRETA').length,
      indireta: pastasEnriquecidas.filter((p) => p.tipo === 'INDIRETA').length,
      consultor: pastasEnriquecidas.filter((p) => p.temConsultor).length,
    }),
    [pastasEnriquecidas]
  );

  const pastasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const visiveis = pastasEnriquecidas.filter((p) => {
      if (filtro === 'DIRETA' && p.tipo !== 'DIRETA') return false;
      if (filtro === 'INDIRETA' && p.tipo !== 'INDIRETA') return false;
      if (filtro === 'CONSULTOR' && !p.temConsultor) return false;
      if (termo) {
        const alvo = `${p.sigla} ${p.nome}`.toLowerCase();
        if (!alvo.includes(termo)) return false;
      }
      return true;
    });
    // Quem tem algo a responder vem primeiro; o resto mantém a ordem de sempre.
    return visiveis.sort((a, b) => Number(pendencias.has(b.sigla)) - Number(pendencias.has(a.sigla)));
  }, [pastasEnriquecidas, busca, filtro, pendencias]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Visão do Secretário */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Visão do Secretário
          </h1>
          <p className="text-sm text-slate-600">
            Selecione qualquer uma das {contagens.todas} Pastas para abrir diretamente sua Árvore
            Estratégica, Consultor IPA &amp; Benchmarking e OKRs / Congress.
          </p>
        </div>

        <div className="shrink-0">
          <SeletorCidade variant="compact" />
        </div>
      </section>

      {/* Aviso discreto quando cidade referência != Joinville */}
      <AvisoModeloReferenciaBanner />

      {/* Busca e filtros rápidos */}
      <section
        aria-label="Filtros das 25 Pastas"
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar Pasta por sigla ou nome (ex.: SAMA, SES, SED, SITEC)..."
            className="w-full pl-9 pr-8 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-teal-600 focus:outline-none"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filtrar Pastas por tipo ou calibração"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              ['TODAS', `Todas (${contagens.todas})`],
              ['DIRETA', `Direta (${contagens.direta})`],
              ['INDIRETA', `Indireta (${contagens.indireta})`],
              ['CONSULTOR', `Consultor IPA (${contagens.consultor})`],
            ] as const
          ).map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setFiltro(valor)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                filtro === valor
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-teal-500 hover:text-teal-800'
              }`}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </section>

      {/* Grade das 25 Pastas */}
      {pastasFiltradas.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2.5">
          <Building2 className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800">
            Nenhuma Pasta encontrada para os filtros aplicados.
          </p>
          <button
            type="button"
            onClick={() => {
              setBusca('');
              setFiltro('TODAS');
            }}
            className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline"
          >
            Mostrar todas as {contagens.todas} Pastas
          </button>
        </section>
      ) : (
        <section
          aria-label="Lista de 25 Pastas"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
        >
          {pastasFiltradas.map((pasta) => {
            const ehSitec = pasta.sigla === 'SITEC';
            const { confirmar, semResposta } = pendencias.get(pasta.sigla) ?? {
              confirmar: 0,
              semResposta: 0,
            };
            return (
              <button
                key={pasta.id}
                type="button"
                onClick={() => onSelectPasta(pasta.sigla)}
                className={`group text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3.5 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  ehSitec
                    ? 'bg-teal-50/35 border-teal-200 hover:border-teal-500 hover:bg-teal-50/65 hover:shadow-xs'
                    : 'bg-white border-slate-200 hover:border-teal-500 hover:shadow-xs'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded border ${
                          ehSitec
                            ? 'border-teal-300 bg-teal-100/70 text-teal-950'
                            : 'border-slate-200 bg-slate-100 text-slate-900'
                        }`}
                      >
                        {pasta.sigla}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {pasta.tipo === 'INDIRETA' ? 'Indireta' : 'Direta'}
                      </span>
                    </div>

                    {pasta.temConsultor && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold rounded border border-teal-200 bg-teal-50 text-teal-800 whitespace-nowrap">
                        <Compass className="w-3 h-3" aria-hidden="true" />
                        Consultor IPA
                      </span>
                    )}
                  </div>

                  <h2 className="text-sm font-semibold text-slate-900 group-hover:text-teal-900 leading-snug">
                    {pasta.nome}
                  </h2>
                  {confirmar > 0 && (
                    <p className="text-xs font-semibold text-amber-900">
                      {confirmar === 1
                        ? '1 meta da prefeita para confirmar'
                        : `${confirmar} metas da prefeita para confirmar`}
                    </p>
                  )}
                  {semResposta > 0 && (
                    <p className="text-xs font-semibold text-rose-700">
                      {semResposta === 1
                        ? '1 cobrança da prefeita sem resposta'
                        : `${semResposta} cobranças da prefeita sem resposta`}
                    </p>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-600">
                    <span>
                      <strong className="font-semibold text-slate-900">
                        {pasta.totalIndicadores}
                      </strong>{' '}
                      ind.
                    </span>
                    {pasta.totalCegueira > 0 && (
                      <span
                        title="Indicadores sem painel de acompanhamento na FEPESE (valor técnico: null)"
                        className="text-rose-700"
                      >
                        <strong className="font-semibold">{pasta.totalCegueira}</strong> sem painel
                      </span>
                    )}
                    <span>
                      <strong className="font-semibold text-slate-900">{conhecidas ? pasta.totalOkrs : '—'}</strong>{' '}
                      OKR{pasta.totalOkrs === 1 ? '' : 's'}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-semibold text-teal-800 group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
                    Abrir
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
};
