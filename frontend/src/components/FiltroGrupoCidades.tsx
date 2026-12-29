import React, { useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { ANO_BASE_IBGE_PADRAO, type MunicipioBenchmark } from '../data/citinsightData';

const POP_MIN_PADRAO = 500_000;
const POP_MAX_PADRAO = 1_000_000;

export const FAIXA_PADRAO = {
  popMinInput: String(POP_MIN_PADRAO),
  popMaxInput: String(POP_MAX_PADRAO),
};

export type CidadeFiltro = Pick<
  MunicipioBenchmark,
  | 'codigo_ibge'
  | 'nome'
  | 'uf'
  | 'is_principal'
  | 'populacao_estimada'
  | 'ano_populacao_ibge'
>;

export interface GrupoCidades {
  modo: 'faixa' | 'livre';
  popMinInput: string;
  popMaxInput: string;
  /** Cidades escolhidas no modo livre, sem a de referência. */
  pares: string[];
}

/** Faixa de 500 mil a 1 milhão, com as mesmas cidades já marcadas no modo livre. */
export function criarGrupoPadrao(municipios: CidadeFiltro[], codigoBase: string): GrupoCidades {
  return {
    modo: 'faixa',
    ...FAIXA_PADRAO,
    pares: municipios
      .filter(
        (m) =>
          m.codigo_ibge !== codigoBase &&
          m.populacao_estimada >= POP_MIN_PADRAO &&
          m.populacao_estimada <= POP_MAX_PADRAO
      )
      .map((m) => m.codigo_ibge),
  };
}

export function limitesDaFaixa(grupo: GrupoCidades): {
  popMin: number;
  popMax: number;
  valida: boolean;
} {
  const min = Number(grupo.popMinInput.replace(/\D/g, ''));
  const max = Number(grupo.popMaxInput.replace(/\D/g, ''));
  const popMin = Number.isFinite(min) && min >= 0 ? min : 0;
  const popMax = Number.isFinite(max) && max > 0 ? max : 50_000_000;
  return { popMin, popMax, valida: popMin <= popMax };
}

function formatCompactPop(pop: number): string {
  if (pop >= 1_000_000) return `${(pop / 1_000_000).toFixed(2).replace('.', ',')}M`;
  return `${Math.round(pop / 1_000)}k`;
}

interface FiltroGrupoCidadesProps {
  municipios: CidadeFiltro[];
  codigoBase: string;
  onMudarBase: (codigo: string) => void;
  grupo: GrupoCidades;
  onMudarGrupo: (grupo: GrupoCidades) => void;
}

/** Cidade de referência e grupo de comparação: por faixa de habitantes ou por escolha livre. */
export const FiltroGrupoCidades: React.FC<FiltroGrupoCidadesProps> = ({
  municipios,
  codigoBase,
  onMudarBase,
  grupo,
  onMudarGrupo,
}) => {
  const { modo, popMinInput, popMaxInput, pares } = grupo;
  const [buscaCidade, setBuscaCidade] = useState('');

  const municipiosOrdenados = useMemo(
    () =>
      [...municipios].sort((a, b) => {
        if (a.is_principal && !b.is_principal) return -1;
        if (!a.is_principal && b.is_principal) return 1;
        return a.nome.localeCompare(b.nome, 'pt-BR');
      }),
    [municipios]
  );
  const municipioBase = municipios.find((m) => m.codigo_ibge === codigoBase) ?? municipios[0];
  const anoBaseIbge = municipioBase?.ano_populacao_ibge ?? ANO_BASE_IBGE_PADRAO;

  const { popMin, popMax, valida: faixaValida } = limitesDaFaixa(grupo);
  const municipiosNaFaixa = municipios
    .filter((m) => m.populacao_estimada >= popMin && m.populacao_estimada <= popMax)
    .sort((a, b) => b.populacao_estimada - a.populacao_estimada);
  const baseEstaNaFaixa = municipiosNaFaixa.some(
    (m) => m.codigo_ibge === municipioBase?.codigo_ibge
  );

  const termo = buscaCidade.trim().toLowerCase();
  const candidatosPares = municipiosOrdenados.filter(
    (m) =>
      m.codigo_ibge !== municipioBase?.codigo_ibge &&
      (!termo ||
        m.nome.toLowerCase().includes(termo) ||
        m.uf.toLowerCase().includes(termo) ||
        m.codigo_ibge.includes(termo))
  );

  const mudar = (parte: Partial<GrupoCidades>) => onMudarGrupo({ ...grupo, ...parte });

  const mudarBase = (codigo: string) => {
    onMudarBase(codigo);
    mudar({ pares: pares.filter((c) => c !== codigo) });
  };

  const escolher = (criterio: (m: CidadeFiltro) => boolean) =>
    mudar({
      pares: municipios
        .filter((m) => m.codigo_ibge !== municipioBase?.codigo_ibge && criterio(m))
        .map((m) => m.codigo_ibge),
    });

  const togglePeer = (codigo: string) =>
    mudar({
      pares: pares.includes(codigo) ? pares.filter((c) => c !== codigo) : [...pares, codigo],
    });

  const applyPresetFaixa = (min: number, max: number) =>
    mudar({ popMinInput: String(min), popMaxInput: String(max) });

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <div className="lg:col-span-4 space-y-1.5">
          <label
            htmlFor="select-municipio-base"
            className="block text-xs font-medium text-slate-700"
          >
            Município de referência ({municipios.length} disponíveis)
          </label>
          <select
            id="select-municipio-base"
            value={municipioBase?.codigo_ibge ?? ''}
            onChange={(e) => mudarBase(e.target.value)}
            className="w-full px-3 py-2 text-sm font-medium bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
          >
            {municipiosOrdenados.map((m) => (
              <option key={m.codigo_ibge} value={m.codigo_ibge}>
                {m.nome} ({m.uf}) — {m.populacao_estimada.toLocaleString('pt-BR')} hab.
              </option>
            ))}
          </select>
        </div>

        {modo === 'faixa' ? (
          <>
            <div className="lg:col-span-3 space-y-1.5">
              <label
                htmlFor="input-pop-min"
                className="block text-xs font-medium text-slate-700"
              >
                População mínima (hab.)
              </label>
              <input
                id="input-pop-min"
                type="number"
                min={0}
                step={50000}
                value={popMinInput}
                onChange={(e) => mudar({ popMinInput: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="lg:col-span-3 space-y-1.5">
              <label
                htmlFor="input-pop-max"
                className="block text-xs font-medium text-slate-700"
              >
                População máxima (hab.)
              </label>
              <input
                id="input-pop-max"
                type="number"
                min={0}
                step={50000}
                value={popMaxInput}
                onChange={(e) => mudar({ popMaxInput: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="lg:col-span-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyPresetFaixa(POP_MIN_PADRAO, POP_MAX_PADRAO)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                500k – 1M
              </button>
            </div>
          </>
        ) : (
          <div className="lg:col-span-8 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscaCidade}
                onChange={(e) => setBuscaCidade(e.target.value)}
                placeholder="Filtrar cidades por nome, UF ou IBGE..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  escolher(
                    (m) =>
                      m.populacao_estimada >= POP_MIN_PADRAO && m.populacao_estimada <= POP_MAX_PADRAO
                  )
                }
                className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap"
              >
                Faixa 500k–1M
              </button>
              <button
                type="button"
                onClick={() => escolher((m) => m.uf === 'SC')}
                className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap"
              >
                Apenas SC
              </button>
              <button
                type="button"
                onClick={() => escolher(() => true)}
                className="px-2.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-700/20 rounded-lg whitespace-nowrap"
              >
                Todas ({municipios.length - 1})
              </button>
              {pares.length > 0 && (
                <button
                  type="button"
                  onClick={() => mudar({ pares: [] })}
                  className="px-2.5 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mode A metadata strip OR Mode B peer chips */}
      {modo === 'faixa' ? (
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-600 tabular-nums">
              <strong className="text-slate-900">
                {municipiosNaFaixa.length}{' '}
                {municipiosNaFaixa.length === 1 ? 'município' : 'municípios'} na faixa
              </strong>{' '}
              ({popMin.toLocaleString('pt-BR')} a {popMax.toLocaleString('pt-BR')} hab.)
              <span aria-hidden="true" className="mx-2 text-slate-300">
                ·
              </span>
              IBGE Tabela 6579 (Ano-base {anoBaseIbge})
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => applyPresetFaixa(350_000, 1_000_000)}
                className="text-teal-700 hover:text-teal-900 font-medium whitespace-nowrap"
              >
                350 mil – 1 milhão
              </button>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <button
                type="button"
                onClick={() => applyPresetFaixa(1_000_000, 50_000_000)}
                className="text-teal-700 hover:text-teal-900 font-medium whitespace-nowrap"
              >
                Acima de 1 milhão
              </button>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <button
                type="button"
                onClick={() => applyPresetFaixa(0, 50_000_000)}
                className="text-teal-700 hover:text-teal-900 font-medium whitespace-nowrap"
              >
                Todos os {municipios.length} municípios
              </button>
            </div>
          </div>

          {!faixaValida && (
            <p className="text-xs text-rose-700 font-medium">
              A população mínima deve ser menor ou igual à população máxima.
            </p>
          )}

          {faixaValida && municipiosNaFaixa.length > 0 && (
            <p className="text-xs text-slate-500 leading-relaxed">
              Grupo da faixa:{' '}
              {municipiosNaFaixa
                .map((m) => `${m.nome}/${m.uf} (${formatCompactPop(m.populacao_estimada)})`)
                .join(' · ')}
            </p>
          )}

          {faixaValida && municipioBase && !baseEstaNaFaixa && municipiosNaFaixa.length > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {municipioBase.nome} ({municipioBase.populacao_estimada.toLocaleString('pt-BR')}{' '}
              hab.) está fora da faixa selecionada. Os valores da cidade seguem visíveis ao lado
              da média e cidade do meio do grupo, mas posição e percentil só são calculados para
              municípios dentro da faixa.
            </p>
          )}
        </div>
      ) : (
        <div className="pt-4 border-t border-slate-100 space-y-2.5">
          <p className="text-xs text-slate-600">
            Comparando{' '}
            <strong className="text-teal-900">
              {municipioBase?.nome} ({municipioBase?.uf})
            </strong>{' '}
            contra{' '}
            <strong className="text-slate-900">
              {pares.length}{' '}
              {pares.length === 1
                ? 'município selecionado'
                : 'municípios selecionados'}
            </strong>
            :
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {candidatosPares.map((city) => {
              const active = pares.includes(city.codigo_ibge);
              return (
                <button
                  key={city.codigo_ibge}
                  type="button"
                  aria-pressed={active}
                  onClick={() => togglePeer(city.codigo_ibge)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700 ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {city.nome} ({city.uf}) · {formatCompactPop(city.populacao_estimada)}
                </button>
              );
            })}
            {candidatosPares.length === 0 && (
              <span className="text-xs text-slate-500">
                Nenhum município encontrado para "{buscaCidade}".
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
