import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  CARTAO,
  Etiqueta,
  dataBr,
} from '../components/arrecadacao/comuns';
import { SinalSituacao } from '../components/caminho/SinalSituacao';
import { SemDado } from '../components/dados/SemDado';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { CaminhoDoCaso } from '../components/modulos/CaminhoDoCaso';
import { LevarParaGestao } from '../components/modulos/LevarParaGestao';
import { BOTAO, TITULO, TITULO_PAGINA } from '../components/prefeita/estilos';
import { formatarValorComparativo } from '../data/comparativoIndicadores';
import { OUVIDORIA_EVOLUCAO_2024_2025 } from '../data/ouvidoria2025Data';
import {
  CIDADE_DOS_ESTUDOS,
  ESCRITO_EM,
  MINIMO_PARA_POSICAO,
  PERGUNTAS,
  PERGUNTAS_FEPESE,
  SERVICOS,
  perguntasRespondidas,
  piorMedida,
  servicoPorId,
  type CasoCidadao,
  type Medida,
  type MedidaComparada,
  type MedidaLocal,
  type Servico,
} from '../data/servicosCidadao';
import { OBSERVADOS, contarObservados } from '../data/servicosObservados';
import { LinkInterno } from '../navegacao/LinkInterno';
import type { ServicoCidadao } from '../navegacao/rotas';

const LINK = 'text-teal-800 underline';
const TOTAL_PERGUNTAS = Object.keys(PERGUNTAS).length;

const comUnidade = (valor: number | null, unidade: string) =>
  `${formatarValorComparativo(valor, unidade)}${valor === null || unidade === '%' ? '' : ` ${unidade}`}`;

const temPosicao = ({ linha }: MedidaComparada) =>
  linha.posicaoFoco !== null && linha.comDado >= MINIMO_PARA_POSICAO;

const LinkFonte: React.FC<{ fonte: { nome: string; url: string } }> = ({ fonte }) => (
  <a href={fonte.url} target="_blank" rel="noreferrer" className={LINK}>
    {fonte.nome}
  </a>
);

const reclamacoesDe = (servico: Servico) =>
  OUVIDORIA_EVOLUCAO_2024_2025.find((o) => o.assunto === servico.assuntoOuvidoria);

/** O número que abre o cartão: posição, grupo e valor, nesta ordem. */
const Destaque: React.FC<{ servico: Servico }> = ({ servico }) => {
  const pior = piorMedida(servico);
  if (pior) {
    const { linha } = pior;
    return (
      <div>
        <p className="text-2xl font-extrabold text-slate-900">
          {linha.posicaoFoco}º{' '}
          <span className="text-base font-semibold text-slate-600">de {linha.comDado} cidades</span>
        </p>
        <p className="mt-0.5 text-sm text-slate-700">
          {pior.nome}: {comUnidade(linha.valorFoco, linha.indicador.unidade)}
        </p>
      </div>
    );
  }
  const reclamacoes = reclamacoesDe(servico);
  return (
    <div>
      <p className="text-2xl font-extrabold text-slate-900">Sem comparação</p>
      {reclamacoes && (
        <p className="mt-0.5 text-sm text-slate-700">
          {reclamacoes.valor2025.toLocaleString('pt-BR')} reclamações na Ouvidoria em 2025
        </p>
      )}
    </div>
  );
};

/** Os três primeiros da pesquisa que não são estudo nosso. */
const EM_DESTAQUE = [
  { id: 'obter-atendimento-de-emergencia-em-saude', nome: 'Atendimento de urgência em saúde' },
  { id: 'acionar-servico-especializado-em-abordagem-social-seas', nome: 'Abordagem a pessoas em situação de rua' },
  { id: 'registrar-manifestacao-a-ouvidoria', nome: 'Manifestação à Ouvidoria' },
];

const soEscolhidos = contarObservados((o) => o.grupo === 'SELECIONADO');

