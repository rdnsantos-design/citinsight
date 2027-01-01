import React, { useState } from 'react';
import { LinkDoServico } from '../components/cidadao/EtapaNaJornada';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { EtiquetaOrigem } from '../components/dados/EtiquetaOrigem';
import { ABERTURA, BOTAO, CARTAO, TITULO, TITULO_PAGINA } from '../components/prefeita/estilos';
import { formatarDia } from '../data/cobrancasStore';
import {
  ETAPAS,
  JORNADAS,
  JORNADAS_EM,
  JORNADA_DOS_CANAIS,
  PAGINA_DA_JORNADA,
  RELACOES,
  SERVICOS_ETAPA_POR_ETAPA,
  etapaDe,
  nomeDoServico,
  type Jornada,
  type Relacao,
} from '../data/jornadasServicos';
import { LinkInterno } from '../navegacao/LinkInterno';
import { NOME_GRUPO, observadoPorId } from '../data/servicosObservados';

const CAMINHOS = JORNADAS.filter((j) => j.id !== JORNADA_DOS_CANAIS);
const CANAIS = JORNADAS.filter((j) => j.id === JORNADA_DOS_CANAIS).flatMap((j) => j.servicos);
const nosCaminhos = CAMINHOS.flatMap((j) => j.servicos).length;
const SO_INFORMAM = ETAPAS.filter((e) => !e.entrega && !CANAIS.includes(e.id));

const juntos = ({ de, para }: Relacao) =>
  JORNADAS.some((j) => j.servicos.includes(de.id) && j.servicos.includes(para.id));
/** O que se liga de um caminho a outro, ou a um serviço fora dos 94. */
const OUTRAS = RELACOES.filter((r) => !juntos(r));

const PRIMEIRAS = 8;

const Caminho: React.FC<{ jornada: Jornada }> = ({ jornada }) => (
  <li className={CARTAO}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h3 className="text-base font-bold text-slate-900">{jornada.nome}</h3>
      <EtiquetaOrigem origem="hipotese" />
    </div>
    <ul className="mt-2 divide-y divide-slate-100">
      {jornada.servicos.map((id) => (
        <li key={id} className="py-2.5 text-sm">
          <p className="text-slate-900">{etapaDe(id)?.etapa}</p>
          <p className="text-slate-600">
            <LinkDoServico id={id} /> · {NOME_GRUPO[observadoPorId(id)!.grupo]}
          </p>
        </li>
      ))}
    </ul>
    <p className="mt-2 rounded-xl bg-fundo p-4 text-sm text-slate-700">
      <strong className="text-slate-900">Não somar.</strong> {jornada.cuidado}
    </p>
    {PAGINA_DA_JORNADA[jornada.id] && (
      <LinkInterno
        para={{ secao: 'cidadao', aba: 'jornadas', jornada: PAGINA_DA_JORNADA[jornada.id] }}
        className={`${BOTAO} mt-3`}
      >
        Ver etapa por etapa
      </LinkInterno>
    )}
  </li>
);

const Secao: React.FC<{ id: string; titulo: string; texto: string; children: React.ReactNode }> = ({
  id,
  titulo,
  texto,
  children,
}) => (
  <section className="space-y-4" aria-labelledby={id}>
    <div>
      <h2 id={id} className={TITULO}>
        {titulo}
      </h2>
      <p className="mt-0.5 max-w-3xl text-sm text-slate-600">{texto}</p>
    </div>
    {children}
  </section>
);

