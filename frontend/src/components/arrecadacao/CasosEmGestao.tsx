import React, { useEffect, useState } from 'react';
import {
  OKRS_UPDATED_EVENT,
  calcularProgressoOkr,
  carregarOkrs,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import {
  useArrecadacao,
  type CasoArrecadacao,
  type Investigacoes,
} from '../../services/arrecadacaoApi';
import type { AutorCobranca } from '../../services/metasApi';
import { BotaoCobrar } from '../cobrancas/BotaoCobrar';
import { useEstadoMetas } from '../metas/AcessoMetas';
import { formatarPrazo, prazoVencido } from '../metas/CamposMeta';
import { ROTULO_STATUS } from '../metas/CicloMeta';
import { moeda, percentual } from './comuns';

/** A Pasta que responde pelos casos. */
export const PASTA_ARRECADACAO = 'SEFAZ';

/** Liga o caso à meta: fica gravado como o indicador de origem dela. */
export const nomeDaInvestigacao = (caso: CasoArrecadacao) => `Investigação: ${caso.titulo}`;

export function valorDoNumero(
  unidade: CasoArrecadacao['numeros'][number]['unidade'],
  valor: number | null
): string {
  if (unidade === 'reais') return moeda(valor);
  if (unidade === 'pct') return percentual(valor);
  return valor === null ? 'Sem dado' : valor.toLocaleString('pt-BR');
}

// O número que dá nome ao caso, quando não é o primeiro da lista.
const NUMERO_DO_RESUMO: Record<string, string> = { iss: 'ISS por empresa, de todos os setores' };

/** O número principal do caso em uma frase. */
export function numeroPrincipal(caso: CasoArrecadacao): string {
  const n = caso.numeros.find((x) => x.nome === NUMERO_DO_RESUMO[caso.id]) ?? caso.numeros[0];
  if (!n) return 'Sem dado';
  return `${n.nome} (${n.ano}): ${valorDoNumero(n.unidade, n.valor)}, contra ${valorDoNumero(n.unidade, n.mediana)} na mediana (${n.n} de ${n.N} cidades)`;
}

/** A meta criada a partir do caso, com a lista sempre atual. */
export function useMetaDoCaso(): (caso: CasoArrecadacao) => OkrSalvoPasta | null {
  const [okrs, setOkrs] = useState(carregarOkrs);
  useEffect(() => {
    const atualizar = () => setOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);
  return (caso) => okrs.find((o) => o.indicadorOrigem === nomeDaInvestigacao(caso)) ?? null;
}

/** Em que pé está a meta: situação, avanço e prazo. */
export function andamentoDaMeta(meta: OkrSalvoPasta): string {
  const avanco = calcularProgressoOkr(meta);
  return [
    ROTULO_STATUS[meta.status],
    avanco === null ? 'sem avanço registrado' : `avanço de ${avanco}%`,
    meta.prazo
      ? `prazo ${formatarPrazo(meta.prazo)}${prazoVencido(meta) ? ' (vencido)' : ''}`
      : 'sem prazo',
  ].join(', ');
}

/**
 * Os casos de Arrecadação dentro de Gestão, com a meta de cada um. Só os que tratam do trabalho da
 * Prefeitura (P0 da CP-01). A cobrança fica na tela da prefeita, como nas outras Pastas.
 */
export const CasosEmGestao: React.FC<{
  codigoIbge: string;
  papel: AutorCobranca;
  onAbrirCaso: (casoId: string) => void;
  onAbrirMeta: (metaId: string) => void;
}> = ({ codigoIbge, papel, onAbrirCaso, onAbrirMeta }) => {
  const { dados } = useArrecadacao<Investigacoes>('investigacoes', { codigo_base: codigoIbge });
  const { conhecidas } = useEstadoMetas();
  const metaDoCaso = useMetaDoCaso();
  const casos = (dados?.casos ?? []).filter(
    (c) => c.cp01?.finalidade === 'P0' && c.situacao !== 'descartado'
  );
  if (casos.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-900">Onde a arrecadação pode melhorar</h3>
      <p className="mt-0.5 text-xs text-slate-600">
        Casos em estudo no módulo de Arrecadação. São perguntas a responder, e não falhas provadas.
      </p>
      <ul className="mt-2 divide-y divide-slate-100">
        {casos.map((caso) => {
          const meta = metaDoCaso(caso);
          return (
            <li key={caso.id} className="py-3 text-sm text-slate-700">
              <button
                type="button"
                onClick={() => onAbrirCaso(caso.id)}
                className="text-left font-medium text-teal-800 underline"
              >
                {caso.titulo}
              </button>
              <p className="mt-0.5">{numeroPrincipal(caso)}.</p>
              {caso.cp01?.evidencia === 'E0' && (
                <p className="mt-0.5 text-xs text-slate-600">
                  Os números não mostram problema. É só uma pergunta.
                </p>
              )}
              <p className="mt-0.5 text-xs text-slate-600">Próximo passo: {caso.proximo_passo}</p>
              {conhecidas && (
                <p className="mt-0.5 text-xs text-slate-600">
                  {meta ? (
                    <>
                      Meta: {andamentoDaMeta(meta)}.{' '}
                      <button
                        type="button"
                        onClick={() => onAbrirMeta(meta.id)}
                        className="font-semibold text-teal-800 underline"
                      >
                        Ver meta
                      </button>
                    </>
                  ) : (
                    'Ainda sem meta. Ela é criada dentro do caso.'
                  )}
                </p>
              )}
              {papel === 'PREFEITA' && (
                <BotaoCobrar
                  contexto={{
                    pastaSigla: PASTA_ARRECADACAO,
                    assunto: nomeDaInvestigacao(caso),
                    metaId: meta?.id ?? null,
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
