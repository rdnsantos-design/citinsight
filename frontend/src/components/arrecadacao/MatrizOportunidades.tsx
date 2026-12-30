import React from 'react';
import type { CasoArrecadacao, Investigacoes } from '../../services/arrecadacaoApi';
import type { OkrSalvoPasta } from '../../data/okrsLocalStore';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { andamentoDaMeta } from '../metas/andamentoDaMeta';
import { BOTAO } from '../prefeita/estilos';
import { numeroPrincipal } from './CasosEmGestao';
import { Etiqueta } from './comuns';

/** Casos principais, cada um com as linhas de investigação dele, em qualquer nível. */
export function agruparCasos(casos: CasoArrecadacao[]) {
  const ids = new Set(casos.map((c) => c.id));
  const raiz = (caso: CasoArrecadacao): string => {
    const acima = casos.find((c) => c.id === caso.parte_de);
    return acima ? raiz(acima) : caso.id;
  };
  const ehLinha = (c: CasoArrecadacao) => Boolean(c.parte_de && ids.has(c.parte_de));
  return casos
    .filter((c) => !ehLinha(c))
    .map((caso) => ({
      caso,
      linhas: casos.filter((c) => ehLinha(c) && raiz(c) === caso.id),
    }));
}

const COLUNAS = 'lg:grid lg:grid-cols-[1.2fr_1.5fr_1fr_1.7fr_1.1fr] lg:gap-4';

/** O nome da coluna aparece junto do valor no celular, onde a lista vira cartões. */
const Celula: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div className="mt-2 lg:mt-0">
    <span className="block text-xs font-semibold text-slate-600 lg:sr-only">{rotulo}</span>
    {children}
  </div>
);

/**
 * A primeira tela do módulo: onde há oportunidade, o que se vê, com quem aprender, o que fazer agora e
 * em que pé está. Sem nota nem ordem de tamanho: a ordem é a da CP-01.
 */
export const MatrizOportunidades: React.FC<{
  dados: Investigacoes;
  metaDoCaso: (caso: CasoArrecadacao) => OkrSalvoPasta | null;
}> = ({ dados, metaDoCaso }) => {
  const semCondicoesIguais = dados.casos.every(
    (c) => c.cp01?.normalizacao.estado === 'BLOQUEADO_DADOS'
  );
  const oQueSeVe = (caso: CasoArrecadacao) =>
    caso.id === 'aliquotas' && dados.aliquotas_a_rever
      ? `${dados.aliquotas_a_rever.servicos.length} serviços com alíquota bem abaixo do país`
      : numeroPrincipal(caso);
  const acompanhamento = (caso: CasoArrecadacao) => {
    const meta = metaDoCaso(caso);
    if (meta) return `Meta: ${andamentoDaMeta(meta)}`;
    if (caso.achados?.length) return 'Equipe já registrou achado';
    return caso.situacao === 'descartado' ? 'Encerrado' : 'Ainda sem meta';
  };
  const link = (caso: CasoArrecadacao) => (
    <LinkInterno
      para={{ secao: 'arrecadacao', caso: caso.id }}
      className="text-base font-bold text-slate-900 leading-snug hover:underline"
    >
      {caso.titulo}
    </LinkInterno>
  );
  return (
    <>
      {semCondicoesIguais && (
        <p className="mt-2 text-sm text-slate-700">
          <strong className="font-medium text-slate-900">A diferença continua com regras iguais?</strong>{' '}
          Ainda não dá para dizer em nenhum caso: nenhuma cidade publica todos os dados. O motivo está
          dentro de cada um.
        </p>
      )}
      <div className="mt-4 text-sm text-slate-700">
        <div
          aria-hidden="true"
          className={`hidden ${COLUNAS} border-b border-slate-200 pb-2 text-xs font-semibold text-slate-600`}
        >
          <span>Oportunidade</span>
          <span>O que se vê</span>
          <span>Cidades para estudar</span>
          <span>O que fazer agora</span>
          <span>Acompanhamento</span>
        </div>
        <ul className="divide-y divide-slate-200">
          {agruparCasos(dados.casos).map(({ caso, linhas }) => (
            <li key={caso.id} className="py-5">
              <div className={COLUNAS}>
                <div className="space-y-2">
                  {link(caso)}
                  <span className="block">
                    <Etiqueta situacao={caso.situacao} />
                  </span>
                  <LinkInterno
                    para={{ secao: 'arrecadacao', caso: caso.id }}
                    className={BOTAO}
                  >
                    Abrir caso
                    <span className="sr-only">: {caso.titulo}</span>
                  </LinkInterno>
                </div>
                <Celula rotulo="O que se vê">{oQueSeVe(caso)}</Celula>
                <Celula rotulo="Cidades para estudar">
                  {caso.cidades_estudo?.length ? (
                    caso.cidades_estudo.join(', ')
                  ) : (
                    <span className="text-slate-600">Ainda não escolhidas</span>
                  )}
                </Celula>
                <Celula rotulo="O que fazer agora">{caso.proximo_passo}</Celula>
                <Celula rotulo="Acompanhamento">{acompanhamento(caso)}</Celula>
              </div>
              {linhas.length > 0 && (
                <details className="mt-4 rounded-xl bg-fundo px-4 py-3">
                  <summary className="cursor-pointer text-sm font-semibold text-slate-800">
                    {linhas.length} perguntas de trabalho dentro deste caso
                  </summary>
                  <ul className="mt-2 space-y-2.5">
                    {linhas.map((l) => (
                      <li key={l.id}>
                        {link(l)}
                        <span className="block text-sm text-slate-600">
                          {numeroPrincipal(l)}. {acompanhamento(l)}.
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
};
