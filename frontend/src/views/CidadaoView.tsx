import React, { useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  CARTAO,
  Etiqueta,
  dataBr,
} from '../components/arrecadacao/comuns';
import {
  andamentoDaMeta,
  nomeDaMeta,
  useMetaDoCaso,
} from '../components/arrecadacao/CasosEmGestao';
import { SinalSituacao } from '../components/caminho/SinalSituacao';
import { SoJoinville, TituloCidadao } from '../components/cidadao/moldura';
import { useEstadoMetas } from '../components/metas/AcessoMetas';
import { FormularioMeta } from '../components/metas/FormularioMeta';
import { formatarValorComparativo } from '../data/comparativoIndicadores';
import { fimDoCicloPadrao } from '../data/okrsLocalStore';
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
import { LinkInterno } from '../navegacao/LinkInterno';
import type { ServicoCidadao } from '../navegacao/rotas';

const TITULO = 'text-lg font-bold text-slate-900';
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
        <p className="font-display text-2xl font-bold text-slate-900">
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
      <p className="font-display text-2xl font-bold text-slate-900">Sem comparação</p>
      {reclamacoes && (
        <p className="mt-0.5 text-sm text-slate-700">
          {reclamacoes.valor2025.toLocaleString('pt-BR')} reclamações na Ouvidoria em 2025
        </p>
      )}
    </div>
  );
};

const Lista: React.FC = () => (
  <div className="space-y-6">
    <TituloCidadao>
      Onde os serviços da Prefeitura entregam menos ao cidadão do que poderiam, e o que pode explicar.
    </TituloCidadao>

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
              className="inline-flex min-h-11 items-center gap-1 rounded font-semibold text-teal-800 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              Ver o estudo
              <span className="sr-only">: {servico.nome}</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </LinkInterno>
          </div>
        </li>
      ))}
    </ul>

    <section className={`${CARTAO} text-sm text-slate-700 leading-relaxed`}>
      <h2 className="font-semibold text-slate-900">Como ler</h2>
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
    <h3 className="text-sm font-semibold text-slate-900">{titulo}</h3>
    <div className="mt-1.5 text-sm text-slate-700 leading-relaxed">{children}</div>
  </div>
);

const Caso: React.FC<{ servico: Servico; onAbrirMetas: (pasta: string) => void }> = ({
  servico,
  onAbrirMetas,
}) => {
  const caso: CasoCidadao = servico.caso;
  const meta = useMetaDoCaso()(caso);
  const { podeEditar } = useEstadoMetas();
  const [preparando, setPreparando] = useState(false);
  return (
    <section className={`${CARTAO} space-y-5`} aria-labelledby="titulo-caso">
      <div className="space-y-1.5">
        <Etiqueta situacao={caso.situacao} />
        <h2 id="titulo-caso" className={TITULO}>
          {caso.titulo}
        </h2>
        <p className="text-base text-slate-700">{caso.pergunta}</p>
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
      <div className="space-y-3 border-t border-slate-200 pt-4">
        <Bloco titulo="Próximo passo">
          {caso.proximoPasso}
          <span className="block">Como acompanhar: {caso.medida}</span>
        </Bloco>
        {meta ? (
          <div className="text-sm text-slate-700">
            <p>
              Este caso já é uma meta da Pasta {meta.pastaSigla}: <strong>{meta.objetivo}</strong>.{' '}
              {andamentoDaMeta(meta)}.
            </p>
            <button
              type="button"
              onClick={() => onAbrirMetas(meta.pastaSigla)}
              className={`min-h-11 font-semibold ${LINK}`}
            >
              Abrir em Pastas e metas
            </button>
          </div>
        ) : podeEditar ? (
          <div>
            <button
              type="button"
              onClick={() => setPreparando(true)}
              className="min-h-11 px-4 text-sm font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800"
            >
              Preparar meta de investigação
            </button>
            <p className="mt-1.5 text-xs text-slate-600">
              Abre o formulário de Gestão. Nada é gravado até você confirmar.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Para criar a meta deste caso, libere a edição em Pastas e metas.
          </p>
        )}
      </div>
      {preparando && (
        <FormularioMeta
          pastaSigla={servico.pasta}
          contexto={{
            origem: 'MANUAL',
            indicadorNome: nomeDaMeta(caso),
            semPropostaIa: true,
            ...caso.meta,
            planoAcao: [{ acao: caso.proximoPasso, fontes: [] }],
            prazo: fimDoCicloPadrao(),
          }}
          onFechar={() => setPreparando(false)}
        />
      )}
    </section>
  );
};

const Estudo: React.FC<{ servico: Servico; onAbrirMetas: (pasta: string) => void }> = ({
  servico,
  onAbrirMetas,
}) => {
  const reclamacoes = reclamacoesDe(servico);
  return (
    <div className="space-y-6">
      <header>
        <LinkInterno
          para={{ secao: 'cidadao' }}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Todos os serviços
        </LinkInterno>
        <h1 className="text-2xl font-bold text-slate-900">{servico.nome}</h1>
        <p className="mt-1 max-w-3xl text-base text-slate-700">{servico.resumo}</p>
        <p className="mt-1 text-sm text-slate-600">
          Pasta {servico.pasta}. {servico.controle}
        </p>
      </header>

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
              <h3 className="text-base font-semibold text-slate-900">{PERGUNTAS[r.pergunta]}</h3>
              <div className="mt-2 space-y-4 lg:mt-0">
                {'falta' in r ? (
                  <div className="text-sm text-slate-700">
                    <p>
                      <strong className="font-semibold text-slate-900">Sem dado.</strong> {r.falta}
                    </p>
                    <p className="mt-0.5 text-slate-600">Onde buscar: {r.ondeBuscar}</p>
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

      <Caso servico={servico} onAbrirMetas={onAbrirMetas} />

      <p className="text-xs text-slate-600">
        Textos escritos em {dataBr(ESCRITO_EM)}, ainda sem revisão da Pasta {servico.pasta}.
      </p>
    </div>
  );
};

/** Serviços vistos por quem usa. Só análise: meta e cobrança ficam em Gestão. */
export const CidadaoView: React.FC<{
  servicoId?: ServicoCidadao;
  onAbrirMetas: (pasta: string) => void;
}> = ({ servicoId, onAbrirMetas }) => {
  const servico = servicoId ? servicoPorId(servicoId) : undefined;
  return (
    <SoJoinville>
      {servico ? <Estudo servico={servico} onAbrirMetas={onAbrirMetas} /> : <Lista />}
    </SoJoinville>
  );
};
