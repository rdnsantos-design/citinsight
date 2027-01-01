import React from 'react';
import { LinkInterno } from '../../navegacao/LinkInterno';
import {
  useArrecadacao,
  type AngulosArrecadacao,
  type AngulosDoTributo,
  type FiltrosArrecadacao,
} from '../../services/arrecadacaoApi';
import { SemDado } from '../dados/SemDado';
import {
  CARTAO,
  CIDADE_COM_CASOS,
  RodapeFontes,
  moeda,
  posicaoTexto,
  variacaoTexto,
} from './comuns';

const Angulo: React.FC<{ nome: string; children: React.ReactNode }> = ({ nome, children }) => (
  <div className="rounded-lg bg-slate-50 p-3">
    <dt className="text-xs font-medium text-slate-600">{nome}</dt>
    <dd className="mt-1 text-sm text-slate-700">{children}</dd>
  </div>
);

const Variacao: React.FC<{ valor: number | null; de: string; ate: string }> = ({ valor, de, ate }) => (
  <>
    <span className="block text-base font-semibold tabular-nums text-slate-900">
      {variacaoTexto(valor)}
    </span>
    <span className="block text-xs tabular-nums">
      de {de} para {ate}
    </span>
  </>
);

const Tributo: React.FC<{ linha: AngulosDoTributo }> = ({ linha: l }) => {
  const quantidade = (n: number) => n.toLocaleString('pt-BR');
  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <h3 className="text-sm font-semibold text-slate-900">
        {l.nome}, {l.ano_inicio} a {l.ano_fim}
      </h3>
      <p className="mt-0.5 text-sm text-slate-700">{l.leitura}</p>
      <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <Angulo nome="Como é cobrado">
          {l.regra ?? <SemDado />}
          {l.mudanca && <span className="mt-1 block text-xs">{l.mudanca}</span>}
          {l.ato && l.url && (
            <a href={l.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-teal-800 underline">
              {l.ato}
            </a>
          )}
        </Angulo>
        <Angulo nome={l.pagadores?.nome ?? 'Quem paga'}>
          {l.pagadores ? (
            <>
              <Variacao
                valor={l.pagadores.variacao}
                de={quantidade(l.pagadores.inicio)}
                ate={quantidade(l.pagadores.fim)}
              />
              <span className="mt-1 block text-xs">{l.pagadores.nota}</span>
              {l.pagadores.fontes.map((f) => (
                <a
                  key={f.ano}
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block text-xs text-teal-800 underline"
                >
                  {f.fonte}
                </a>
              ))}
            </>
          ) : (
            <SemDado />
          )}
        </Angulo>
        <Angulo nome="Quanto cada um paga, em média">
          {l.por_pagador ? (
            <Variacao
              valor={l.por_pagador.variacao}
              de={moeda(l.por_pagador.inicio)}
              ate={moeda(l.por_pagador.fim)}
            />
          ) : (
            <SemDado />
          )}
        </Angulo>
        <Angulo nome="Quanto entra por habitante">
          <Variacao
            valor={l.por_habitante.valor}
            de={moeda(l.por_habitante.inicio)}
            ate={moeda(l.por_habitante.fim)}
          />
          <span className="mt-1 block text-xs">
            Cidade do meio entre as outras: {variacaoTexto(l.por_habitante.mediana)}.{' '}
            {posicaoTexto(l.por_habitante)}, com dado em {l.por_habitante.n} de {l.por_habitante.N}.
          </span>
        </Angulo>
      </dl>
      <p className="mt-2 text-xs text-slate-600">
        <strong>Falta:</strong> {l.falta}
      </p>
    </li>
  );
};

/** A regra, quem paga, quanto cada um paga e quanto entra por habitante, juntos em cada tributo. */
export const AngulosTributosSecao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<AngulosArrecadacao>('angulos', filtros);
  if (!dados) return null;
  return (
    <section className={`${CARTAO} transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <h2 className="text-base font-semibold text-slate-900">Cada tributo por quatro ângulos</h2>
      <p className="mt-1 text-sm text-slate-700">
        Arrecadar mais pode ser mais gente pagando ou cada um pagando mais. Por isso os quatro
        ângulos aparecem juntos. Valores em preços de {dados.ano_precos}, sem a inflação.
      </p>
      {dados.cidade.codigo_ibge === CIDADE_COM_CASOS && (
        <p className="mt-1 text-sm">
          <LinkInterno
            para={{ secao: 'arrecadacao', aba: 'aliquotas' }}
            className="text-teal-800 underline"
          >
            Ver o antes e depois das reduções do ISS
          </LinkInterno>
        </p>
      )}
      <ul className="mt-5 divide-y divide-slate-200">
        {dados.linhas.map((l) => (
          <Tributo key={l.tipo} linha={l} />
        ))}
      </ul>
      <div className="mt-4">
        <RodapeFontes fontes={dados.fontes}>
          O valor por pagador é a receita do ano dividida por quem está na base, e não o que alguém
          paga de fato.
        </RodapeFontes>
      </div>
    </section>
  );
};
