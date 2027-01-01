import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { LinkDoServico } from '../components/cidadao/EtapaNaJornada';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { EtiquetaOrigem } from '../components/dados/EtiquetaOrigem';
import { NumeroComAno } from '../components/dados/NumeroComAno';
import { SemDado } from '../components/dados/SemDado';
import { ABERTURA, CARTAO, TITULO, TITULO_PAGINA } from '../components/prefeita/estilos';
import { formatarDia } from '../data/cobrancasStore';
import { formatarValorComparativo } from '../data/comparativoIndicadores';
import {
  COLETA,
  CONDICOES,
  ETAPAS_DO_EXAME,
  EXAMES_FEITOS,
  FALTAS,
  FONTE_DAS_FALTAS,
  PERGUNTAS,
  PESQUISA_EM,
  REGRAS,
  RESULTADO,
  type EtapaDoExame,
  type Pergunta,
  type SituacaoDaEtapa,
} from '../data/jornadaLaboratorio';
import { FONTES } from '../data/servicosObservadosDetalhe';
import { LinkInterno } from '../navegacao/LinkInterno';

const LINK = 'text-teal-800 underline';
const RESUMO = `min-h-11 cursor-pointer content-center text-sm lg:min-h-8 ${LINK}`;

const SITUACAO: Record<SituacaoDaEtapa, string> = {
  numero: 'Tem número',
  carta: 'Está na Carta, sem número',
  fora_da_carta: 'Não está na Carta',
  fora: 'Fora deste serviço',
};

const inteiro = (n: number) => n.toLocaleString('pt-BR');
const COM_NUMERO = ETAPAS_DO_EXAME.filter((e) => e.situacao === 'numero').length;
const PRIMEIRAS = PERGUNTAS.filter((p) => p.primeira);
const OUTRAS = PERGUNTAS.filter((p) => !p.primeira);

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

const Numeros: React.FC = () => {
  const { indicador, valorFoco, mediana } = EXAMES_FEITOS;
  const fonte = FONTES[FONTE_DAS_FALTAS.fonte];
  return (
    <ul className="grid items-stretch gap-3 lg:grid-cols-3">
      {FALTAS.map(({ nome, antes, agora }) => (
        <li key={nome} className={`${CARTAO} space-y-1 text-sm text-slate-700`}>
          <h3 className="text-base font-bold text-slate-900">Faltas: {nome}</h3>
          <NumeroComAno valor={agora.taxa} ano={agora.ano} unidade="%" tamanho="destaque" />
          <p>
            {inteiro(agora.faltas)} faltas em {inteiro(agora.agendamentos)} agendamentos.
          </p>
          <p>
            Em {antes.ano}, foram {antes.taxa.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}%:{' '}
            {inteiro(antes.faltas)} em {inteiro(antes.agendamentos)}.
          </p>
          <p className="text-xs text-slate-600">
            <a href={fonte.url ?? undefined} target="_blank" rel="noreferrer" className={LINK}>
              {fonte.nome}
            </a>
            , {FONTE_DAS_FALTAS.pagina}.
          </p>
        </li>
      ))}
      <li className={`${CARTAO} space-y-1 text-sm text-slate-700`}>
        <h3 className="text-base font-bold text-slate-900">Exames feitos pelo SUS na cidade</h3>
        <NumeroComAno
          valor={valorFoco === null ? null : formatarValorComparativo(valorFoco, indicador.unidade)}
          ano={indicador.ano}
          tamanho="destaque"
        />
        <p>
          {indicador.unidade}.
          {mediana !== null &&
            ` A cidade do meio, entre as do nosso tamanho, fez ${formatarValorComparativo(mediana, indicador.unidade)}.`}
        </p>
        <p>Inclui as unidades do estado e pessoas de fora. Fazer menos não quer dizer atender pior.</p>
        <p className="text-xs text-slate-600">
          {indicador.fonte}.{' '}
          <LinkDoServico id={COLETA} nome="Ver cada cidade" />
        </p>
      </li>
    </ul>
  );
};

