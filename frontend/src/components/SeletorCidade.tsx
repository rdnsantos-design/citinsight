import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  Info,
  MapPin,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  AVISO_MODELO_REFERENCIA_JOINVILLE,
  useCidadeAtiva,
} from '../context/CidadeContext';
import { CidadeReferencia, normalizarTextoBusca } from '../data/cidadesCatalogo';

interface SeletorCidadeProps {
  /** `barra` e `folha` são o link "Trocar cidade", no alto e em "Mais"; `compact`, o botão do índice. */
  variant: 'barra' | 'folha' | 'compact';
  className?: string;
}

export const SeletorCidade: React.FC<SeletorCidadeProps> = ({
  variant,
  className = '',
}) => {
  const {
    cidadeAtiva,
    ehJoinville,
    cidadesDisponiveis,
    cidadesAtalho,
    selecionarCidade,
    resetarParaJoinville,
  } = useCidadeAtiva();

  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!aberto) return;
    const handleClickFora = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setAberto(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAberto(false);
      }
    };
    document.addEventListener('mousedown', handleClickFora);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickFora);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [aberto]);

  useEffect(() => {
    if (aberto) {
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
    } else {
      setBusca('');
    }
  }, [aberto]);

  const cidadesFiltradas = useMemo(() => {
    const q = normalizarTextoBusca(busca);
    if (!q) return cidadesDisponiveis;
    return cidadesDisponiveis.filter((c) => {
      const alvo = normalizarTextoBusca(
        `${c.nome} ${c.uf} ${c.nome} - ${c.uf} ${c.codigoIbge ?? ''}`
      );
      return alvo.includes(q);
    });
  }, [busca, cidadesDisponiveis]);

  const escolher = (cidade: CidadeReferencia) => {
    selecionarCidade(cidade.chave);
    setAberto(false);
  };

  return (
    <div
      ref={containerRef}
      className={`relative items-center gap-2 print:hidden ${variant === 'folha' ? 'flex flex-wrap' : 'inline-flex'} ${className}`}
    >
      {variant !== 'compact' ? (
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-haspopup="listbox"
          className={`min-h-11 text-sm font-semibold whitespace-nowrap hover:underline focus-visible:outline-2 rounded ${
            variant === 'barra'
              ? 'text-marinho focus-visible:outline-petroleo'
              : 'text-teal-700 hover:text-teal-900 focus-visible:outline-teal-700'
          }`}
        >
          Trocar cidade
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-haspopup="listbox"
          className={`inline-flex items-center gap-2 rounded-lg border bg-white text-left transition-colors focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
            ehJoinville
              ? 'border-slate-300 text-slate-900 hover:border-teal-400 hover:bg-slate-50'
              : 'border-teal-400 bg-teal-50/40 text-teal-950 hover:bg-teal-50'
          } px-3 py-1.5 text-xs`}
        >
          <MapPin className={`h-4 w-4 shrink-0 ${ehJoinville ? 'text-teal-600' : 'text-teal-700'}`} />
          <span className="text-slate-500 font-medium whitespace-nowrap">Cidade Referência:</span>
          <span className="font-semibold text-slate-900 whitespace-nowrap">
            {cidadeAtiva.nome} — {cidadeAtiva.uf}
          </span>
          {cidadeAtiva.codigoIbge && (
            <span className="hidden md:inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
              IBGE {cidadeAtiva.codigoIbge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${aberto ? 'rotate-180' : ''}`}
          />
        </button>
      )}

      {!ehJoinville && (
        <button
          type="button"
          onClick={resetarParaJoinville}
          title="Restaurar Joinville — SC como cidade referência"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Joinville</span>
        </button>
      )}

      {aberto && (
        <div
          role="dialog"
          aria-label="Selecionar Cidade Referência"
          className={`rounded-xl border border-slate-200 bg-white ${
            {
              // Dentro da folha, a lista abre no lugar: por cima, ficaria cortada.
              folha: 'w-full',
              barra: 'absolute top-full right-0 z-50 w-[420px] shadow-xl',
              compact:
                'absolute top-full z-50 left-0 sm:left-auto sm:right-0 mt-2 w-[calc(100vw-2rem)] sm:w-[420px] shadow-xl',
            }[variant]
          }`}
        >
          {/* Busca */}
          <div className="border-b border-slate-100 p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Trocar cidade ({cidadesDisponiveis.length} disponíveis)
              </span>
              <button
                type="button"
                onClick={() => setAberto(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Fechar seletor de cidade"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar município ou UF (ex.: Curitiba, SC, Vitória...)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {busca && (
                <button
                  type="button"
                  onClick={() => setBusca('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                  aria-label="Limpar busca"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Atalhos Rápidos */}
          {!busca && (
            <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-2.5">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Mais usadas
              </p>
              <div className="flex flex-wrap gap-1.5">
                {cidadesAtalho.map((cidade) => {
                  const selecionada = cidade.chave === cidadeAtiva.chave;
                  return (
                    <button
                      key={cidade.chave}
                      type="button"
                      onClick={() => escolher(cidade)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        selecionada
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900'
                      }`}
                    >
                      <span>{cidade.nome}</span>
                      <span className={selecionada ? 'text-teal-100' : 'text-slate-400'}>
                        /{cidade.uf}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lista completa filtrável */}
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100" role="listbox">
            {cidadesFiltradas.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                Nenhum município encontrado nos snapshots oficiais para &ldquo;{busca}&rdquo;.
              </div>
            ) : (
              cidadesFiltradas.map((cidade) => {
                const selecionada = cidade.chave === cidadeAtiva.chave;
                return (
                  <button
                    key={cidade.chave}
                    type="button"
                    role="option"
                    aria-selected={selecionada}
                    onClick={() => escolher(cidade)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                      selecionada ? 'bg-teal-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate text-xs font-semibold ${
                            selecionada ? 'text-teal-900' : 'text-slate-900'
                          }`}
                        >
                          {cidade.nome} — {cidade.uf}
                        </span>
                        {cidade.ehJoinville && (
                          <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                            Padrão
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                        {cidade.ips2026 ? (
                          <span>
                            IPS: <strong className="text-slate-700">{cidade.ips2026.ipsScore.toFixed(2).replace('.', ',')}</strong> (#{cidade.ips2026.posicaoBrasil} BR)
                          </span>
                        ) : (
                          <span className="text-slate-400">IPS: sem dado</span>
                        )}
                        <span>·</span>
                        {cidade.csc2026 ? (
                          <span>
                            CSC: <strong className="text-slate-700">#{cidade.csc2026.posicao2026} BR</strong>
                          </span>
                        ) : (
                          <span className="text-slate-400">CSC: fora Top 100</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {cidade.temMicrodadosIps2026 && cidade.ips2026 && (
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                          Simular metas
                        </span>
                      )}
                      {selecionada && <Check className="h-4 w-4 text-teal-600" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-[10px] text-slate-500">
            Dados oficiais exclusivos dos snapshots carregados (IPS 2024–2026, CSC 2024–2026, IDGM 2024 e IEGM). Índices sem registro oficial exibem &ldquo;Sem dado oficial neste índice&rdquo;.
          </div>
        </div>
      )}
    </div>
  );
};

interface AvisoModeloReferenciaBannerProps {
  className?: string;
}

export const AvisoModeloReferenciaBanner: React.FC<AvisoModeloReferenciaBannerProps> = ({
  className = '',
}) => {
  const { cidadeAtiva, ehJoinville, resetarParaJoinville } = useCidadeAtiva();

  if (ehJoinville) return null;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 print:hidden ${className}`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <Building2 className="h-4 w-4 shrink-0 text-slate-500 mt-0.5 sm:mt-0" />
        <p className="leading-relaxed">
          <span className="font-semibold text-slate-800">
            Cidade ativa: {cidadeAtiva.nome}/{cidadeAtiva.uf}.
          </span>{' '}
          {AVISO_MODELO_REFERENCIA_JOINVILLE}.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-500">
          <Info className="h-3.5 w-3.5" />
          Modelo-referência
        </span>
        <button
          type="button"
          onClick={resetarParaJoinville}
          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <RotateCcw className="h-3 w-3" />
          Voltar para Joinville
        </button>
      </div>
    </div>
  );
};