const Lista: React.FC = () => (
  <div className="space-y-6">
    <header>
      <h1 className={TITULO_PAGINA}>Cidadão</h1>
      <p className="mt-1 max-w-3xl text-base text-slate-600">
        Onde os serviços da Prefeitura entregam menos ao cidadão do que poderiam, e o que pode explicar.
      </p>
    </header>

    <ul className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {SERVICOS.map((servico) => (
        <li key={servico.id} className={`${CARTAO} flex flex-col gap-4`}>
          <div>
            <p className="text-sm text-slate-600">Pasta {servico.pasta}</p>
            <h2 className={TITULO}>{servico.nome}</h2>
          </div>
          <Destaque servico={servico} />
          <p className="text-sm text-slate-700 leading-relaxed">{servico.resumo}</p>
          <div className="mt-auto space-y-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Etiqueta situacao={servico.caso.situacao} />
              <span className="text-sm text-slate-600">
                {perguntasRespondidas(servico)} de {TOTAL_PERGUNTAS} perguntas com dado
              </span>
            </div>
            <LinkInterno
              para={{ secao: 'cidadao', servico: servico.id }}
              className={`${BOTAO} w-full`}
            >
              Abrir caso
              <span className="sr-only">: {servico.nome}</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </LinkInterno>
          </div>
        </li>
      ))}
    </ul>

    <section className={`${CARTAO} space-y-3`} aria-labelledby="em-observacao">
      <div>
        <h2 id="em-observacao" className={TITULO}>
          Mais serviços em observação
        </h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-700">
          Em {OBSERVADOS.length - soEscolhidos} serviços já separamos o que os números públicos mostram,
          o que não mostram e o que falta. Outros {soEscolhidos} foram escolhidos e ainda não têm
          número. Não são estudos prontos.
        </p>
      </div>
      <ul className="divide-y divide-slate-200">
        {EM_DESTAQUE.map(({ id, nome }) => (
          <li key={id}>
            <LinkInterno
              para={{ secao: 'cidadao', ficha: id }}
              className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm font-semibold text-teal-800 hover:underline"
            >
              {nome}
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </LinkInterno>
          </li>
        ))}
      </ul>
      <LinkInterno para={{ secao: 'cidadao', aba: 'catalogo', grupo: 'todos' }} className={BOTAO}>
        Ver os {OBSERVADOS.length}
      </LinkInterno>
    </section>

    <section className={`${CARTAO} text-sm text-slate-700 leading-relaxed`}>
      <h2 className="text-base font-bold text-slate-900">Como ler</h2>
      <ul className="mt-2 list-disc pl-5 space-y-1">
        <li>
          Os três primeiros serviços testam o modelo. Estão em ordem: primeiro os que ficam mais
          atrás das outras cidades e, no fim, os que ainda não têm comparação.
        </li>
        <li>
          Em cada cartão aparece a medida em que Joinville está pior. As cidades têm de 500 mil a 1
          milhão de habitantes, e o 1º lugar é sempre o melhor.
        </li>
        <li>Posição ruim e reclamação mostram onde olhar. Nenhuma das duas prova a causa.</li>
        <li>As metas e as cobranças ficam em Pastas e metas.</li>
      </ul>
    </section>
  </div>
);

const Comparada: React.FC<{ medida: MedidaComparada }> = ({ medida }) => {
  const { linha } = medida;
  const { indicador } = linha;
  return (
    <>
      <p className="text-base text-slate-900">
        {temPosicao(medida) && (
          <strong>
            {linha.posicaoFoco}º de {linha.comDado} cidades.{' '}
          </strong>
        )}
        {comUnidade(linha.valorFoco, indicador.unidade)}
        <span className="text-slate-600">
          {' '}
          (cidade do meio: {formatarValorComparativo(linha.mediana, indicador.unidade)})
        </span>
      </p>
      <p className="text-xs text-slate-600">
        {indicador.fonte}, {indicador.ano}. {linha.comDado} de {linha.totalGrupo} cidades com dado.
      </p>
      <p className="text-xs text-slate-600">{medida.limite}</p>
      <details className="text-sm">
        <summary className={`cursor-pointer py-1.5 ${LINK}`}>Ver cidade por cidade</summary>
        <ol className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6 tabular-nums">
          {linha.ranking.map(({ cidade, valor, posicao }) => (
            <li
              key={cidade.ibge}
              className={`flex justify-between gap-3 border-b border-slate-100 py-1 ${
                cidade.ibge === CIDADE_DOS_ESTUDOS ? 'font-semibold text-slate-900' : 'text-slate-700'
              }`}
            >
              <span>
                {posicao}º {cidade.nome} ({cidade.uf})
              </span>
              <span>{formatarValorComparativo(valor, indicador.unidade)}</span>
            </li>
          ))}
        </ol>
      </details>
    </>
  );
};

