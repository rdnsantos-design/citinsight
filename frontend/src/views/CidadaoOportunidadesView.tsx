import React from 'react';
import { LinkDoServico } from '../components/cidadao/EtapaNaJornada';
import { CuidadosDaConta, Secao } from '../components/cidadao/JornadaPorEtapas';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { EtiquetaOrigem } from '../components/dados/EtiquetaOrigem';
import { NumeroComAno } from '../components/dados/NumeroComAno';
import { SemDado } from '../components/dados/SemDado';
import { ABERTURA, BOTAO, CARTAO, TITULO_PAGINA } from '../components/prefeita/estilos';
import { formatarDia } from '../data/cobrancasStore';
import {
  ENTREGAS,
  FIM_DO_PRAZO,
  OPORTUNIDADES,
  PESQUISA_EM,
  PRAZO_DA_CRECHE,
  REGRAS,
  entregaDe,
  type Entrega,
  type NumeroDaOportunidade,
  type OportunidadeComNumeros,
} from '../data/oportunidadesCidadao';
import { LinkInterno } from '../navegacao/LinkInterno';

const LINK = 'text-teal-800 underline';
const RESUMO = `min-h-11 cursor-pointer content-center text-sm lg:min-h-8 ${LINK}`;
/** As outras unidades já estão no título do número. */
const COM_UNIDADE = ['%', 'dias'];
const nomeDa = (id: string) => OPORTUNIDADES.find((o) => o.id === id)!.nome;
const SEM_ENTREGA = OPORTUNIDADES.filter((o) => !entregaDe(o.id));

const Ordem: React.FC<{ titulo: string; texto: string; children: React.ReactNode }> = ({ titulo, texto, children }) => (
  <div className={CARTAO}>
    <h3 className="text-base font-bold text-slate-900">{titulo}</h3>
    <p className="mt-0.5 text-sm text-slate-600">{texto}</p>
    <ol className="mt-3 space-y-2.5">{children}</ol>
  </div>
);

