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
import {
  ABORDAGEM,
  ABORDAGENS_2025,
  ABORDAGENS_POR_MES,
  CONDICOES,
  EM_2024,
  ETAPAS_DA_ABORDAGEM,
  FONTE_2025,
  PERGUNTAS,
  PESQUISA_EM,
  PESSOAS_2025,
  REGRAS,
} from '../data/jornadaSeas';

const inteiro = (n: number) => n.toLocaleString('pt-BR');
const COM_NUMERO = ETAPAS_DA_ABORDAGEM.filter((e) => e.situacao === 'numero').length;
const { ano, origens, destinos, fontes } = EM_2024;
const [chamados, ...outrasOrigens] = origens;
const SEMESTRE = 'jan. a jun. de 2025';

const Fonte: React.FC<{ nome: string; url: string | null; pagina: string | null }> = ({ nome, url, pagina }) => (
  <>
    <a href={url ?? undefined} target="_blank" rel="noreferrer" className="text-teal-800 underline">
      {nome}
    </a>
    {pagina && `, ${pagina}`}
  </>
);

const Cartao: React.FC<{ titulo: string; fontes: React.ReactNode; children: React.ReactNode }> = ({
  titulo,
  fontes: origem,
  children,
}) => (
  <li className={`${CARTAO} space-y-1 text-sm text-slate-700`}>
    <h3 className="text-base font-bold text-slate-900">{titulo}</h3>
    {children}
    <p className="text-xs text-slate-600">{origem}.</p>
  </li>
);

const Numeros: React.FC = () => (
  <ul className="grid items-stretch gap-3 lg:grid-cols-2">
    <Cartao
      titulo="Abordagens"
      fontes={
        <>
          2025: <Fonte {...FONTE_2025} />. {ano}: <Fonte {...fontes.CIDADE} />
        </>
      }
    >
      <NumeroComAno valor={ABORDAGENS_2025.valor} ano={SEMESTRE} tamanho="destaque" />
      <p>
        Em {ano}, no ano inteiro, foram {inteiro(EM_2024.abordagens)}.
      </p>
      <p>
        Por mês, a média foi de {inteiro(ABORDAGENS_POR_MES.em2024)} em {ano} e de{' '}
        {inteiro(ABORDAGENS_POR_MES.em2025)} no primeiro semestre de 2025. Menos abordagens não quer dizer serviço
        pior.
      </p>
    </Cartao>
    <Cartao
      titulo="Pessoas abordadas"
      fontes={
        <>
          2025: <Fonte {...FONTE_2025} />. {ano}: <Fonte {...fontes.CAMARA} />
        </>
      }
    >
      <NumeroComAno valor={PESSOAS_2025.valor} ano={SEMESTRE} tamanho="destaque" />
      <p>
        Em {ano}, no ano inteiro, foram {inteiro(EM_2024.pessoas)}.
      </p>
      <p>As fontes não explicam como evitam contar a mesma pessoa em dois meses.</p>
    </Cartao>
    <Cartao titulo="Respostas a chamados" fontes={<Fonte {...fontes.CAMARA} />}>
      <NumeroComAno valor={chamados.valor} ano={ano} tamanho="destaque" />
      <p>
        No mesmo ano houve {outrasOrigens.map((o) => `${inteiro(o.valor)} ${o.nome}`).join(' e ')}.
      </p>
      <p>Não sabemos quantos chamados chegaram, nem quanto tempo levou a resposta.</p>
    </Cartao>
    <Cartao titulo="Encaminhamentos" fontes={<Fonte {...fontes.CAMARA} />}>
      <ul>
        {destinos.map((d) => (
          <li key={d.nome}>
            <NumeroComAno valor={d.valor} ano={ano} tamanho="destaque" /> para o {d.nome}
          </li>
        ))}
      </ul>
      <p>Encaminhar não é atender. Não sabemos quantos chegaram ao destino.</p>
    </Cartao>
  </ul>
);

/** A abordagem social etapa por etapa: o que tem número, o que só está escrito e o que falta saber. */
export const JornadaSeasView: React.FC = () => (
  <SoJoinville>
    <div className="space-y-8">
      <header>
        <VoltarAsJornadas />
        <h1 className={TITULO_PAGINA}>Abordagem de pessoas em situação de rua, do chamado ao atendimento</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-600">
          Detalha um serviço da Carta: <LinkDoServico id={ABORDAGEM} nome="a abordagem social (SEAS)" />. Uma entidade
          contratada faz a abordagem, e a Pasta SAS coordena.
        </p>
      </header>

      <section className={ABERTURA}>
        <p className="max-w-3xl text-2xl font-extrabold leading-tight sm:text-4xl">
          Só {COM_NUMERO} das {ETAPAS_DA_ABORDAGEM.length} etapas têm algum número.
          <span className="block text-teal-300">
            Sabemos quantos encaminhamentos foram feitos a dois lugares, mas não quantos viraram atendimento.
          </span>
        </p>
        <p className="mt-3 text-sm text-slate-200">
          Leitura da Carta de Serviços, de documentos públicos e da pesquisa de {formatarDia(PESQUISA_EM)}. A Pasta SAS
          ainda não confirmou.
        </p>
      </section>

      <Secao
        id="numeros"
        titulo="O que já tem número"
        texto="Abordagem, pessoa, chamado e encaminhamento são contas diferentes: não se somam nem se dividem uma pela outra."
      >
        <Numeros />
      </Secao>

      <section className={CARTAO} aria-labelledby="pista">
        <h2 id="pista" className="text-base font-bold text-slate-900">
          Onde a resposta pode já existir
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">
          Uma regra de {ano} manda o alojamento de pernoite marcar, para cada pessoa encaminhada, se ela dormiu lá. Se
          isso continua sendo feito, dá para saber quantos encaminhamentos viraram atendimento sem criar registro novo.
          Basta o total por mês, sem nomes.
        </p>
        <p className="mt-1 text-xs text-slate-600">
          <Fonte {...fontes.PROTOCOLO} />.
        </p>
      </section>

      <EtapasDaJornada
        etapas={ETAPAS_DA_ABORDAGEM}
        texto="A divisão e a ordem são da pesquisa. Nem toda abordagem passa por todas."
      />
      <CuidadosDaConta regras={REGRAS} />
      <PerguntasDaJornada perguntas={PERGUNTAS} condicoes={CONDICOES} />
    </div>
  </SoJoinville>
);