const Local: React.FC<{ medida: MedidaLocal }> = ({ medida }) => (
  <>
    {medida.partes ? (
      <ul className="max-w-md space-y-2 py-1">
        {medida.partes.map((p) => {
          const parte = (p.valor / medida.valor) * 100;
          return (
            <li key={p.nome} className="text-sm text-slate-800">
              <span className="flex justify-between gap-3 tabular-nums">
                <span>{p.nome}</span>
                <span>
                  {p.valor.toLocaleString('pt-BR')} ({formatarValorComparativo(parte, '%')})
                </span>
              </span>
              <span className="mt-1 block h-2 rounded-full bg-slate-100" aria-hidden="true">
                <span
                  className="block h-2 rounded-full bg-teal-700"
                  style={{ width: `${parte}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
    ) : (
      <p className="text-base text-slate-900">
        <strong>{comUnidade(medida.valor, medida.unidade)}</strong>
        <span className="text-slate-600"> (só Joinville, sem comparação)</span>
      </p>
    )}
    <p className="text-xs text-slate-600">
      <LinkFonte fonte={medida.fonte} />, {medida.ano}.
    </p>
    <p className="text-xs text-slate-600">{medida.limite}</p>
  </>
);

const BlocoMedida: React.FC<{ medida: Medida }> = ({ medida }) => (
  <div className="space-y-1">
    <h4 className="text-sm font-medium text-slate-700">{medida.nome}</h4>
    {medida.tipo === 'comparada' ? <Comparada medida={medida} /> : <Local medida={medida} />}
  </div>
);

/** O que a FEPESE já se propôs a medir. Não traz número: só diz se o painel existe. */
const PerguntasFepese: React.FC<{ codigos: string[] }> = ({ codigos }) => (
  <details className="text-sm text-slate-700">
    <summary className={`cursor-pointer py-1.5 ${LINK}`}>
      {codigos.length === 1 ? 'Ver a pergunta da FEPESE' : `Ver as ${codigos.length} perguntas da FEPESE`}
    </summary>
    <ul className="mt-1 space-y-2.5">
      {codigos.map((codigo) => (
        <li key={codigo}>
          <SinalSituacao situacao={PERGUNTAS_FEPESE[codigo].situacao} />
          <p className="pl-8">
            {PERGUNTAS_FEPESE[codigo].texto} <span className="text-xs text-slate-600">({codigo})</span>
          </p>
        </li>
      ))}
    </ul>
  </details>
);

const Bloco: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <div>
    <h3 className="text-base font-bold text-slate-900">{titulo}</h3>
    <div className="mt-1.5 text-sm text-slate-700 leading-relaxed">{children}</div>
  </div>
);

const Caso: React.FC<{ caso: CasoCidadao }> = ({ caso }) => (
    <section className={`${CARTAO} space-y-5`} aria-labelledby="titulo-caso">
      <div className="space-y-1.5">
        <Etiqueta situacao={caso.situacao} />
        <h2 id="titulo-caso" className={TITULO}>
          O estudo do caso
        </h2>
      </div>
      <Bloco titulo="O que pode explicar">
        <ul className="space-y-2">
          {caso.explicacoes.map((e) => (
            <li key={e.texto}>
              <strong className="font-medium text-slate-900">
                {e.apoio === 'tem_indicio' ? 'Há indício: ' : 'Ainda sem dado: '}
              </strong>
              {e.texto} {e.fonte && <LinkFonte fonte={e.fonte} />}
            </li>
          ))}
        </ul>
      </Bloco>
      <Bloco titulo="Até onde dá para afirmar">
        <ul className="list-disc pl-5 space-y-1">
          <li>{caso.certeza}</li>
          <li>Comparação em condições iguais: {caso.condicoesIguais}</li>
          <li>O caso seria descartado se: {caso.refuta}</li>
        </ul>
      </Bloco>
      <Bloco titulo="O que falta saber">
        <ul className="list-disc pl-5 space-y-1">
          {caso.falta.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </Bloco>
      <Bloco titulo="O que outros lugares fizeram">
        <ul className="space-y-2.5">
          {caso.praticas.map((p) => (
            <li key={p.cidade}>
              <strong className="font-medium text-slate-900">{p.cidade}:</strong> {p.texto}{' '}
              <LinkFonte fonte={p.fonte} />
              <span className="block text-xs text-slate-600">{p.limite}</span>
            </li>
          ))}
        </ul>
      </Bloco>
    </section>
);

const Estudo: React.FC<{ servico: Servico }> = ({ servico }) => {
  const reclamacoes = reclamacoesDe(servico);
  return (
    <div className="space-y-6">
      <header>
        <LinkInterno
          para={{ secao: 'cidadao' }}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Serviços
        </LinkInterno>
        <h1 className={TITULO_PAGINA}>{servico.nome}</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-600">{servico.resumo}</p>
        <p className="mt-1 text-sm text-slate-600">
          Pasta {servico.pasta}. {servico.controle}
        </p>
      </header>

      <CaminhoDoCaso modulo="cidadao" etapa={1} />

      <section className={`${CARTAO} space-y-4`}>
        <div>
          <h2 className={TITULO}>{servico.caso.titulo}</h2>
          <p className="mt-0.5 text-base text-slate-700">{servico.caso.pergunta}</p>
        </div>
        <Bloco titulo="Próximo passo">
          {servico.caso.proximoPasso}
          <span className="block">Como acompanhar: {servico.caso.medida}</span>
        </Bloco>
        <div className="border-t border-slate-200 pt-4">
          <LevarParaGestao
            modulo="cidadao"
            caso={servico.caso}
            pastaSigla={servico.pasta}
            proximoPasso={servico.caso.proximoPasso}
            textos={servico.caso.meta}
          />
        </div>
      </section>

      <section className={CARTAO} aria-labelledby="titulo-perguntas">
        <h2 id="titulo-perguntas" className={TITULO}>
          O que se sabe do serviço
        </h2>
        <p className="mt-0.5 text-sm text-slate-600">
          {perguntasRespondidas(servico)} de {TOTAL_PERGUNTAS} perguntas com dado público.
        </p>
        <div className="mt-3 divide-y divide-slate-200">
          {servico.respostas.map((r) => (
            <div key={r.pergunta} className="py-4 lg:grid lg:grid-cols-[16rem_1fr] lg:gap-6">
              <h3 className="text-base font-bold text-slate-900">{PERGUNTAS[r.pergunta]}</h3>
              <div className="mt-2 space-y-4 lg:mt-0">
                {'falta' in r ? (
                  <div className="space-y-1.5 text-sm text-slate-700">
                    <SemDado />
                    <p>{r.falta}</p>
                    <p className="text-slate-600">Onde buscar: {r.ondeBuscar}</p>
                  </div>
                ) : (
                  r.medidas.map((m) => <BlocoMedida key={m.nome} medida={m} />)
                )}
                {r.fepese && <PerguntasFepese codigos={r.fepese} />}
              </div>
            </div>
          ))}
        </div>
        <p className="border-t border-slate-200 pt-4 text-sm text-slate-700">
          {servico.respostas.some((r) => r.fepese)
            ? 'As perguntas da FEPESE foram ligadas por nós, como hipótese. A Pasta precisa confirmar.'
            : 'Nenhuma das 417 perguntas estratégicas da FEPESE trata deste serviço.'}
        </p>
      </section>

      <section className={`${CARTAO} space-y-4`}>
        <h2 className={TITULO}>Cuidados com os números</h2>
        <Bloco titulo="Reclamações na Ouvidoria">
          {reclamacoes ? (
            <p>
              {reclamacoes.assunto}: {reclamacoes.valor2025.toLocaleString('pt-BR')} em 2025 e{' '}
              {reclamacoes.valor2024.toLocaleString('pt-BR')} em 2024. Reclamação não mede sozinha a
              qualidade: um canal mais fácil também recebe mais.
            </p>
          ) : (
            <p>O relatório de 2025 não separa as reclamações sobre este serviço.</p>
          )}
        </Bloco>
        <Bloco titulo="Números que não batem ou que faltam">
          <ul className="space-y-2">
            {servico.divergencias.map((d) => (
              <li key={d.texto}>
                {d.texto} {d.fonte && <LinkFonte fonte={d.fonte} />}
              </li>
            ))}
          </ul>
        </Bloco>
      </section>

      <Caso caso={servico.caso} />

      <p className="text-xs text-slate-600">
        Textos escritos em {dataBr(ESCRITO_EM)}, ainda sem revisão da Pasta {servico.pasta}.
      </p>
    </div>
  );
};

/** Serviços vistos por quem usa. Só análise: meta e cobrança ficam em Gestão. */
export const CidadaoView: React.FC<{
  servicoId?: ServicoCidadao;
}> = ({ servicoId }) => {
  const servico = servicoId ? servicoPorId(servicoId) : undefined;
  return (
    <SoJoinville>
      {servico ? <Estudo servico={servico} /> : <Lista />}
    </SoJoinville>
  );
};
