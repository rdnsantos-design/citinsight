import React from 'react';
import { ExternalLink } from 'lucide-react';
import { IGMA_2026 } from '../../data/igma2026';

const nota = (valor: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ANOS = Object.keys(IGMA_2026.geral.notasPorAno);

/** Nota geral e pilares de Joinville no IGMA, com as posições e a nota de cada ano. */
export const IgmaPilaresPanel: React.FC = () => (
  <section
    aria-label="Notas de Joinville no IGMA por pilar"
    className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
  >
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Notas por pilar</h2>
        <p className="text-xs text-slate-600">
          De 0 a 100. As notas dos anos anteriores são as que o IGMA mostra na versão de 17/09/2026.
        </p>
      </div>
      <a
        href={IGMA_2026.endereco}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-700"
      >
        Ver no site do IGMA
        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
      </a>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-slate-600 border-b border-slate-200">
          <tr>
            <th className="py-2 pr-3 font-semibold">Pilar</th>
            {ANOS.map((ano) => (
              <th key={ano} className="py-2 px-3 font-semibold text-right">{ano}</th>
            ))}
            <th className="py-2 px-3 font-semibold text-right">Brasil</th>
            <th className="py-2 px-3 font-semibold text-right">Santa Catarina</th>
            <th className="py-2 pl-3 font-semibold text-right">500 mil a 1 milhão de hab.</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 tabular-nums text-slate-700">
          {[IGMA_2026.geral, ...IGMA_2026.pilares].map((linha, i) => (
            <tr key={linha.nome} className={i === 0 ? 'bg-slate-50 font-semibold text-slate-900' : ''}>
              <td className="py-2.5 pr-3 min-w-44">{i === 0 ? 'Nota geral' : linha.nome}</td>
              {ANOS.map((ano, j) => (
                <td
                  key={ano}
                  className={`py-2.5 px-3 text-right ${j === ANOS.length - 1 ? 'font-semibold text-slate-900' : ''}`}
                >
                  {nota(linha.notasPorAno[ano])}
                </td>
              ))}
              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                {linha.posicaoBrasil.toLocaleString('pt-BR')}º de {IGMA_2026.totalBrasil.toLocaleString('pt-BR')}
              </td>
              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                {linha.posicaoSc}º de {IGMA_2026.totalSc}
              </td>
              <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                {linha.posicaoFaixa.posicao}º de {linha.posicaoFaixa.total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