const Lugar: React.FC<{ numero?: number; children: React.ReactNode }> = ({ numero, children }) => (
  <li className="flex items-start gap-3 text-sm text-slate-900">
    <span
      aria-hidden="true"
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
        numero ? 'bg-marinho text-white' : 'border border-slate-300 text-slate-600'
      }`}
    >
      {numero ?? '–'}
    </span>
    <span className="min-w-0 pt-1.5">{children}</span>
  </li>
);

const Numero: React.FC<{ n: NumeroDaOportunidade }> = ({ n }) => (
  <li className="rounded-xl bg-fundo p-4 text-sm text-slate-700">
    <p className="text-slate-900">{n.titulo}</p>
    <NumeroComAno valor={n.valor} ano={n.quando} unidade={COM_UNIDADE.includes(n.unidade) ? n.unidade : undefined} tamanho="destaque" />
    <p>{n.cuidado}</p>
    <p className="mt-1 text-xs text-slate-600">
      <a href={n.fonte.url ?? undefined} target="_blank" rel="noreferrer" className={LINK}>
        {n.fonte.nome}
      </a>
      {n.pagina && `, ${n.pagina}`}.
    </p>
  </li>
);

const Linha: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <div className="py-3 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-6">
    <dt className="text-sm font-bold text-slate-900">{titulo}</dt>
    <dd className="max-w-3xl text-sm text-slate-700">{children}</dd>
  </div>
);

const Oportunidade: React.FC<{ o: OportunidadeComNumeros; ordem: number }> = ({ o, ordem }) => (
  <li className={CARTAO}>
    <h3 className="text-lg font-bold text-slate-900">
      {ordem}. {o.nome}
    </h3>
    <p className="mt-1 max-w-3xl text-base text-slate-700">{o.problema}</p>
    {o.numeros.length > 0 ? (
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {o.numeros.map((n) => (
          <Numero key={n.id} n={n} />
        ))}
      </ul>
    ) : (
      <div className="mt-4">
        <SemDado />
      </div>
    )}
    <dl className="mt-3 divide-y divide-slate-200">
      <Linha titulo="O que pode ajudar">{o.ideia}</Linha>
      <Linha titulo="O que falta saber">{o.falta}</Linha>
      <Linha titulo="Cuidado">{o.cuidado}</Linha>
      <Linha titulo="Quando fazer">{o.execucao}</Linha>
    </dl>
    <details>
      <summary className={RESUMO}>
        Ver quem cuida e os serviços<span className="sr-only">: {o.nome}</span>
      </summary>
      <dl className="divide-y divide-slate-200">
        <Linha titulo="Quem cuida">Pasta {o.quem.join(' e ')}, a confirmar.</Linha>
        <Linha titulo="Serviços">
          <ul className="space-y-1">
            {[...o.servicos, ...o.ligados].map((id) => (
              <li key={id}>
                <LinkDoServico id={id} />
                {o.ligados.includes(id) && ' (etapa seguinte do mesmo caminho)'}
              </li>
            ))}
            {o.estudo && (
              <li>
                <LinkInterno para={{ secao: 'cidadao', servico: o.estudo }} className={LINK}>
                  Ver o estudo deste serviço
                </LinkInterno>
              </li>
            )}
          </ul>
        </Linha>
      </dl>
    </details>
  </li>
);

const Lista: React.FC<{ itens: string[] }> = ({ itens }) => (
  <ul className="list-disc space-y-1 pl-5">
    {itens.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);

const Parte: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <div className="py-3 text-sm text-slate-700">
    <dt className="font-bold text-slate-900">{titulo}</dt>
    <dd className="mt-0.5">{children}</dd>
  </div>
);

const CartaoDaEntrega: React.FC<{ e: Entrega; ordem: number }> = ({ e, ordem }) => (
  <li className={CARTAO}>
    <h3 className="text-lg font-bold text-slate-900">
      {ordem}. {e.nome}
    </h3>
    <p className="mt-1 text-base text-slate-700">{e.porque}</p>
    <p className="mt-1 text-sm text-slate-600">Serve à oportunidade: {nomeDa(e.oportunidade)}.</p>
    <dl className="mt-3 divide-y divide-slate-200">
      <Parte titulo="O que dá para preparar já">
        <Lista itens={e.agora} />
      </Parte>
      <Parte titulo="O que precisa antes de usar">
        <Lista itens={e.antes} />
      </Parte>
      <Parte titulo="De onde se parte">{e.ponto}</Parte>
    </dl>
    <details>
      <summary className={RESUMO}>
        Ver o tempo, quando parar e o que medir<span className="sr-only">: {e.nome}</span>
      </summary>
      <dl className="divide-y divide-slate-200">
        <Parte titulo="Tempo estimado pela pesquisa">{e.tempo}</Parte>
        <Parte titulo="Quando parar">{e.parar}</Parte>
        <Parte titulo="O que medir antes e depois">
          <ul className="space-y-1.5">
            {e.medidas.map((m) => (
              <li key={m} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>{m}</span>
                <SemDado />
              </li>
            ))}
          </ul>
        </Parte>
      </dl>
    </details>
    {e.jornada && (
      <LinkInterno para={{ secao: 'cidadao', aba: 'jornadas', jornada: e.jornada }} className={`${BOTAO} mt-2`}>
        Ver etapa por etapa
      </LinkInterno>
    )}
    {e.material && (
      <LinkInterno para={{ secao: 'cidadao', aba: 'oportunidades', entrega: e.material }} className={`${BOTAO} mt-2`}>
        Ver o material em revisão
      </LinkInterno>
    )}
  </li>
);

/** O que pesa mais para as pessoas e o que dá para fazer primeiro, em duas ordens separadas. */
export const CidadaoOportunidadesView: React.FC = () => (
  <SoJoinville>
    <div className="space-y-8">
      <header>
        <h1 className={TITULO_PAGINA}>Oportunidades</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-600">
          Cinco pontos em que os serviços da Prefeitura podem melhorar, e por onde dá para começar.
        </p>
      </header>

      <section className={ABERTURA}>
        <p className="max-w-3xl text-2xl font-extrabold leading-tight sm:text-4xl">
          De cada 7 manifestações, 1 ficou sem órgão de destino em 2025.
          <span className="block text-teal-300">
            Não é o ponto que mais pesa, mas é o que dá para começar a preparar já.
          </span>
        </p>
        <p className="mt-3 text-sm text-slate-200">
          Leitura de documentos públicos e da pesquisa de {formatarDia(PESQUISA_EM)}. Nenhuma Pasta confirmou e nada
          foi começado.
        </p>
      </section>

      <Secao
        id="ordens"
        titulo="Duas ordens diferentes"
        texto="O que mais importa para as pessoas nem sempre é o que está pronto para começar."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <Ordem titulo="O que pesa mais para as pessoas" texto="Opinião da pesquisa, sem nota nem conta por trás.">
            {OPORTUNIDADES.map((o, i) => (
              <Lugar key={o.id} numero={i + 1}>
                {o.nome}
              </Lugar>
            ))}
          </Ordem>
          <Ordem titulo="O que dá para fazer primeiro" texto="Depende do que já se sabe e de quem precisa autorizar.">
            {ENTREGAS.map((e, i) => (
              <Lugar key={e.id} numero={i + 1}>
                {nomeDa(e.oportunidade)}
                <span className="block text-slate-600">{e.nome}</span>
              </Lugar>
            ))}
            {SEM_ENTREGA.map((o) => (
              <Lugar key={o.id}>
                {o.nome}
                <span className="block text-slate-600">{o.espera}</span>
              </Lugar>
            ))}
          </Ordem>
        </div>
        <EtiquetaOrigem origem="hipotese" borda />
      </Secao>

      <section className={CARTAO} aria-labelledby="prazo">
        <h2 id="prazo" className="text-base font-bold text-slate-900">
          A creche tem um prazo da Justiça
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">{PRAZO_DA_CRECHE.texto}</p>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">
          Se contasse daquele dia, terminaria em {formatarDia(FIM_DO_PRAZO)}. Por isso, conferir a fila é urgente, mesmo
          sem uma entrega pronta. {PRAZO_DA_CRECHE.limite}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          <a href={PRAZO_DA_CRECHE.fonte.url} target="_blank" rel="noreferrer" className={LINK}>
            {PRAZO_DA_CRECHE.fonte.nome}
          </a>
          .
        </p>
      </section>

      <Secao
        id="entregas"
        titulo="As duas primeiras entregas"
        texto="São propostas. A segunda só começa se a Pasta SES confirmar."
      >
        <ul className="grid items-start gap-3 lg:grid-cols-2">
          {ENTREGAS.map((e, i) => (
            <CartaoDaEntrega key={e.id} e={e} ordem={i + 1} />
          ))}
        </ul>
      </Secao>

      <Secao id="oportunidades" titulo="As cinco oportunidades" texto="Na ordem do que pesa mais para as pessoas.">
        <ol className="space-y-3">
          {OPORTUNIDADES.map((o, i) => (
            <Oportunidade key={o.id} o={o} ordem={i + 1} />
          ))}
        </ol>
      </Secao>

      <CuidadosDaConta regras={REGRAS} />
    </div>
  </SoJoinville>
);
