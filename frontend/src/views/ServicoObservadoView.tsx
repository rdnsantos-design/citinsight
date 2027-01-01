import React from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { EtapaNaJornada } from '../components/cidadao/EtapaNaJornada';
import { Comparacoes, ListaDePerguntas, OutrasCidades, Prazo } from '../components/cidadao/ligacoes';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { NumeroComAno } from '../components/dados/NumeroComAno';
import { SemDado } from '../components/dados/SemDado';
import { BOTAO, CARTAO, TITULO, TITULO_PAGINA } from '../components/prefeita/estilos';
import { FICHAS, PERGUNTAS_LIGADAS, ligacaoDe, temComparacao } from '../data/cartaServicos';
import { POR_QUE_NAO_COMPARA } from '../data/comparacaoServicos';
import { DESCRICOES } from '../data/jornadasServicos';
import { oportunidadeDoServico } from '../data/oportunidadesCidadao';
import { NOME_GRUPO, NOME_LEITURA, QUESTOES, type Questao } from '../data/servicosObservados';
import {
  FONTES,
  NOME_TIPO,
  TEXTO_FEPESE,
  servicoObservado,
  type NumeroObservado,
  type Serie,
  type ServicoObservado,
} from '../data/servicosObservadosDetalhe';
import { LinkInterno } from '../navegacao/LinkInterno';

const LINK = 'text-teal-800 underline';
const CARTA = 'https://www.joinville.sc.gov.br/servicos/';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const Voltar: React.FC = () => (
  <LinkInterno
    para={{ secao: 'cidadao', aba: 'catalogo', grupo: 'todos' }}
    className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800"
  >
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    Serviços em observação
  </LinkInterno>
);

const NaOportunidade: React.FC<{ id: string }> = ({ id }) => {
  const oportunidade = oportunidadeDoServico(id);
  return (
    oportunidade && (
      <p className={`${CARTAO} text-sm text-slate-700`}>
        Este serviço está em uma das cinco oportunidades de melhoria:{' '}
        <LinkInterno para={{ secao: 'cidadao', aba: 'oportunidades' }} className={LINK}>
          {oportunidade.nome}
        </LinkInterno>
        .
      </p>
    )
  );
};

const Numero: React.FC<{ numero: NumeroObservado; comTipo?: boolean }> = ({ numero: n, comTipo }) => {
  const fonte = FONTES[n.fonte];
  return (
    <li className="space-y-0.5">
      <h4 className="text-sm font-medium text-slate-700">{n.titulo}</h4>
      <NumeroComAno valor={n.valor} ano={n.quando ?? n.ano} unidade={n.unidade} />
      <p className="text-sm text-slate-700">{n.cuidado}</p>
      <p className="text-xs text-slate-600">
        {comTipo && `${NOME_TIPO[n.tipo]}. `}
        {fonte.url ? (
          <a href={fonte.url} target="_blank" rel="noreferrer" className={LINK}>
            {fonte.nome}
          </a>
        ) : (
          fonte.nome
        )}
        {n.pagina && `, ${n.pagina}`}.
        {!n.conferido && (
          <strong className="font-semibold text-orange-800"> Ainda não conferido por nós na fonte.</strong>
        )}
      </p>
    </li>
  );
};

const MesAMes: React.FC<{ serie: Serie }> = ({ serie }) => (
  <details className="text-sm text-slate-800">
    <summary className={`cursor-pointer py-1.5 ${LINK}`}>Ver mês a mês</summary>
    <p className="mt-1 text-sm text-slate-700">{serie.titulo}</p>
    <ul className="mt-1 grid max-w-xl grid-cols-2 gap-x-6 tabular-nums sm:grid-cols-3">
      {serie.valores.map((valor, i) => (
        <li key={MESES[i]} className="flex justify-between gap-3 border-b border-slate-100 py-1">
          <span>{MESES[i]}</span>
          <span>{valor.toLocaleString('pt-BR')}</span>
        </li>
      ))}
    </ul>
    <p className="mt-1 text-xs text-slate-600">{serie.fonte}.</p>
  </details>
);

