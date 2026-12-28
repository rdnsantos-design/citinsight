import React, { useState } from 'react';
import { QualidadeArrecadacao } from '../components/arrecadacao/QualidadeArrecadacao';
import { ResumoArrecadacao } from '../components/arrecadacao/ResumoArrecadacao';
import { SemResposta } from '../components/arrecadacao/comuns';
import { useCidadeAtiva } from '../context/CidadeContext';
import {
  useArrecadacao,
  type BaseValor,
  type CidadeArrecadacao,
  type FiltrosArrecadacao,
} from '../services/arrecadacaoApi';

type Aba = 'resumo' | 'qualidade';

const ABAS: { id: Aba; label: string }[] = [
  { id: 'resumo', label: 'Resumo' },
  { id: 'qualidade', label: 'Fontes e qualidade' },
];
const ANOS = [2025, 2024, 2023, 2022, 2021, 2020, 2019];
const CAMPO =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700';

const Filtro: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <label className="block space-y-1.5">
    <span className="block text-xs font-medium text-slate-700">{rotulo}</span>
    {children}
  </label>
);

export const ArrecadacaoView: React.FC = () => {
  const { cidadeAtiva } = useCidadeAtiva();
  const cidades = useArrecadacao<CidadeArrecadacao[]>('cidades');
  const [aba, setAba] = useState<Aba>('resumo');
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [ano, setAno] = useState(ANOS[0]);
  const [base, setBase] = useState<BaseValor>('liquida');

  const lista = cidades.dados ?? [];
  const codigoBase =
    escolhida ??
    lista.find((c) => c.codigo_ibge === cidadeAtiva.codigoIbge)?.codigo_ibge ??
    lista.find((c) => c.is_principal)?.codigo_ibge;
  const filtros: FiltrosArrecadacao = { codigo_base: codigoBase, base };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Arrecadação
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Quanto a cidade arrecada em impostos e taxas e como fica ao lado de cidades do mesmo porte,
          com as contas oficiais enviadas ao Tesouro Nacional.
        </p>
      </div>

      <div className="print:hidden flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
        {ABAS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={aba === item.id}
            onClick={() => setAba(item.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              aba === item.id
                ? 'bg-teal-50 border-teal-300 text-teal-900'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {!cidades.dados ? (
        <SemResposta carregando={cidades.carregando} />
      ) : (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Filtro rotulo="Município">
              <select
                value={codigoBase}
                onChange={(e) => setEscolhida(e.target.value)}
                className={CAMPO}
              >
                {lista.map((c) => (
                  <option key={c.codigo_ibge} value={c.codigo_ibge}>
                    {c.nome} ({c.uf})
                  </option>
                ))}
              </select>
            </Filtro>
            {aba === 'resumo' && (
              <>
                <Filtro rotulo="Ano">
                  <select
                    value={ano}
                    onChange={(e) => setAno(Number(e.target.value))}
                    className={CAMPO}
                  >
                    {ANOS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </Filtro>
                <Filtro rotulo="Valor">
                  <select
                    value={base}
                    onChange={(e) => setBase(e.target.value as BaseValor)}
                    className={CAMPO}
                  >
                    <option value="liquida">Líquido (depois das deduções)</option>
                    <option value="bruta">Bruto</option>
                  </select>
                </Filtro>
              </>
            )}
          </section>
          {aba === 'resumo' && <ResumoArrecadacao filtros={{ ...filtros, ano }} />}
          {aba === 'qualidade' && <QualidadeArrecadacao filtros={filtros} />}
        </>
      )}
    </div>
  );
};
