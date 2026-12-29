import React from 'react';
import type { ApiPrefeitaSemaforoPasta } from '../../services/api';
import { formatarEsforcoAlvo } from '../../utils/benchmarkStats';
import { COR_TEXTO_SEMAFORO, ROTULO_SITUACAO_PASTA } from '../../utils/leituraPasta';
import { ROTULO_STATUS } from '../metas/CicloMeta';

function formatarValor(valor: number | null, unidade: string): string {
  if (valor === null || Number.isNaN(valor)) return '—';
  const formatado = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  if (unidade === 'R$/hab') return `R$ ${formatado}/hab`;
  if (unidade === '%') return `${formatado}%`;
  if (unidade) return `${formatado} ${unidade}`;
  return formatado;
}

/** Só aparece na impressão: uma página por Pasta, com espaço para as decisões. */
export const DespachoImpresso: React.FC<{
  pastas: ApiPrefeitaSemaforoPasta[];
  /** Sem servidor, os números vêm da base de apoio e o papel avisa. */
  baseDeApoio: boolean;
  metasOcultas: boolean;
}> = ({ pastas, baseDeApoio, metasOcultas }) => {
  const dataEmissao = new Date().toLocaleDateString('pt-BR');
  return (
    <div className="hidden print:block text-slate-900">
      {pastas.map((pasta: ApiPrefeitaSemaforoPasta, idx: number) => {
        const isLast = idx === pastas.length - 1;
        return (
          <section
            key={`print-${pasta.id}`}
            className={`bg-white p-6 space-y-5 ${isLast ? '' : 'break-after-page'}`}
          >
            {/* Cabeçalho institucional do despacho */}
            <header className="pb-4 border-b border-slate-300 flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium text-slate-500">
                  Prefeitura de Joinville (IBGE 4209102) · Despacho Executivo — Visão da
                  Prefeita
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  <span className="font-mono">{pasta.sigla}</span> — {pasta.nome}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Administração {pasta.tipo === 'DIRETA' ? 'Direta' : 'Indireta'} · Emitido em{' '}
                  <span className="font-mono">{dataEmissao}</span>
                </p>
                {baseDeApoio && (
                  <p className="mt-1 text-xs font-semibold text-rose-700">
                    Emitido sem conexão com o servidor: números de uma base de apoio, não
                    confirmados.
                  </p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] text-slate-500">Situação da Pasta</p>
                {baseDeApoio ? (
                  <p className="text-sm">Não carregada</p>
                ) : (
                  <>
                    <p className={`text-sm ${COR_TEXTO_SEMAFORO[pasta.semaforo_status]}`}>
                      {ROTULO_SITUACAO_PASTA[pasta.semaforo_status]}
                    </p>
                    <p className="text-[11px] text-slate-600 max-w-[200px]">
                      {pasta.semaforo_motivos.join(' · ')}
                    </p>
                  </>
                )}
              </div>
            </header>

            {/* Resumo numérico da Pasta */}
            <div className="grid grid-cols-4 gap-3 text-xs">
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Indicadores monitorados</p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                  {pasta.total_indicadores_monitorados}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Abaixo do alvo</p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                  {pasta.total_indicadores_abaixo_alvo}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">
                  {baseDeApoio ? 'Sem painel (impacto alto)' : 'Ações paradas (impacto alto)'}
                </p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                  {pasta.alavancas_bloqueadas_alto_impacto}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-slate-500">Metas cadastradas</p>
                <p className="mt-1 text-lg font-bold font-mono tabular-nums">
                  {pasta.total_okrs}
                </p>
              </div>
            </div>

            {/* Indicadores Estratégicos e Gap para o Alvo */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Indicadores e quanto falta para o alvo (cidades de 500 mil a 1 milhão de habitantes)
              </h3>
              {pasta.indicadores.length === 0 ? (
                <p className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
                  Nenhum indicador público ligado a esta Pasta até o momento.
                </p>
              ) : (
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3">Indicador · Ano</th>
                      <th className="py-2 px-3 text-right">Joinville</th>
                      <th className="py-2 px-3 text-right">Cidade do meio / 20% melhores</th>
                      <th className="py-2 px-3">Quanto falta para o alvo</th>
                      <th className="py-2 px-3 text-right">Cidades com dado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pasta.indicadores.map((ind) => (
                      <tr key={ind.indicador_codigo}>
                        <td className="py-2 px-3">
                          <span className="font-medium">{ind.nome}</span>
                          {ind.ano_competencia ? ` (Ano ${ind.ano_competencia})` : ''}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatarValor(ind.valor_base, ind.unidade)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {formatarValor(ind.mediana, ind.unidade)} /{' '}
                          {formatarValor(ind.p80, ind.unidade)}
                        </td>
                        <td className="py-2 px-3 tabular-nums">
                          {formatarEsforcoAlvo(
                            ind.gap_para_p80,
                            'P80',
                            ind.unidade,
                            ind.menor_e_melhor
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {ind.n_municipios_calculo}/{ind.total_municipios_faixa}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Alavancas Operacionais (Joinville 360 / FEPESE) */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">
                Ações que melhoram os índices
              </h3>
              {pasta.alavancas.length === 0 ? (
                <p className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
                  Nenhuma ação ligada a esta Pasta.
                </p>
              ) : (
                <table className="w-full text-left border-collapse text-xs border border-slate-200">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3">Ação</th>
                      <th className="py-2 px-3">Andamento</th>
                      <th className="py-2 px-3">Impacto</th>
                      <th className="py-2 px-3 text-right">Nota</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pasta.alavancas.map((alav, aIdx) => (
                      <tr key={`${alav.id ?? aIdx}`}>
                        <td className="py-2 px-3 font-medium">
                          {alav.indicador_operacional}
                        </td>
                        <td className="py-2 px-3">{alav.status_esteira}</td>
                        <td className="py-2 px-3">
                          {alav.nivel_impacto} (peso {alav.peso_impacto})
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {alav.score_prioridade.toLocaleString('pt-BR', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Metas da Pasta */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">Metas da Pasta</h3>
              {pasta.okrs.length === 0 ? (
                <p className="text-xs text-slate-600 border border-slate-200 rounded-lg p-3">
                  {metasOcultas && pasta.total_okrs > 0
                    ? `Esta Pasta tem ${pasta.total_okrs} meta${pasta.total_okrs === 1 ? '' : 's'}. Informe o código de acesso em Pastas e metas para ver o texto.`
                    : 'Nenhuma meta cadastrada para esta Pasta.'}
                </p>
              ) : (
                <ul className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  {pasta.okrs.map((okr) => (
                    <li key={okr.id} className="py-2 px-3 flex justify-between gap-3">
                      <span className="font-medium">{okr.titulo}</span>
                      <span className="font-mono text-slate-600 whitespace-nowrap">
                        {okr.ciclo_referencia} · {ROTULO_STATUS[okr.status]} · {okr.total_key_results} resultados esperados
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Espaço limpo para anotações do despacho */}
            <div className="pt-2 space-y-3">
              <h3 className="text-xs font-semibold text-slate-900">
                Encaminhamentos e Decisões do Despacho
              </h3>
              <div className="space-y-5 pt-2">
                <div className="border-b border-slate-300 h-4" />
                <div className="border-b border-slate-300 h-4" />
                <div className="border-b border-slate-300 h-4" />
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
