import React, { useEffect, useState } from 'react';
import {
  OKRS_UPDATED_EVENT,
  calcularProgressoOkr,
  carregarOkrs,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import { formatarDia } from '../../data/cobrancasStore';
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
import { Etiqueta, moeda, percentual } from './comuns';

/** A Pasta que responde pelos casos. */
export const PASTA_ARRECADACAO = 'SEFAZ';

/** Liga o caso à meta: fica gravado como o indicador de origem dela. */
export type OrigemDaMeta = Pick<CasoArrecadacao, 'titulo' | 'situacao'>;

export const nomeDaInvestigacao = (caso: OrigemDaMeta) => `Investigação: ${caso.titulo}`;

/** Com a causa confirmada, a meta nova já não é de investigar, e sim de melhorar. */
export const nomeDaMeta = (caso: OrigemDaMeta) =>
  caso.situacao === 'causa_confirmada' ? `Melhoria: ${caso.titulo}` : nomeDaInvestigacao(caso);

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

/** O número principal do caso em uma frase ou, nas linhas de investigação, o que já se sabe. */
export function numeroPrincipal(caso: CasoArrecadacao): string {
  if (caso.sinal) return caso.sinal.replace(/\.$/, '');
  const n = caso.numeros.find((x) => x.nome === NUMERO_DO_RESUMO[caso.id]) ?? caso.numeros[0];
  if (!n) return 'Sem dado';
  return `${n.nome} (${n.ano}): ${valorDoNumero(n.unidade, n.valor)}, contra ${valorDoNumero(n.unidade, n.mediana)} na cidade do meio (${n.n} de ${n.N} cidades)`;
}

/** A meta da etapa atual do caso ou, se ela ainda não existe, a da investigação. Lida com a lista sempre atual. */
export function useMetaDoCaso(): (caso: OrigemDaMeta) => OkrSalvoPasta | null {
  const [okrs, setOkrs] = useState(carregarOkrs);
  useEffect(() => {
    const atualizar = () => setOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);
  return (caso) =>
    okrs.find((o) => o.indicadorOrigem === nomeDaMeta(caso)) ??
    okrs.find((o) => o.indicadorOrigem === nomeDaInvestigacao(caso)) ??
    null;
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

/** Só os que tratam do trabalho da Prefeitura (P0 da CP-01) entram em Gestão. */
export const casosDaGestao = (
  dados: Investigacoes | null,
  metaDoCaso: (caso: OrigemDaMeta) => OkrSalvoPasta | null
): CasoArrecadacao[] =>
  (dados?.casos ?? []).filter(
    (c) =>
      c.cp01?.finalidade === 'P0' &&
      // A linha de investigação já está no caso principal: só entra quando há trabalho nela.
      (!c.parte_de || Boolean(c.achados?.length) || metaDoCaso(c) !== null) &&
      // Descartado pela equipe continua à vista: a prefeita precisa saber como terminou.
      (c.situacao !== 'descartado' || Boolean(c.achados?.length))
  );

interface ListaCasosProps {
  casos: CasoArrecadacao[];
  papel: AutorCobranca;
  onAbrirCaso: (casoId: string) => void;
  onAbrirMeta: (metaId: string) => void;
}

/**
 * Os casos de Arrecadação dentro de Gestão, com a meta de cada um. Só os que tratam do trabalho da
 * Prefeitura (P0 da CP-01). A cobrança fica na tela da prefeita, como nas outras Pastas.
 */
export const ListaCasos: React.FC<ListaCasosProps> = ({
  casos,
  papel,
  onAbrirCaso,
  onAbrirMeta,
}) => {
  const { conhecidas } = useEstadoMetas();
  const metaDoCaso = useMetaDoCaso();
  if (casos.length === 0) return null;

  return (
    <div>
      <h3
        className={
          papel === 'PASTA' ? 'text-lg font-bold text-slate-900' : 'text-sm font-semibold text-slate-900'
        }
      >
        Onde a arrecadação pode melhorar
      </h3>
      <p className={`mt-0.5 text-slate-600 ${papel === 'PASTA' ? 'text-sm' : 'text-xs'}`}>
        Casos em estudo no módulo de Arrecadação. São perguntas a responder, e não falhas
        provadas, até a equipe confirmar a causa.
      </p>
      <ul className="mt-2 divide-y divide-slate-100">
        {casos.map((caso) => {
          const meta = metaDoCaso(caso);
          const achado = caso.achados?.[0];
          return (
            <li key={caso.id} className="py-3 text-sm text-slate-700">
              <button
                type="button"
                onClick={() => onAbrirCaso(caso.id)}
                className="min-h-11 sm:min-h-0 text-left text-base sm:text-sm font-medium text-teal-800 underline"
              >
                {caso.titulo}
              </button>{' '}
              <Etiqueta situacao={caso.situacao} />
              <p className="mt-0.5">{numeroPrincipal(caso)}.</p>
              {achado && (
                <p className="mt-1 border-l-2 border-teal-600 pl-2.5">
                  <strong className="font-medium text-slate-900">
                    A equipe descobriu ({formatarDia(achado.registrado_em)}):
                  </strong>{' '}
                  {achado.texto}
                </p>
              )}
              {caso.cp01?.evidencia === 'E0' && !achado && (
                <p className="mt-0.5 text-xs text-slate-600">
                  Os números não mostram problema. É só uma pergunta.
                </p>
              )}
              {papel === 'PREFEITA' && caso.situacao !== 'descartado' && (
                <p className="mt-0.5 text-xs text-slate-600">Próximo passo: {caso.proximo_passo}</p>
              )}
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
                    caso.situacao !== 'descartado' &&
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

export const CasosEmGestao: React.FC<Omit<ListaCasosProps, 'casos'> & { codigoIbge: string }> = ({
  codigoIbge,
  ...lista
}) => {
  const { dados } = useArrecadacao<Investigacoes>('investigacoes', { codigo_base: codigoIbge });
  const metaDoCaso = useMetaDoCaso();
  return <ListaCasos {...lista} casos={casosDaGestao(dados, metaDoCaso)} />;
};
