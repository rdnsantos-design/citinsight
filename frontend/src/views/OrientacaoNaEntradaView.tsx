import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { LinkDoServico } from '../components/cidadao/EtapaNaJornada';
import { ListaDePerguntas, Secao } from '../components/cidadao/JornadaPorEtapas';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { EtiquetaOrigem } from '../components/dados/EtiquetaOrigem';
import { ABERTURA, CARTAO, SIGLA, TITULO_PAGINA } from '../components/prefeita/estilos';
import { formatarDia } from '../data/cobrancasStore';
import {
  ACERTOS,
  CONFIRMACOES,
  EXEMPLOS,
  LEITURA_EM,
  PORTAS,
  RELATORIOS,
  ROTEIRO,
  TEXTOS,
  cartaDo,
  confirmacao,
  textoProposto,
  type Porta,
  type Situacao,
} from '../data/orientacaoNaEntrada';
import { FICHAS } from '../data/cartaServicos';
import { LinkInterno } from '../navegacao/LinkInterno';

const LINK = 'text-teal-800 underline';
const RESUMO = `min-h-11 cursor-pointer content-center text-sm lg:min-h-8 ${LINK}`;
const nomeNaCarta = (id: string) => FICHAS.find((f) => f.id === id)!.nome;
const nomesDosTextos = (ids: string[]) => ids.map((id) => `"${textoProposto(id).nome}"`).join(' e ');

const Externo: React.FC<{ url: string; children: React.ReactNode }> = ({ url, children }) => (
  <a href={url} target="_blank" rel="noreferrer" className={LINK}>
    {children}
  </a>
);

const CartaoDaSituacao: React.FC<{ s: Situacao }> = ({ s }) => (
  <li className="py-3 text-sm text-slate-700">
    <h4 className="text-base font-bold text-slate-900">{s.quer}</h4>
    <p className="text-slate-600">Exemplo inventado: "{s.exemplo}"</p>
    <p className="mt-1">{s.cuidado}</p>
    <details>
      <summary className={RESUMO}>
        Ver o texto e o que falta confirmar<span className="sr-only">: {s.quer}</span>
      </summary>
      <p>Texto proposto: {nomesDosTextos(s.textos)}.</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {s.confirmar.map((id) => (
          <li key={id}>{confirmacao(id).texto}</li>
        ))}
      </ul>
    </details>
  </li>
);

const CartaoDaPorta: React.FC<{ p: Porta }> = ({ p }) => (
  <li className={`${CARTAO} mb-3 break-inside-avoid`}>
    <h3 className="text-lg font-bold text-slate-900">{p.nome}</h3>
    <p className="mt-1 text-sm text-slate-700">{p.como}</p>
    {p.prazo !== undefined && <p className="mt-1 text-sm text-slate-700">{p.prazo ?? 'A Carta não diz o prazo.'}</p>}
    <p className="mt-1 text-xs text-slate-600">
      <Externo url={cartaDo(p.carta)}>{nomeNaCarta(p.carta)}</Externo>, na Carta de Serviços
      {p.canal && (
        <>
          {'. '}
          <Externo url={p.canal.url}>{p.canal.nome}</Externo>
        </>
      )}
      .
    </p>
    <ul className="mt-3 divide-y divide-slate-200 border-t border-slate-200">
      {p.situacoes.map((s) => (
        <CartaoDaSituacao key={s.id} s={s} />
      ))}
    </ul>
  </li>
);

