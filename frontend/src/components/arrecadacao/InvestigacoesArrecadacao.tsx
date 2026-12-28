import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { enviarPerguntaAssistente } from '../../services/api';
import {
  useArrecadacao,
  type AliquotasARever,
  type CasoArrecadacao,
  type ContratoCp01,
  type FiltrosArrecadacao,
  type Investigacoes,
  type SituacaoCaso,
} from '../../services/arrecadacaoApi';
import { OKRS_UPDATED_EVENT, carregarOkrs } from '../../data/okrsLocalStore';
import { useEstadoMetas } from '../metas/AcessoMetas';
import { FormularioMeta } from '../metas/FormularioMeta';
import {
  CARTAO,
  RodapeFontes,
  SemResposta,
  dataBr,
  moeda,
  percentual,
  posicaoTexto,
} from './comuns';

const PASTA = 'SEFAZ';
const SITUACOES: Record<SituacaoCaso, { nome: string; explica: string; classe: string }> = {
  em_investigacao: {
    nome: 'Em investigação',
    explica: 'Há diferença e há o que verificar com dados públicos.',
    classe: 'bg-teal-50 border-teal-300 text-teal-900',
  },
  falta_dado: {
    nome: 'Falta dado',
    explica: 'Os dados públicos não bastam para avançar.',
    classe: 'bg-amber-50 border-amber-300 text-amber-900',
  },
  causa_confirmada: {
    nome: 'Causa confirmada',
    explica: 'O motivo foi provado, e a ação já pode ser escolhida.',
    classe: 'bg-slate-900 border-slate-900 text-white',
  },
  descartado: {
    nome: 'Descartado',
    explica: 'Não há diferença a explicar, ou o motivo não é um problema.',
    classe: 'bg-slate-50 border-slate-300 text-slate-600',
  },
};
const CAMINHOS: Record<CasoArrecadacao['caminhos'][number]['tipo'], string> = {
  processo: 'Processo',
  gestao: 'Gestão',
  treinamento: 'Treinamento',
  ferramenta: 'Ferramenta',
};
const FINALIDADES: Record<ContratoCp01['finalidade'], string> = {
  P0: 'Melhoria do trabalho da Prefeitura',
  P1: 'Economia e concorrência entre cidades: estudo complementar',
  P2: 'Regra do imposto: estudo complementar',
  HABILITADORA: 'Pesquisa de apoio',
};
const EVIDENCIAS: Record<ContratoCp01['evidencia'], string> = {
  E0: 'Só uma pergunta. Os dados públicos não mostram sinal de problema.',
  E1: 'Sinal nos números. A causa não foi confirmada.',
  E2: 'Mais de uma fonte aponta na mesma direção. Falta confirmar em Joinville.',
  E3: 'Causa confirmada em Joinville.',
  E4: 'Resultado da ação já medido.',
};

const nomeDaInvestigacao = (caso: CasoArrecadacao) => `Investigação: ${caso.titulo}`;

function valorDoNumero(
  unidade: CasoArrecadacao['numeros'][number]['unidade'],
  valor: number | null
): string {
  if (unidade === 'reais') return moeda(valor);
  if (unidade === 'pct') return percentual(valor);
  return valor === null ? 'Sem dado' : valor.toLocaleString('pt-BR');
}

