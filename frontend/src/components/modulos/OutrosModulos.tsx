import React from 'react';
import type { CasoArrecadacao } from '../../services/arrecadacaoApi';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { MODULOS } from '../../navegacao/modulos';
import { SERVICOS_CIDADAO, type Rota, type ServicoCidadao } from '../../navegacao/rotas';
import { CARTAO, LINK, TITULO } from '../prefeita/estilos';
import type { ModuloDeCasos } from './CaminhoDoCaso';

// Só os nomes: os textos e números dos serviços são grandes demais para a abertura do site.
const NOMES_SERVICOS: Record<ServicoCidadao, string> = {
  'posto-de-saude': 'Posto de saúde',
  creche: 'Creche',
  iluminacao: 'Iluminação das ruas',
};

const Parte: React.FC<{
  modulo: ModuloDeCasos;
  /** Um só e vários. */
  unidade: [string, string];
  itens: { nome: string; para: Rota }[];
}> = ({ modulo, unidade, itens }) => {
  const { nome, frase, inicio } = MODULOS[modulo];
  return (
    <div className="border-t border-slate-200 pt-3.5">
      <p className="text-sm text-slate-600">{nome}</p>
      <p className="font-display text-lg font-bold text-slate-900">
        {itens.length > 0 ? `${itens.length} ${unidade[itens.length === 1 ? 0 : 1]} em estudo` : frase}
      </p>
      <ul className="mt-1 text-sm text-slate-700">
        {itens.map((item) => (
          <li key={item.nome}>
            <LinkInterno
              para={item.para}
              className="inline-flex min-h-11 items-center hover:text-teal-900 hover:underline sm:min-h-7"
            >
              {item.nome}
            </LinkInterno>
          </li>
        ))}
      </ul>
      <LinkInterno para={inicio} className={`${LINK} inline-flex min-h-11 items-center`}>
        Abrir {nome}
      </LinkInterno>
    </div>
  );
};

/** Na Visão da Prefeita: o que Arrecadação e Cidadão estudam e pode virar meta em Gestão. */
export const OutrosModulos: React.FC<{ casos: CasoArrecadacao[]; ehJoinville: boolean }> = ({
  casos,
  ehJoinville,
}) => (
  <section aria-labelledby="titulo-outros-modulos" className={`${CARTAO} space-y-3.5`}>
    <div>
      <h2 id="titulo-outros-modulos" className={TITULO}>
        O que vem dos outros módulos
      </h2>
      <p className="mt-0.5 text-sm text-slate-600">Casos em estudo que podem virar meta</p>
    </div>
    <Parte
      modulo="arrecadacao"
      unidade={['caso', 'casos']}
      itens={casos.map((c) => ({ nome: c.titulo, para: { secao: 'arrecadacao', caso: c.id } }))}
    />
    <Parte
      modulo="cidadao"
      unidade={['serviço', 'serviços']}
      itens={
        ehJoinville
          ? SERVICOS_CIDADAO.map((id) => ({
              nome: NOMES_SERVICOS[id],
              para: { secao: 'cidadao', servico: id },
            }))
          : []
      }
    />
  </section>
);