/** Material da primeira entrega, para revisar. Não encaminha, não registra e não escolhe o caminho de ninguém. */
export const OrientacaoNaEntradaView: React.FC = () => {
  const primeiras = CONFIRMACOES.filter((c) => c.primeira);
  const outras = CONFIRMACOES.filter((c) => !c.primeira);
  return (
    <SoJoinville>
      <div className="space-y-8">
        <header>
          <LinkInterno
            para={{ secao: 'cidadao', aba: 'oportunidades' }}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Oportunidades
          </LinkInterno>
          <h1 className={TITULO_PAGINA}>Orientar na entrada</h1>
          <p className="mt-1 max-w-3xl text-base text-slate-600">
            Material da primeira entrega, para revisar. É uma minuta: a Ouvidoria não conferiu, e nada daqui está em uso.
          </p>
        </header>

        <section className={ABERTURA}>
          <p className="max-w-3xl text-2xl font-extrabold leading-tight sm:text-4xl">
            Quem usa o formulário e tem dúvida é orientado a registrar de novo.
            <span className="block text-teal-300">Mudar esse texto pode ser o primeiro passo.</span>
          </p>
          <p className="mt-3 max-w-3xl text-sm text-slate-200">
            Em 2025, a Ouvidoria classificou 2.242 manifestações como repetidas. Não sabemos quantas vieram dessa
            orientação.{' '}
            <a href={RELATORIOS.ouvidoria2025.url} target="_blank" rel="noreferrer" className="underline">
              {RELATORIOS.ouvidoria2025.nome}
            </a>
            .
          </p>
        </section>

        <Secao
          id="acertos"
          titulo="O que dá para acertar nas páginas da Prefeitura"
          texto={`São ${ACERTOS.length} pontos que achamos nas páginas oficiais, lidas em ${formatarDia(LEITURA_EM)}. Cabe à Prefeitura dizer o que vale.`}
        >
          <ul className="grid gap-3 lg:grid-cols-2">
            {ACERTOS.map((a) => (
              <li key={a.id} className={`${CARTAO} text-sm text-slate-700`}>
                <h3 className="text-base font-bold text-slate-900">{a.titulo}</h3>
                <p className="mt-1">{a.texto}</p>
                <p className="mt-2 text-xs text-slate-600">
                  {a.paginas.map((pagina, i) => (
                    <React.Fragment key={pagina}>
                      {i > 0 && ' e '}
                      <Externo url={cartaDo(pagina)}>{nomeNaCarta(pagina)}</Externo>
                    </React.Fragment>
                  ))}
                  .{a.pesquisa && ' O formulário e a lei foram lidos pela pesquisa, e não por nós.'}
                </p>
              </li>
            ))}
          </ul>
        </Secao>

        <Secao
          id="portas"
          titulo="Qual porta serve para cada pedido"
          texto="O canal público de cada porta está identificado. O caminho dentro da Prefeitura, depois dele, ninguém confirmou."
        >
          <EtiquetaOrigem origem="confirmar" borda />
          <ul className="gap-3 lg:columns-2">
            {PORTAS.map((p) => (
              <CartaoDaPorta key={p.id} p={p} />
            ))}
          </ul>
        </Secao>

        <Secao
          id="exemplos"
          titulo="Exemplos por serviço"
          texto="Alguns assuntos têm canal próprio. Mostrar esse canal não impede a pessoa de reclamar na Ouvidoria."
        >
          <ul className={`${CARTAO} divide-y divide-slate-200`}>
            {EXEMPLOS.map((e) => (
              <li key={e.id} className="py-4 text-sm text-slate-700 first:pt-0 last:pb-0 lg:grid lg:grid-cols-[16rem_1fr] lg:gap-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{e.nome}</h3>
                  <p className={SIGLA}>{e.pasta}</p>
                </div>
                <div className="mt-1 max-w-3xl space-y-1 lg:mt-0">
                  <p className="text-slate-900">{e.canal}</p>
                  <p>{e.atencao}</p>
                  <p className="text-xs text-slate-600">
                    <LinkDoServico id={e.servico} nome={nomeNaCarta(e.servico)} nos94={e.nos94} />
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="max-w-3xl text-sm text-slate-600">
            Os quatro últimos foram incluídos por nós. As contagens de 2025 são do{' '}
            <Externo url={RELATORIOS.ouvidoria2025.url}>relatório da Ouvidoria 2025, páginas 6 e 7</Externo>, e não
            provam que o registro foi feito no lugar errado.
          </p>
        </Secao>

        <Secao id="roteiro" titulo="Roteiro para quem atende" texto="Oito passos. A ordem é uma proposta.">
          <ol className={`${CARTAO} divide-y divide-slate-200`}>
            {ROTEIRO.map((r, i) => (
              <li key={r.titulo} className="flex gap-3 py-3 text-sm text-slate-700 first:pt-0 last:pb-0">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 font-bold"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{r.titulo}</h3>
                  <p className="max-w-3xl">
                    {r.texto}
                    {r.textos && ` Texto proposto: ${nomesDosTextos(r.textos)}.`}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Secao>

        <Secao
          id="textos"
          titulo={`Os ${TEXTOS.length} textos para revisar`}
          texto="Partem da pesquisa, com ajustes nossos. Nenhum está aprovado nem publicado para a população."
        >
          <ul className="grid items-start gap-3 lg:grid-cols-2">
            {TEXTOS.map((t) => (
              <li key={t.id} className={`${CARTAO} text-sm text-slate-700`}>
                <h3 className="text-base font-bold text-slate-900">{t.nome}</h3>
                <p className="mt-2 rounded-xl bg-fundo p-4 text-base text-slate-900">{t.texto}</p>
                <details>
                  <summary className={RESUMO}>
                    Ver a nota interna e o que mudamos<span className="sr-only">: {t.nome}</span>
                  </summary>
                  <p>
                    <strong>Só para quem atende:</strong> {t.nota}
                  </p>
                  <p className="mt-1">
                    <strong>O que mudamos:</strong> {t.mudou}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        </Secao>

        <Secao
          id="confirmar"
          titulo="O que falta confirmar"
          texto={`São ${CONFIRMACOES.length} pontos, e nenhum foi enviado. Sem os ${primeiras.length} primeiros, o material não pode ser usado.`}
        >
          <div className={CARTAO}>
            <ListaDePerguntas perguntas={primeiras} />
            <details className="mt-2">
              <summary className={RESUMO}>Ver os outros {outras.length}</summary>
              <ListaDePerguntas perguntas={outras} />
            </details>
          </div>
        </Secao>
      </div>
    </SoJoinville>
  );
};
