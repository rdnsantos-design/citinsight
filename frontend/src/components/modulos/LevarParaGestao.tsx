import React, { useState } from 'react';
import { fimDoCicloPadrao } from '../../data/okrsLocalStore';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { navegar } from '../../navegacao/navegador';
import type { Rota } from '../../navegacao/rotas';
import {
  nomeDaMeta,
  useMetaDoCaso,
  type OrigemDaMeta,
} from '../arrecadacao/CasosEmGestao';
import { andamentoDaMeta } from '../metas/andamentoDaMeta';
import { useEstadoMetas } from '../metas/AcessoMetas';
import { FormularioMeta } from '../metas/FormularioMeta';
import { BOTAO_PRINCIPAL } from '../prefeita/estilos';
import type { ModuloDeCasos } from './CaminhoDoCaso';

const rotaDaMeta = (meta: string): Rota => ({ secao: 'pastas', aba: 'metas', meta });

/** Passagem do caso para Gestão: cria a meta e abre a página dela, ou abre a que já existe. */
export const LevarParaGestao: React.FC<{
  modulo: ModuloDeCasos;
  caso: OrigemDaMeta;
  pastaSigla: string;
  proximoPasso: string;
  /** Objetivo e resultados já escritos, que são de investigação. */
  textos: { objetivo: string; resultados: string[] };
  /** A Pasta é só sugestão. */
  pastaAConfirmar?: boolean;
}> = ({ modulo, caso, pastaSigla, proximoPasso, textos, pastaAConfirmar = false }) => {
  const { podeEditar } = useEstadoMetas();
  const meta = useMetaDoCaso()(caso);
  const [preparando, setPreparando] = useState(false);
  const confirmada = caso.situacao === 'causa_confirmada';
  // Com a causa confirmada, a investigação terminou e ainda falta a meta de melhoria.
  const metaDaEtapa = meta?.indicadorOrigem === nomeDaMeta(caso);

  return (
    <div className="space-y-4">
      {meta && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <LinkInterno para={rotaDaMeta(meta.id)} className={`${BOTAO_PRINCIPAL} shrink-0`}>
            Ver a meta em Gestão
          </LinkInterno>
          <p className="text-sm text-slate-600">
            {metaDaEtapa ? 'Este caso já é' : 'A investigação deste caso foi'} uma meta da Pasta{' '}
            {meta.pastaSigla}. {andamentoDaMeta(meta)}.
          </p>
        </div>
      )}
      {caso.situacao === 'descartado' ? (
        <p className="text-sm text-slate-600">
          Caso descartado: não há o que investigar em uma meta nova.
        </p>
      ) : metaDaEtapa ? null : podeEditar ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <button
            type="button"
            onClick={() => setPreparando(true)}
            className={`${BOTAO_PRINCIPAL} shrink-0`}
          >
            Levar para Gestão
          </button>
          <p className="text-sm text-slate-600">
            Vira uma meta{confirmada && ' de melhoria'} da Pasta {pastaSigla}
            {pastaAConfirmar && ', que você pode trocar'}.{' '}
            {confirmada && 'O objetivo e os resultados são vocês que escrevem. '}
            Nada é gravado até você confirmar.
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          Para levar este caso para Gestão, libere a edição em Pastas e metas.
        </p>
      )}
      {preparando && (
        <FormularioMeta
          pastaSigla={pastaSigla}
          vindoDe={modulo}
          contexto={{
            origem: 'MANUAL',
            indicadorNome: nomeDaMeta(caso),
            semPropostaIa: true,
            ...(confirmada ? {} : textos),
            planoAcao: [{ acao: proximoPasso, fontes: [] }],
            // Sem prazo, a meta nunca apareceria como vencida para a prefeita.
            prazo: fimDoCicloPadrao(),
          }}
          onFechar={() => setPreparando(false)}
          onSalvo={(id) => navegar(rotaDaMeta(id))}
        />
      )}
    </div>
  );
};