/** Serviços que são partes do mesmo caminho, e o que não pode ser contado duas vezes. */
export const CidadaoJornadasView: React.FC = () => {
  const [todas, setTodas] = useState(false);
  return (
  <SoJoinville>
    <div className="space-y-8">
      <header>
        <h1 className={TITULO_PAGINA}>Jornadas</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-600">
          Quando a pessoa passa por mais de um serviço para resolver a mesma necessidade.
        </p>
      </header>

      <section className={ABERTURA}>
        <p className="max-w-3xl text-2xl font-extrabold leading-tight sm:text-4xl">
          {nosCaminhos} dos {ETAPAS.length} serviços se juntam em {CAMINHOS.length} caminhos.
          <span className="block text-teal-300">Somar os números deles pode contar a mesma pessoa mais de uma vez.</span>
        </p>
        <p className="mt-3 text-sm text-slate-200">
          Leitura da Carta de Serviços, {formatarDia(JORNADAS_EM)}. É hipótese: falta cada Pasta confirmar.
        </p>
      </section>

      <Secao
        id="caminhos"
        titulo={`Os ${CAMINHOS.length} caminhos`}
        texto="Nem todos passam por todas as partes, e a ordem é só uma leitura nossa."
      >
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {CAMINHOS.map((j) => (
            <Caminho key={j.id} jornada={j} />
          ))}
        </ul>
      </Secao>

      <Secao
        id="um-servico"
        titulo="Um serviço, etapa por etapa"
        texto="Não junta serviços. Mostra o que acontece dentro de um só, do começo ao fim."
      >
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {SERVICOS_ETAPA_POR_ETAPA.map((e) => (
            <li key={e.id} className={CARTAO}>
              <h3 className="text-base font-bold text-slate-900">{nomeDoServico(e.id)}</h3>
              <p className="mt-0.5 text-sm text-slate-700">{e.etapa}</p>
              <LinkInterno
                para={{ secao: 'cidadao', aba: 'jornadas', jornada: PAGINA_DA_JORNADA[e.jornada] }}
                className={`${BOTAO} mt-3`}
              >
                Ver etapa por etapa
              </LinkInterno>
            </li>
          ))}
        </ul>
      </Secao>

      <Secao
        id="canais"
        titulo="Canais: o jeito de chegar"
        texto="O pedido feito pelo canal já conta no serviço. A Carta cita o canal, mas não sabemos quantos pedidos passam por ele."
      >
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {CANAIS.map((canal) => {
            const citam = ETAPAS.filter((e) => e.canais.includes(canal));
            return (
              <li key={canal} className={CARTAO}>
                <h3 className="text-base font-bold text-slate-900">{nomeDoServico(canal)}</h3>
                <p className="mt-0.5 text-sm text-slate-700">
                  Citado em {citam.length} dos {ETAPAS.length} serviços.{' '}
                  <LinkDoServico id={canal} nome="Ver o que se sabe" />
                </p>
                <details className="text-sm">
                  <summary className="min-h-11 cursor-pointer content-center text-teal-800 underline lg:min-h-8">
                    Ver quais<span className="sr-only">: {nomeDoServico(canal)}</span>
                  </summary>
                  <ul className="mt-1 space-y-1.5">
                    {citam.map((e) => (
                      <li key={e.id}>
                        <LinkDoServico id={e.id} />
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      </Secao>

      <Secao
        id="so-informam"
        titulo={`${SO_INFORMAM.length} serviços só informam`}
        texto="São úteis, mas o acesso a eles não prova que o serviço foi feito."
      >
        <ul className={`${CARTAO} grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2`}>
          {SO_INFORMAM.map((e) => (
            <li key={e.id}>
              <LinkDoServico id={e.id} />
            </li>
          ))}
        </ul>
      </Secao>

      <Secao
        id="outras-ligacoes"
        titulo="Outras ligações"
        texto="Serviços de caminhos diferentes, ou fora dos que observamos, que podem falar da mesma pessoa ou do mesmo caso."
      >
        <ul className={`${CARTAO} divide-y divide-slate-200`}>
          {OUTRAS.slice(0, todas ? undefined : PRIMEIRAS).map(({ de, para, texto }) => (
            <li key={`${de.id}-${para.id}`} className="py-3 text-sm text-slate-700 first:pt-0 last:pb-0">
              <p>
                <LinkDoServico id={de.id} nome={de.nome} nos94={!de.nome} />
                <span className="text-slate-600"> e </span>
                <LinkDoServico id={para.id} nome={para.nome} nos94={!para.nome} />
              </p>
              <p>{texto}</p>
            </li>
          ))}
        </ul>
        {!todas && (
          <button type="button" onClick={() => setTodas(true)} className={BOTAO}>
            Mostrar todas as {OUTRAS.length}
          </button>
        )}
      </Secao>

      <p className="max-w-3xl text-sm text-slate-600">
        Nenhuma destas ligações foi confirmada em um sistema da Prefeitura. Só quem atende consegue juntar os casos da
        mesma pessoa. Para cá, viriam apenas os totais, sem dados pessoais. Um serviço em um caminho continua sendo um
        serviço: nada foi juntado nem retirado do catálogo.
      </p>
    </div>
  </SoJoinville>
  );
};