const Etapa: React.FC<{ etapa: EtapaDoExame; ordem: number }> = ({ etapa: e, ordem }) => (
  <li className="py-5 first:pt-0 last:pb-0 lg:grid lg:grid-cols-[18rem_1fr] lg:gap-6">
    <div className="flex gap-3">
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          e.situacao === 'numero' ? 'bg-marinho text-white' : 'border border-slate-300 text-slate-700'
        }`}
      >
        {ordem}
      </span>
      <div>
        <h3 className="text-base font-bold text-slate-900">{e.nome}</h3>
        <p className="text-sm text-slate-600">{SITUACAO[e.situacao]}</p>
      </div>
    </div>
    <div className="mt-2 space-y-3 pl-11 text-sm text-slate-700 lg:mt-0 lg:pl-0">
      <p className="max-w-3xl text-base text-slate-900">{e.sabemos}</p>
      {e.medidas.length > 0 && (
        <ul className="space-y-1.5">
          {e.medidas.map((medida) => (
            <li key={medida} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Falta medir: {medida}</span>
              <SemDado />
            </li>
          ))}
        </ul>
      )}
    </div>
  </li>
);

const ListaDePerguntas: React.FC<{ perguntas: Pergunta[] }> = ({ perguntas }) => (
  <ul className="divide-y divide-slate-100">
    {perguntas.map((p) => (
      <li key={p.id} className="py-2.5 text-sm">
        <p className="text-slate-900">{p.texto}</p>
        <p className="text-slate-600">Quem pode responder: {p.quem.join(' e ')}</p>
      </li>
    ))}
  </ul>
);

/** O exame de laboratório etapa por etapa: o que tem número, o que só está escrito e o que falta saber. */
export const JornadaLaboratorioView: React.FC = () => (
  <SoJoinville>
    <div className="space-y-8">
      <header>
        <LinkInterno
          para={{ secao: 'cidadao', aba: 'jornadas' }}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Jornadas
        </LinkInterno>
        <h1 className={TITULO_PAGINA}>Exame de laboratório, do pedido ao resultado</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-600">
          Junta dois serviços da Carta: <LinkDoServico id={COLETA} nome="a coleta" /> e{' '}
          <LinkDoServico id={RESULTADO} nome="o resultado" />. Cada um continua com a sua página e a sua conta.
        </p>
      </header>

      <section className={ABERTURA}>
        <p className="max-w-3xl text-2xl font-extrabold leading-tight sm:text-4xl">
          Só {COM_NUMERO} das {ETAPAS_DO_EXAME.length} etapas têm algum número.
          <span className="block text-teal-300">
            Não sabemos quanto a pessoa espera nem se o resultado sai no dia.
          </span>
        </p>
        <p className="mt-3 text-sm text-slate-200">
          Leitura da Carta de Serviços e da pesquisa de {formatarDia(PESQUISA_EM)}. A Pasta SES ainda não confirmou.
        </p>
      </section>

      <Secao
        id="numeros"
        titulo="O que já tem número"
        texto="As faltas caíram nos dois lugares. São números de momentos diferentes do caminho: não se somam nem mostram quantos chegaram ao fim."
      >
        <Numeros />
      </Secao>

      <section className="space-y-4" aria-labelledby="etapas">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 id="etapas" className={TITULO}>
              As {ETAPAS_DO_EXAME.length} etapas
            </h2>
            <EtiquetaOrigem origem="hipotese" />
          </div>
          <p className="mt-0.5 max-w-3xl text-sm text-slate-600">
            A divisão e a ordem são da pesquisa. Nem todo exame passa por todas.
          </p>
        </div>
        <ol className={`${CARTAO} divide-y divide-slate-200`}>
          {ETAPAS_DO_EXAME.map((e, i) => (
            <Etapa key={e.id} etapa={e} ordem={i + 1} />
          ))}
        </ol>
      </section>

      <Secao
        id="cuidados"
        titulo="Para não errar a conta"
        texto="Vale para quando os números chegarem."
      >
        <ul className={`${CARTAO} list-disc space-y-2 pl-10 text-sm text-slate-700 sm:pl-11`}>
          {REGRAS.map((regra) => (
            <li key={regra}>{regra}</li>
          ))}
        </ul>
      </Secao>

      <Secao
        id="perguntas"
        titulo="O que falta perguntar"
        texto={`São ${PERGUNTAS.length} perguntas preparadas, e nenhuma foi enviada. Estas ${PRIMEIRAS.length} vêm primeiro, porque abrem caminho para as outras.`}
      >
        <div className={CARTAO}>
          <ListaDePerguntas perguntas={PRIMEIRAS} />
          <details className="mt-2">
            <summary className={RESUMO}>Ver as outras {OUTRAS.length}</summary>
            <ListaDePerguntas perguntas={OUTRAS} />
          </details>
          <details>
            <summary className={RESUMO}>Ver o que precisa estar certo antes de um número entrar</summary>
            <ol className="mt-1 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              {CONDICOES.map((condicao) => (
                <li key={condicao}>{condicao}</li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-slate-600">Nenhuma foi cumprida ainda.</p>
          </details>
        </div>
      </Secao>
    </div>
  </SoJoinville>
);