const Texto: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <div>
    <h3 className="text-base font-bold text-slate-900">{titulo}</h3>
    <p className="mt-1 text-base leading-relaxed text-slate-700">{children}</p>
  </div>
);

function proximoPasso({ observado, texto, numeros }: ServicoObservado, pasta: string): string {
  if ('porque' in texto) return `Achar o primeiro número com fonte. Se não houver público, pedir à Pasta ${pasta}.`;
  if (observado.leitura === 'CONFERIR')
    return `Conferir com a Pasta ${pasta} o que cada número conta e qual deles vale. Até lá, ficam como foram publicados.`;
  const falta = (['quantidade', 'tempo', 'resultado'] as const).find((q) => !numeros.some((n) => n.mede === q));
  return falta
    ? `Obter da Pasta ${pasta} um número somado, sem dados de pessoas, que responda: ${QUESTOES[falta]}`
    : `Pedir à Pasta ${pasta} a versão mais recente destes números.`;
}

const Pagina: React.FC<{ servico: ServicoObservado }> = ({ servico }) => {
  const { observado, texto, numeros, serie } = servico;
  const { id } = observado;
  const ficha = FICHAS.find((f) => f.id === id);
  const ligacao = ligacaoDe(id);
  const nome = ficha?.nome ?? observado.nome ?? id;
  const pasta = ficha?.pastas[0] ?? observado.pasta ?? '';
  const outros = numeros.filter((n) => !n.mede);
  const perguntas = [
    ...(ligacao?.perguntas ?? []).map((codigo) => ({ codigo, ...PERGUNTAS_LIGADAS[codigo] })),
    ...('perguntas' in texto ? texto.perguntas : []),
  ];

  return (
    <div className="space-y-6">
      <header>
        <Voltar />
        <h1 className={TITULO_PAGINA}>{nome}</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-600">{ficha?.descricao ?? DESCRICOES[id]}</p>
        <p className="mt-1 text-sm text-slate-600">
          Pasta {pasta}. {NOME_GRUPO[observado.grupo]}. <strong className="font-semibold text-slate-900">{NOME_LEITURA[observado.leitura]}.</strong>
        </p>
      </header>

      <section className={`${CARTAO} space-y-4`}>
        {'porque' in texto ? (
          <>
            <Texto titulo="Por que observar">{texto.porque}</Texto>
            <Texto titulo="Cuidado ao medir">{texto.cuidado}</Texto>
          </>
        ) : (
          <>
            <Texto titulo="O que os números mostram">{texto.mostra}</Texto>
            <Texto titulo="O que ainda não dá para dizer">{texto.naoMostra}</Texto>
          </>
        )}
        <Texto titulo="Próximo passo">{proximoPasso(servico, pasta)}</Texto>
        {ligacao?.estudo && (
          <LinkInterno para={{ secao: 'cidadao', servico: ligacao.estudo }} className={BOTAO}>
            Ver o estudo completo
          </LinkInterno>
        )}
      </section>

      <section className={CARTAO} aria-labelledby="titulo-questoes">
        <h2 id="titulo-questoes" className={TITULO}>
          O que se sabe do serviço
        </h2>
        <div className="mt-2 divide-y divide-slate-200">
          {(Object.entries(QUESTOES) as [Questao, string][]).map(([questao, pergunta]) => {
            const daQuestao = numeros.filter((n) => n.mede === questao);
            const medida = questao !== 'experiencia' && 'medidas' in texto ? texto.medidas[questao] : null;
            return (
              <div key={questao} className="py-4 lg:grid lg:grid-cols-[16rem_1fr] lg:gap-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{pergunta}</h3>
                  {medida && <p className="text-sm text-slate-600">{medida}</p>}
                </div>
                <div className="mt-2 space-y-3 text-sm text-slate-700 lg:mt-0">
                  {daQuestao.length > 0 ? (
                    <ul className="space-y-4">
                      {daQuestao.map((n) => (
                        <Numero key={n.id} numero={n} comTipo={n.tipo !== 'PARTE'} />
                      ))}
                    </ul>
                  ) : (
                    <SemDado motivo={questao === 'experiencia' ? 'Nenhuma pesquisa encontrada' : null} />
                  )}
                  {questao === 'quantidade' && serie && <MesAMes serie={serie} />}
                  {questao === 'tempo' && ficha && (
                    <p>
                      <span className="text-slate-600">O que a Carta de Serviços promete: </span>
                      <Prazo ficha={ficha} />
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {outros.length > 0 && (
          <div className="border-t border-slate-200 pt-4">
            <h3 className="text-base font-bold text-slate-900">Outros números sobre o assunto</h3>
            <ul className="mt-2 space-y-4">
              {outros.map((n) => (
                <Numero key={n.id} numero={n} comTipo={n.tipo !== 'PARTE'} />
              ))}
            </ul>
          </div>
        )}
      </section>

      <NaOportunidade id={id} />
      <EtapaNaJornada id={id} />

      <section className={`${CARTAO} space-y-2 text-sm text-slate-700`} aria-labelledby="titulo-cidades">
        <h2 id="titulo-cidades" className={TITULO}>
          Outras cidades
        </h2>
        {ligacao && temComparacao(ligacao) ? (
          <>
            {ligacao.assuntos.length > 0 && <Comparacoes assuntos={ligacao.assuntos} />}
            <OutrasCidades {...ligacao.outras} />
            <p className="text-slate-600">
              A comparação é do assunto, e não da qualidade deste atendimento. O grupo são as 33
              cidades de 500 mil a 1 milhão de moradores, contando Joinville.
            </p>
          </>
        ) : (
          <>
            <SemDado motivo="Comparação ainda indisponível" />
            <p>
              Para comparar, é preciso ter o mesmo número, do mesmo ano e contado do mesmo jeito em
              outras cidades. {POR_QUE_NAO_COMPARA[id] ?? 'Ainda não achamos um para este serviço.'}
            </p>
          </>
        )}
      </section>

      <section className={`${CARTAO} space-y-3 text-sm text-slate-700`} aria-labelledby="titulo-fepese">
        <div>
          <h2 id="titulo-fepese" className={TITULO}>
            O que a FEPESE pode ter
          </h2>
          <p className="mt-0.5">
            {TEXTO_FEPESE[observado.fepese]} Ainda não recebemos nenhum número dela.
          </p>
        </div>
        {perguntas.length > 0 && (
          <>
            <ListaDePerguntas perguntas={perguntas} />
            <p className="text-slate-600">
              As perguntas foram ligadas por nós ou pela pesquisa, como hipótese. Falta a FEPESE e a
              Pasta confirmarem.
            </p>
          </>
        )}
      </section>

      <p className="text-sm text-slate-600">
        Textos escritos em 30/12/2026, sem revisão da Pasta {pasta}.{' '}
        <a href={`${CARTA}${id}/`} target="_blank" rel="noreferrer" className={LINK}>
          Ver na Carta de Serviços
          <ExternalLink className="ml-1 inline h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </p>
    </div>
  );
};

/** Um serviço da Carta em observação: o que os números mostram, o que não mostram e o que falta. */
export const ServicoObservadoView: React.FC<{ id: string }> = ({ id }) => {
  const servico = servicoObservado(id);
  return (
    <SoJoinville>
      {servico ? (
        <Pagina servico={servico} />
      ) : (
        <section className={CARTAO}>
          <Voltar />
          <h1 className={TITULO}>Este serviço ainda não está em observação</h1>
          <p className="mt-1 text-sm text-slate-700">Procure no catálogo os que já têm página própria.</p>
        </section>
      )}
    </SoJoinville>
  );
};
