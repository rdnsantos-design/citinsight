import React from 'react';
import { LinkDoServico } from '../components/cidadao/EtapaNaJornada';
import {
  CuidadosDaConta,
  EtapasDaJornada,
  PerguntasDaJornada,
  Secao,
  VoltarAsJornadas,
} from '../components/cidadao/JornadaPorEtapas';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { NumeroComAno } from '../components/dados/NumeroComAno';
import { ABERTURA, CARTAO, TITULO_PAGINA } from '../components/prefeita/estilos';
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
} from '../data/jornadaLaboratorio';
import { FONTES } from '../data/servicosObservadosDetalhe';

const LINK = 'text-teal-800 underline';
const inteiro = (n: number) => n.toLocaleString('pt-BR');
const COM_NUMERO = ETAPAS_DO_EXAME.filter((e) => e.situacao === 'numero').length;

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

/** O exame de laboratório etapa por etapa: o que tem número, o que só está escrito e o que falta saber. */
export const JornadaLaboratorioView: React.FC = () => (
  <SoJoinville>
    <div className="space-y-8">
      <header>
        <VoltarAsJornadas />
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

      <EtapasDaJornada
        etapas={ETAPAS_DO_EXAME}
        texto="A divisão e a ordem são da pesquisa. Nem todo exame passa por todas."
      />

      <CuidadosDaConta regras={REGRAS} />

      <PerguntasDaJornada perguntas={PERGUNTAS} condicoes={CONDICOES} />
    </div>
  </SoJoinville>
);