const Etiqueta: React.FC<{ situacao: SituacaoCaso }> = ({ situacao }) => (
  <span
    className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${SITUACOES[situacao].classe}`}
  >
    {SITUACOES[situacao].nome}
  </span>
);

const Numeros: React.FC<{ caso: CasoArrecadacao; cidade: string }> = ({ caso, cidade }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
          <th className="py-2 pr-3 text-left font-medium">O que se vê</th>
          <th className="py-2 px-2 font-medium">{cidade}</th>
          <th className="py-2 px-2 font-medium">Mediana</th>
          <th className="py-2 px-2 font-medium">Posição</th>
          <th className="py-2 pl-2 font-medium">Com dado</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 text-right text-slate-700">
        {caso.numeros.map((n) => (
          <tr key={n.nome}>
            <th className="py-2 pr-3 text-left font-normal text-slate-900">
              {n.nome} <span className="text-xs text-slate-500">({n.ano})</span>
            </th>
            <td className="py-2 px-2 font-semibold text-slate-900 whitespace-nowrap">
              {valorDoNumero(n.unidade, n.valor)}
            </td>
            <td className="py-2 px-2 whitespace-nowrap">{valorDoNumero(n.unidade, n.mediana)}</td>
            <td className="py-2 px-2 whitespace-nowrap">{posicaoTexto(n)}</td>
            <td className="py-2 pl-2 whitespace-nowrap">
              {n.n} de {n.N}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const TabelaARever: React.FC<{ dados: AliquotasARever; cidade: string }> = ({ dados, cidade }) => (
  <div>
    <h4 className="text-sm font-semibold text-slate-900">
      {dados.servicos.length} serviços na lista a rever
    </h4>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
      Entram os serviços com alíquota pelo menos {dados.distancia_minima.toLocaleString('pt-BR')}{' '}
      pontos abaixo da mediana do país, abaixo também do estado e das cidades do mesmo porte, e sem
      mudança desde 2017. É uma triagem: estar na lista não quer dizer que a alíquota deva subir.
    </p>
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
            <th className="py-2 pr-3 text-left font-medium">Serviço</th>
            <th className="py-2 px-2 font-medium">{cidade}</th>
            <th className="py-2 px-2 font-medium">Mesmo porte ({dados.cidades_grupo})</th>
            <th className="py-2 px-2 font-medium">Santa Catarina ({dados.cidades_estado})</th>
            <th className="py-2 pl-2 font-medium">
              Brasil ({dados.cidades_pais.toLocaleString('pt-BR')})
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-right text-slate-700">
          {dados.servicos.map((s) => (
            <tr key={s.codigo}>
              <th className="py-2 pr-3 text-left font-normal text-slate-900">
                {s.codigo} {s.nome}
                {s.pago_no_local && (
                  <span className="block text-xs text-slate-500">
                    O imposto é pago onde a obra acontece
                  </span>
                )}
              </th>
              <td className="py-2 px-2 font-semibold text-slate-900">{percentual(s.aliquota)}</td>
              <td className="py-2 px-2">{percentual(s.mediana_grupo)}</td>
              <td className="py-2 px-2">{percentual(s.mediana_estado)}</td>
              <td className="py-2 pl-2">{percentual(s.mediana_pais)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
      Medianas do que as cidades informaram ao cadastro nacional em {dataBr(dados.data_do_cadastro)},
      sem as que repetem a mesma alíquota em quase todos os serviços.
    </p>
  </div>
);

/** O contrato da CP-01 em palavras simples: o que falta e por que ainda não dá para concluir. */
const Certeza: React.FC<{ cp01: ContratoCp01 }> = ({ cp01 }) => {
  const linhas: [string, string | null | undefined][] = [
    ['O que já se sabe', EVIDENCIAS[cp01.evidencia]],
    ['Cuidado ao ler', cp01.limites],
    [
      'Comparação em condições iguais',
      cp01.normalizacao.estado === 'BLOQUEADO_DADOS'
        ? `Ainda não é possível. ${cp01.normalizacao.motivo}`
        : cp01.normalizacao.motivo,
    ],
    ['Onde buscar o dado', cp01.busca && `${cp01.busca.fonte}. ${cp01.busca.escopo}.`],
    ['O dado basta quando houver', cp01.busca?.criterio],
    ['Pasta proposta para a busca', cp01.busca?.responsavel_proposto],
    ['Quando retomar o caso', cp01.gatilho],
    ['Por que não é prioridade', cp01.justificativa],
  ];
  return (
    <div>
      <h4 className="text-sm font-semibold text-slate-900">Até onde dá para afirmar</h4>
      <dl className="mt-2 space-y-2 text-sm leading-relaxed">
        {linhas.map(
          ([nome, texto]) =>
            texto && (
              <div key={nome} className="sm:grid sm:grid-cols-[13rem_1fr] sm:gap-4">
                <dt className="font-medium text-slate-900">{nome}</dt>
                <dd className="text-slate-700">{texto}</dd>
              </div>
            )
        )}
      </dl>
    </div>
  );
};

/** A IA explica o caso com o mesmo material da tela. Ela não muda a situação nem cria meta. */
const ExplicacaoDaIa: React.FC<{ caso: CasoArrecadacao; codigoIbge: string }> = ({
  caso,
  codigoIbge,
}) => {
  const [estado, setEstado] = useState<'parada' | 'buscando' | 'pronta' | 'falhou'>('parada');
  const [texto, setTexto] = useState('');
  const [diretriz, setDiretriz] = useState<string | null>(null);

  const pedir = async () => {
    setEstado('buscando');
    try {
      const resposta = await enviarPerguntaAssistente({
        cidade_ibge: codigoIbge,
        pasta_sigla: PASTA,
        pergunta: `Explique em palavras simples a investigação "${caso.titulo}": o que se vê, o que tem indício, o que ainda não tem dado e o que fazer agora para saber mais.`,
      });
      // Sem a IA, o servidor devolve um resumo que não fala deste caso.
      if (resposta.modo !== 'LLM') throw new Error('sem IA');
      setTexto(resposta.resposta);
      setDiretriz(resposta.diretriz ?? null);
      setEstado('pronta');
    } catch {
      setEstado('falhou');
    }
  };

  return (
    <div className="space-y-2">
      {estado !== 'pronta' && (
        <button
          type="button"
          onClick={() => void pedir()}
          disabled={estado === 'buscando'}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {estado === 'buscando' ? 'A IA está lendo o caso...' : 'Pedir explicação à IA'}
        </button>
      )}
      <div aria-live="polite">
        {estado === 'falhou' && (
          <p className="text-xs text-amber-800">
            A IA não respondeu agora. O caso acima continua valendo sem ela.
          </p>
        )}
        {estado === 'pronta' && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">
              Explicação escrita pela IA. Ela não decide nem muda o caso.
              {diretriz && ` Recebeu a diretriz ${diretriz} do módulo.`}
            </p>
            <p className="mt-1.5 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {texto.replace(/\*\*/g, '')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

const Caso: React.FC<{
  caso: CasoArrecadacao;
  cidade: Investigacoes['cidade'];
  aRever: AliquotasARever | null;
  metaExistente: string | null;
  podeCriar: boolean;
  onPrepararMeta: () => void;
}> = ({ caso, cidade, aRever, metaExistente, podeCriar, onPrepararMeta }) => {
  const [aberto, setAberto] = useState(false);
  return (
    <section className={CARTAO}>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="w-full flex items-start justify-between gap-4 text-left"
      >
        <span className="space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Etiqueta situacao={caso.situacao} />
            {caso.cp01 && (
              <span className="text-xs text-slate-600">{FINALIDADES[caso.cp01.finalidade]}</span>
            )}
          </span>
          <span className="block text-base font-semibold text-slate-900">{caso.titulo}</span>
          <span className="block text-sm text-slate-700">{caso.pergunta}</span>
        </span>
        <ChevronDown
          className={`w-5 h-5 mt-1 shrink-0 text-slate-500 transition-transform ${aberto ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {aberto && (
        <div className="mt-5 space-y-6 border-t border-slate-200 pt-5">
          <Numeros caso={caso} cidade={cidade.nome} />
          {caso.id === 'aliquotas' && aRever && <TabelaARever dados={aRever} cidade={cidade.nome} />}

          <div>
            <h4 className="text-sm font-semibold text-slate-900">O que pode explicar</h4>
            <ul className="mt-2 space-y-2.5">
              {caso.explicacoes.map((e) => (
                <li key={e.texto} className="text-sm text-slate-700 leading-relaxed">
                  <strong className="font-medium text-slate-900">
                    {e.apoio === 'tem_indicio' ? 'Há indício: ' : 'Ainda sem dado: '}
                  </strong>
                  {e.texto}{' '}
                  {e.finalidade === 'P2' && (
                    <span className="text-xs text-slate-500">
                      Trata da regra do imposto: estudo complementar.{' '}
                    </span>
                  )}
                  {e.url && (
                    <a
                      href={e.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-teal-800 underline"
                    >
                      {e.fonte}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {caso.cp01 && <Certeza cp01={caso.cp01} />}

          {caso.falta.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">O que falta saber</h4>
              <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-slate-700">
                {caso.falta.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Próximo passo</h4>
            <p className="mt-1 text-sm text-slate-700">{caso.proximo_passo}</p>
          </div>

          {caso.caminhos.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Caminhos possíveis, se a causa se confirmar
              </h4>
              <ul className="mt-2 space-y-2.5">
                {caso.caminhos.map((c) => (
                  <li key={c.texto} className="text-sm text-slate-700 leading-relaxed">
                    <strong className="font-medium text-slate-900">{CAMINHOS[c.tipo]}:</strong>{' '}
                    {c.texto}{' '}
                    {c.url ? (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-teal-800 underline"
                      >
                        {c.fonte}
                      </a>
                    ) : (
                      <span className="text-xs text-slate-500">
                        Sugestão, sem resultado publicado de outra cidade.
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {caso.cuidado && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {caso.cuidado}
            </p>
          )}

          <ExplicacaoDaIa caso={caso} codigoIbge={cidade.codigo_ibge} />

          {caso.meta && (
            <div className="border-t border-slate-200 pt-4">
              {metaExistente ? (
                <p className="text-sm text-slate-700">
                  Já existe uma meta desta investigação em Gestão: <strong>{metaExistente}</strong>
                </p>
              ) : podeCriar ? (
                <>
                  <button
                    type="button"
                    onClick={onPrepararMeta}
                    className="px-3.5 py-2 text-sm font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800"
                  >
                    Preparar meta de investigação
                  </button>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Abre o formulário de Gestão já preenchido. Nada é gravado até você confirmar.
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  Para criar a meta desta investigação, libere a edição em Metas e Projetos.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export const InvestigacoesArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados, carregando } = useArrecadacao<Investigacoes>('investigacoes', filtros);
  const { podeEditar } = useEstadoMetas();
  const [okrs, setOkrs] = useState(() => carregarOkrs());
  const [preparando, setPreparando] = useState<CasoArrecadacao | null>(null);

  useEffect(() => {
    const atualizar = () => setOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);

  if (!dados) return <SemResposta carregando={carregando} />;
  const { cidade, casos } = dados;

  if (casos.length === 0) {
    return (
      <p className={`${CARTAO} text-sm text-slate-700`}>
        As investigações foram escritas só para Joinville. Não há casos para {cidade.nome}.
      </p>
    );
  }

  return (
    <div className={`space-y-4 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">Onde {cidade.nome} pode melhorar</h2>
        <p className="mt-1 text-sm text-slate-700">
          Cada caso junta o que os dados públicos mostram, o que pode explicar e o que falta saber. O
          foco é processo, gestão, treinamento e ferramenta; mudar a regra do imposto é estudo complementar.
          A diferença para a mediana não é dinheiro garantido.
        </p>
        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {(Object.keys(SITUACOES) as SituacaoCaso[]).map((id) => {
            const total = casos.filter((c) => c.situacao === id).length;
            return (
              <div key={id} className="text-xs text-slate-600">
                <dt className="flex items-center gap-2">
                  <Etiqueta situacao={id} />
                  <span>{total === 1 ? '1 caso' : `${total} casos`}</span>
                </dt>
                <dd className="mt-1">{SITUACOES[id].explica}</dd>
              </div>
            );
          })}
        </dl>
      </section>

      {casos.map((caso) => (
        <Caso
          key={caso.id}
          caso={caso}
          cidade={cidade}
          aRever={dados.aliquotas_a_rever}
          metaExistente={
            okrs.find((o) => o.indicadorOrigem === nomeDaInvestigacao(caso))?.objetivo ?? null
          }
          podeCriar={podeEditar}
          onPrepararMeta={() => setPreparando(caso)}
        />
      ))}

      <RodapeFontes fontes={dados.fontes}>
        Textos escritos em {dataBr(dados.escrito_em)} para a comparação com cidades de 500 mil a 1 milhão
        de habitantes. Se você mudar as cidades, os números mudam, e os textos não.
        {dados.diretriz && ` Casos conferidos pela diretriz ${dados.diretriz} do módulo.`}
      </RodapeFontes>

      {preparando?.meta && (
        <FormularioMeta
          pastaSigla={PASTA}
          contexto={{
            origem: 'MANUAL',
            indicadorNome: nomeDaInvestigacao(preparando),
            semPropostaIa: true,
            objetivo: preparando.meta.objetivo,
            resultados: preparando.meta.resultados,
          }}
          onFechar={() => setPreparando(null)}
        />
      )}
    </div>
  );
};
