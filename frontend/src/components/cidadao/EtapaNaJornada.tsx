import React from 'react';
import { ChevronRight } from 'lucide-react';
import { formatarDia } from '../../data/cobrancasStore';
import {
  JORNADAS_EM,
  PAGINAS_ANTIGAS,
  PAGINA_DA_JORNADA,
  etapaDe,
  jornadaDe,
  ligadosA,
  nomeDoServico,
  papelDe,
} from '../../data/jornadasServicos';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { CARTAO, TITULO } from '../prefeita/estilos';

const LINK = 'text-teal-800 underline';

/** Fora dos 94 não há página nossa: o link vai para a Carta. */
export const LinkDoServico: React.FC<{ id: string; nome?: string; nos94?: boolean }> = ({
  id,
  nome = nomeDoServico(id),
  nos94 = true,
}) =>
  nos94 ? (
    <LinkInterno para={{ secao: 'cidadao', ficha: id }} className={LINK}>
      {nome}
    </LinkInterno>
  ) : (
    <a href={`https://www.joinville.sc.gov.br/servicos/${id}/`} target="_blank" rel="noreferrer" className={LINK}>
      {nome}
    </a>
  );

const Linha: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <div className="py-4 lg:grid lg:grid-cols-[16rem_1fr] lg:gap-6">
    <h3 className="text-base font-bold text-slate-900">{titulo}</h3>
    <div className="mt-1 max-w-3xl space-y-1 text-sm text-slate-700 lg:mt-0.5">{children}</div>
  </div>
);

/** A etapa em que o serviço entra, o que se conta e o que não se soma. */
export const EtapaNaJornada: React.FC<{ id: string }> = ({ id }) => {
  const etapa = etapaDe(id);
  if (!etapa) return null;
  const papel = papelDe(etapa);
  const jornada = jornadaDe(id);
  const ligados = ligadosA(id);
  const pagina = PAGINA_DA_JORNADA[etapa.jornada];
  const antigas = PAGINAS_ANTIGAS.filter((p) => p.para === id);

  return (
    <section className={CARTAO} aria-labelledby="titulo-jornada">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="titulo-jornada" className={TITULO}>
          Onde entra na jornada da pessoa
        </h2>
        <EtiquetaOrigem origem="hipotese" />
      </div>
      <div className="mt-2 divide-y divide-slate-200">
        <Linha titulo="O que acontece aqui">
          <p className="text-base text-slate-900">{etapa.etapa}</p>
          <p>
            {papel.nome}.
            {jornada && (
              <>
                {' '}
                Faz parte de{' '}
                <LinkInterno
                  para={{ secao: 'cidadao', aba: 'jornadas', jornada: pagina }}
                  className={LINK}
                >
                  {jornada.nome}
                </LinkInterno>
                .
              </>
            )}
            {!jornada && pagina && (
              <>
                {' '}
                <LinkInterno para={{ secao: 'cidadao', aba: 'jornadas', jornada: pagina }} className={LINK}>
                  Ver etapa por etapa
                </LinkInterno>
              </>
            )}
          </p>
        </Linha>
        <Linha titulo="Caminho deste tipo de serviço">
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-slate-900">
            {papel.passos.map((passo, i) => (
              <li key={passo} className="inline-flex items-center gap-1.5">
                {passo}
                {i < papel.passos.length - 1 && (
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                )}
              </li>
            ))}
          </ol>
          <p>É um modelo geral. Nem todos passam por todas as etapas.</p>
        </Linha>
        <Linha titulo="Quando termina">
          <p>{papel.termina}</p>
        </Linha>
        <Linha titulo="O que se conta">
          <p>{papel.conta}.</p>
        </Linha>
        <Linha titulo="Para não contar duas vezes">
          <p>{papel.cuidado}</p>
        </Linha>
        {ligados.length > 0 && (
          <Linha titulo="Serviços ligados a este">
            <ul className="space-y-2.5">
              {ligados.map((l) => (
                <li key={l.id}>
                  <LinkDoServico {...l} />
                  <p>{l.texto}</p>
                </li>
              ))}
            </ul>
          </Linha>
        )}
        {etapa.canais.length > 0 && (
          <Linha titulo="Canais citados na Carta">
            <ul>
              {etapa.canais.map((canal) => (
                <li key={canal}>
                  <LinkDoServico id={canal} />
                </li>
              ))}
            </ul>
            <p>A página cita o canal. Não sabemos quantos pedidos chegam por ele.</p>
          </Linha>
        )}
        {antigas.length > 0 && (
          <Linha titulo="Páginas que apontam para esta">
            <ul className="space-y-1">
              {antigas.map((p) => (
                <li key={p.id}>
                  <LinkDoServico id={p.id} nome={p.nome} nos94={false} />
                  {p.mesmoServico
                    ? ': é a mesma página em espanhol. Não é outro serviço.'
                    : `: descontinuada, com aviso de ${p.aviso}. Os números de 2024 e 2025 não mudam por isso.`}
                </li>
              ))}
            </ul>
          </Linha>
        )}
      </div>
      <p className="border-t border-slate-200 pt-4 text-sm text-slate-600">
        Leitura da pesquisa sobre a Carta de Serviços, de {formatarDia(JORNADAS_EM)}. Falta a Pasta confirmar as
        etapas, e nenhum sistema mostrou ainda que os casos estão ligados.
      </p>
    </section>
  );
};
