import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { enviarPerguntaAssistente } from '../../services/api';
import {
  useArrecadacao,
  type AliquotasARever,
  type CasoArrecadacao,
  type CondicoesIguais,
  type ContratoCp01,
  type FiltrosArrecadacao,
  type Investigacoes,
  type PraticaDocumentada,
  type SimplesNacional,
  type SituacaoCaso,
} from '../../services/arrecadacaoApi';
import { fimDoCicloPadrao, type OkrSalvoPasta } from '../../data/okrsLocalStore';
import { okrParaIa } from '../assistant/okrParaIa';
import { useEstadoMetas } from '../metas/AcessoMetas';
import { FormularioMeta } from '../metas/FormularioMeta';
import { andamentoDaMeta } from '../metas/andamentoDaMeta';
import {
  PASTA_ARRECADACAO,
  nomeDaMeta,
  useMetaDoCaso,
  valorDoNumero,
} from './CasosEmGestao';
import { AchadosDoCaso } from './AchadosDoCaso';
import { LeiturasDoIss } from './LeiturasDoIss';
import { MatrizOportunidades, agruparCasos } from './MatrizOportunidades';
import { RespostaDeclarada } from './RespostaDeclarada';
import {
  CARTAO,
  Etiqueta,
  RodapeFontes,
  SITUACOES,
  SemResposta,
  dataBr,
  moeda,
  percentual,
  posicaoTexto,
} from './comuns';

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

const Numeros: React.FC<{ caso: CasoArrecadacao; cidade: string }> = ({ caso, cidade }) => (
  <div className="overflow-x-auto coluna-fixa">
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
          <th className="py-2 pr-3 text-left font-medium">O que se vê</th>
          <th className="py-2 px-2 font-medium">{cidade}</th>
          <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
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
      pontos abaixo da cidade do meio do país, abaixo também do estado e das cidades do mesmo porte, e sem
      mudança desde 2017. É uma triagem: estar na lista não quer dizer que a alíquota deva subir.
    </p>
    <div className="mt-3 overflow-x-auto coluna-fixa">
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
      Cidade do meio, pelo que as cidades informaram ao cadastro nacional em {dataBr(dados.data_do_cadastro)},
      sem as que repetem a mesma alíquota em quase todos os serviços.
    </p>
  </div>
);

/** O contrato da CP-01 em palavras simples: o que falta e por que ainda não dá para concluir. */
const Certeza: React.FC<{
  cp01: ContratoCp01;
  confirmada: boolean;
  refuta?: string;
  medida?: string;
}> = ({ cp01, confirmada, refuta, medida }) => {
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
    ['Quando retomar o caso', confirmada ? null : cp01.gatilho],
    ['Seria descartado se', confirmada ? null : refuta],
    ['Como acompanhar', medida],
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

/** Repasse do Simples ao lado do ISS total, cidade por cidade. */
const TabelaSimples: React.FC<{ dados: SimplesNacional; codigoIbge: string }> = ({
  dados,
  codigoIbge,
}) => (
  <div>
    <h4 className="text-sm font-semibold text-slate-900">Empresas do Simples Nacional</h4>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
      No Simples, uma tabela do país define quanto a empresa paga, e não a lei da cidade. Por isso,
      é a comparação mais próxima de regra igual que há hoje.
    </p>
    <ul className="mt-2 list-disc pl-5 space-y-1 text-xs text-slate-600 leading-relaxed">
      {dados.limites.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
    <details className="mt-3 text-sm text-slate-700">
      <summary className="cursor-pointer text-teal-800">
        Ver as {dados.cidades.length} cidades com dado
        {dados.N !== undefined && dados.N !== dados.cidades.length && `, de ${dados.N}`}
      </summary>
      <div className="mt-2 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-3 text-left font-medium">Por habitante, em {dados.ano}</th>
              <th className="py-2 px-2 font-medium">Repasse do Simples</th>
              <th className="py-2 pl-2 font-medium">ISS total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {dados.cidades.map((c) => {
              const destaque = c.codigo_ibge === codigoIbge ? 'font-semibold text-slate-900' : '';
              return (
                <tr key={c.codigo_ibge}>
                  <th className={`py-2 pr-3 text-left font-normal ${destaque}`}>
                    {c.nome} ({c.uf})
                  </th>
                  <td className={`py-2 px-2 whitespace-nowrap ${destaque}`}>
                    {moeda(c.repasse_por_habitante)}
                  </td>
                  <td className={`py-2 pl-2 whitespace-nowrap ${destaque}`}>
                    {moeda(c.iss_por_habitante)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  </div>
);

interface TrocaComIa {
  pergunta: string;
  resposta: string;
  diretriz: string | null;
}

/** A IA fala do caso com o mesmo material da tela. Ela não muda a situação nem cria meta. */
const PerguntaAIa: React.FC<{
  caso: CasoArrecadacao;
  codigoIbge: string;
  meta: OkrSalvoPasta | null;
}> = ({ caso, codigoIbge, meta }) => {
  const [trocas, setTrocas] = useState<TrocaComIa[]>([]);
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<'parada' | 'buscando' | 'falhou'>('parada');
  const buscando = estado === 'buscando';

  const perguntar = async (rotulo: string, pergunta: string) => {
    setEstado('buscando');
    try {
      const resposta = await enviarPerguntaAssistente({
        cidade_ibge: codigoIbge,
        pasta_sigla: PASTA_ARRECADACAO,
        pergunta,
        okrs_contexto: meta ? [okrParaIa(meta)] : undefined,
        historico: trocas.slice(-3).map(({ pergunta, resposta }) => ({ pergunta, resposta })),
      });
      // Sem a IA, o servidor devolve um resumo que não fala deste caso.
      if (resposta.modo !== 'LLM') throw new Error('sem IA');
      setTrocas((antes) => [
        ...antes,
        { pergunta: rotulo, resposta: resposta.resposta, diretriz: resposta.diretriz ?? null },
      ]);
      setTexto('');
      setEstado('parada');
    } catch {
      setEstado('falhou');
    }
  };

  const enviar = (evento: React.FormEvent) => {
    evento.preventDefault();
    const pergunta = texto.trim();
    if (pergunta.length < 3 || buscando) return;
    void perguntar(pergunta, `Sobre a investigação "${caso.titulo}": ${pergunta}`);
  };

  return (
    <div>
      <h4 className="text-sm font-semibold text-slate-900">Pergunte à IA sobre este caso</h4>
      <div aria-live="polite" className="space-y-3">
        {trocas.map((t, i) => (
          <div key={i} className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-sm font-medium text-slate-900">{t.pergunta}</p>
            <p className="mt-1.5 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {t.resposta.replace(/\*\*/g, '')}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Escrito pela IA. Ela não decide nem muda o caso.
              {t.diretriz && ` Recebeu a diretriz ${t.diretriz} do módulo.`}
            </p>
          </div>
        ))}
        {estado === 'falhou' && (
          <p className="mt-3 text-xs text-amber-800">
            A IA não respondeu agora. O caso acima continua valendo sem ela.
          </p>
        )}
      </div>
      <form onSubmit={enviar} className="mt-3 flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={500}
          aria-label="Sua pergunta sobre este caso"
          placeholder="Escreva a sua pergunta"
          className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
        />
        <button
          type="submit"
          disabled={buscando || texto.trim().length < 3}
          className="px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {buscando ? 'A IA está lendo o caso...' : 'Perguntar'}
        </button>
      </form>
      {trocas.length === 0 && (
        <button
          type="button"
          disabled={buscando}
          onClick={() =>
            void perguntar(
              'Explique este caso em palavras simples',
              `Explique em palavras simples a investigação "${caso.titulo}": o que se vê, o que tem indício, o que ainda não tem dado e o que fazer agora para saber mais.`
            )
          }
          className="mt-2 text-xs text-teal-800 underline disabled:opacity-60"
        >
          Ou peça uma explicação do caso
        </button>
      )}
    </div>
  );
};

const CABECALHO_ESTUDO = 'py-2 px-2 font-medium';

/** Receita e resposta declarada das cidades que a pesquisa estuda. Sem posição entre elas. */
const CidadesEmEstudo: React.FC<{
  dados: NonNullable<Investigacoes['cidades_em_estudo']>;
}> = ({ dados }) => (
  <div>
    <h4 className="text-sm font-semibold text-slate-900">Cidades em estudo para o ISS</h4>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{dados.aviso}</p>
    <div className="mt-2 overflow-x-auto coluna-fixa">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
            <th className="py-2 pr-3 text-left font-medium">Por habitante, em {dados.ano}</th>
            <th className={CABECALHO_ESTUDO}>ISS total</th>
            <th className={CABECALHO_ESTUDO}>Sem multa, juros e dívida</th>
            <th className="py-2 pl-2 text-left font-medium">
              Percebe quem para de emitir nota? (2024)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-right text-slate-700">
          {dados.cidades.map((c) => (
            <tr key={c.codigo_ibge}>
              <th className="py-2 pr-3 text-left font-normal text-slate-900">
                {c.nome} ({c.uf})
              </th>
              <td className="py-2 px-2 whitespace-nowrap">{moeda(c.iss_por_habitante)}</td>
              <td className="py-2 px-2 whitespace-nowrap">{moeda(c.principal_por_habitante)}</td>
              <td className="py-2 pl-2 text-left">{c.rotina_de_queda ?? 'Sem resposta'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/** Práticas com documento: o tipo e o limite vêm junto, porque plano e norma não provam resultado. */
const PraticasComDocumento: React.FC<{ praticas: PraticaDocumentada[] }> = ({ praticas }) => (
  <div>
    <h4 className="text-sm font-semibold text-slate-900">O que há em documento</h4>
    <ul className="mt-2 space-y-3">
      {praticas.map((p) => (
        <li key={p.id} className="text-sm text-slate-700 leading-relaxed">
          <strong className="font-medium text-slate-900">
            {p.cidade.nome}, {p.tipo.toLowerCase()}
            {p.data && ` (${dataBr(p.data)})`}:
          </strong>{' '}
          {p.texto}{' '}
          <a href={p.url} target="_blank" rel="noreferrer" className="text-xs text-teal-800 underline">
            Ver documento
          </a>
          <span className="block text-xs text-slate-600">
            {p.limite}
            {!p.conferido_na_fonte && ' Citado pela pesquisa; ainda não conferido no original.'}
          </span>
        </li>
      ))}
    </ul>
  </div>
);

const LeiturasDoCaso: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const { dados } = useArrecadacao<CondicoesIguais>('condicoes-iguais', filtros);
  return dados && <LeiturasDoIss dados={dados} />;
};

const Caso: React.FC<{
  caso: CasoArrecadacao;
  cidade: Investigacoes['cidade'];
  aRever: AliquotasARever | null;
  simples: SimplesNacional | null;
  aberto: boolean;
  onAlternar: () => void;
  meta: OkrSalvoPasta | null;
  onAbrirMetas: () => void;
  podeCriar: boolean;
  achadosOcultos: boolean;
  onPrepararMeta: () => void;
  filtros: FiltrosArrecadacao;
  estudo: Investigacoes['cidades_em_estudo'];
  anoDasRespostas: number;
  nomes: Record<string, string>;
  /** Nome do caso de que este é uma linha de investigação. */
  dentroDe: string | null;
  /** As linhas de investigação deste caso. */
  children?: React.ReactNode;
}> = ({
  caso,
  cidade,
  aRever,
  simples,
  aberto,
  onAlternar,
  meta,
  onAbrirMetas,
  podeCriar,
  achadosOcultos,
  onPrepararMeta,
  filtros,
  estudo,
  anoDasRespostas,
  nomes,
  dentroDe,
  children,
}) => {
  const confirmada = caso.situacao === 'causa_confirmada';
  const concluido = confirmada || caso.situacao === 'descartado';
  const metaDaEtapa = meta?.indicadorOrigem === nomeDaMeta(caso);
  return (
    <section id={`caso-${caso.id}`} className={`${CARTAO} scroll-mt-20`}>
      <button
        type="button"
        aria-expanded={aberto}
        onClick={onAlternar}
        className="w-full flex items-start justify-between gap-4 text-left"
      >
        <span className="space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Etiqueta situacao={caso.situacao} />
            {caso.cp01 && (
              <span className="text-xs text-slate-600">{FINALIDADES[caso.cp01.finalidade]}</span>
            )}
            {caso.codigo && <span className="text-xs text-slate-500">{caso.codigo}</span>}
          </span>
          <span className="block text-base font-semibold text-slate-900">{caso.titulo}</span>
          <span className="block text-sm text-slate-700">{caso.pergunta}</span>
          {dentroDe && (
            <span className="block text-xs text-slate-500">
              Faz parte de "{dentroDe}". Os resultados não se somam.
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-5 h-5 mt-1 shrink-0 text-slate-500 transition-transform ${aberto ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {aberto && (
        <div className="mt-5 space-y-6 border-t border-slate-200 pt-5">
          <AchadosDoCaso caso={caso} ocultos={achadosOcultos} />
          {caso.sinal && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">O que já se sabe</h4>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">{caso.sinal}</p>
            </div>
          )}
          {!dentroDe && <Numeros caso={caso} cidade={cidade.nome} />}
          {children && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Perguntas sobre o trabalho da Prefeitura
              </h4>
              <p className="mt-1 text-xs text-slate-600">
                São hipóteses do que pode explicar o caso. Cada uma pode ser confirmada ou descartada
                sozinha.
              </p>
              <div className="mt-3 space-y-3">{children}</div>
            </div>
          )}
          {caso.id === 'iss' && <LeiturasDoCaso filtros={filtros} />}
          {caso.id === 'iss' && estudo && <CidadesEmEstudo dados={estudo} />}
          {caso.praticas_declaradas?.map((p) => (
            <RespostaDeclarada
              key={p.codigo}
              pergunta={p}
              cidade={cidade.nome}
              ano={anoDasRespostas}
              nomes={nomes}
            />
          ))}
          {Boolean(caso.praticas_documentadas?.length) && (
            <PraticasComDocumento praticas={caso.praticas_documentadas ?? []} />
          )}
          {caso.id === 'aliquotas' && aRever && <TabelaARever dados={aRever} cidade={cidade.nome} />}
          {caso.id === 'iss' && simples && (
            <TabelaSimples dados={simples} codigoIbge={cidade.codigo_ibge} />
          )}

          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              {concluido && caso.achados?.length
                ? 'O que se supunha antes do achado da equipe'
                : 'O que pode explicar'}
            </h4>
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

          {caso.cp01 && (
            <Certeza
              cp01={caso.cp01}
              confirmada={confirmada}
              refuta={caso.refuta}
              medida={caso.medida}
            />
          )}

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

          {caso.caminhos.length > 0 && caso.situacao !== 'descartado' && (
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Caminhos possíveis{!confirmada && ', se a causa se confirmar'}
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

          <PerguntaAIa caso={caso} codigoIbge={cidade.codigo_ibge} meta={meta} />

          {caso.meta && (
            <div className="border-t border-slate-200 pt-4">
              {meta && (
                <div className="mb-4 space-y-1 text-sm text-slate-700 last:mb-0">
                  <p>
                    {metaDaEtapa ? 'Este caso já é' : 'A investigação deste caso foi'} uma meta da
                    Pasta {meta.pastaSigla}: <strong>{meta.objetivo}</strong>
                  </p>
                  <p className="text-xs text-slate-600">{andamentoDaMeta(meta)}.</p>
                  <button
                    type="button"
                    onClick={onAbrirMetas}
                    className="font-semibold text-teal-800 underline"
                  >
                    Abrir em Pastas e metas
                  </button>
                </div>
              )}
              {caso.situacao === 'descartado' ? (
                <p className="text-xs text-slate-500">
                  Caso descartado: não há o que investigar em uma meta nova.
                </p>
              ) : metaDaEtapa ? null : podeCriar ? (
                <>
                  <button
                    type="button"
                    onClick={onPrepararMeta}
                    className="px-3.5 py-2 text-sm font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800"
                  >
                    {confirmada ? 'Preparar meta de melhoria' : 'Preparar meta de investigação'}
                  </button>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Abre o formulário de Gestão com o próximo passo como ação.{' '}
                    {confirmada && 'O objetivo e os resultados são vocês que escrevem. '}
                    Nada é gravado até você confirmar.
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  Para criar a meta deste caso, libere a edição em Pastas e metas.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export const InvestigacoesArrecadacao: React.FC<{
  filtros: FiltrosArrecadacao;
  /** Caso que já abre, quando a pessoa vem de uma tela de Gestão. */
  casoInicial: string | null;
  onAbrirMetas: (pastaSigla: string) => void;
}> = ({ filtros, casoInicial, onAbrirMetas }) => {
  const { dados, carregando } = useArrecadacao<Investigacoes>('investigacoes', filtros);
  const { podeEditar } = useEstadoMetas();
  const metaDoCaso = useMetaDoCaso();
  const [preparando, setPreparando] = useState<CasoArrecadacao | null>(null);
  const [abertos, setAbertos] = useState<string[]>(() => (casoInicial ? [casoInicial] : []));

  const [destino, setDestino] = useState(casoInicial);

  // Uma linha de investigação só existe na tela com o caso dela aberto.
  const abrir = (id: string) => {
    const grupo = agruparCasos(dados?.casos ?? []).find((g) => g.linhas.some((l) => l.id === id));
    setAbertos((antes) => [...new Set([...antes, id, ...(grupo ? [grupo.caso.id] : [])])]);
    setDestino(id);
  };

  // Os dados e o caso aberto chegam à tela depois do clique.
  const carregou = dados !== null;
  useEffect(() => {
    if (!carregou || !destino) return;
    if (!document.getElementById(`caso-${destino}`)) abrir(destino);
    else {
      document.getElementById(`caso-${destino}`)?.scrollIntoView({ block: 'start' });
      setDestino(null);
    }
  }, [carregou, destino, abertos]);

  if (!dados) return <SemResposta carregando={carregando} />;
  const { cidade, casos } = dados;

  if (casos.length === 0) {
    return (
      <p className={`${CARTAO} text-sm text-slate-700`}>
        As investigações foram escritas só para Joinville. Não há casos para {cidade.nome}.
      </p>
    );
  }

  const propsDoCaso = (caso: CasoArrecadacao) => ({
    caso,
    cidade,
    filtros,
    aRever: dados.aliquotas_a_rever,
    simples: dados.simples_nacional ?? null,
    estudo: dados.cidades_em_estudo,
    anoDasRespostas: dados.ano_das_respostas ?? 2024,
    nomes: dados.nomes ?? {},
    dentroDe: casos.find((c) => c.id === caso.parte_de)?.titulo ?? null,
    aberto: abertos.includes(caso.id),
    onAlternar: () =>
      setAbertos((antes) =>
        antes.includes(caso.id) ? antes.filter((id) => id !== caso.id) : [...antes, caso.id]
      ),
    meta: metaDoCaso(caso),
    onAbrirMetas: () => onAbrirMetas(metaDoCaso(caso)?.pastaSigla ?? PASTA_ARRECADACAO),
    podeCriar: podeEditar,
    achadosOcultos: Boolean(dados.achados_ocultos),
    onPrepararMeta: () => setPreparando(caso),
  });

  return (
    <div className={`space-y-4 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">Onde {cidade.nome} pode melhorar</h2>
        <p className="mt-1 text-sm text-slate-700">
          Cada caso junta o que os dados públicos mostram, o que pode explicar e o que falta saber. O
          foco é processo, gestão, treinamento e ferramenta; mudar a regra do imposto é estudo complementar.
          A diferença para a cidade do meio não é dinheiro garantido.
        </p>
        <MatrizOportunidades dados={dados} metaDoCaso={metaDoCaso} onAbrir={abrir} />
        <details className="mt-4 text-xs text-slate-600">
          <summary className="cursor-pointer">O que quer dizer cada situação</summary>
          <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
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
        </details>
      </section>

      {agruparCasos(casos).map(({ caso, linhas }) => (
        <Caso key={caso.id} {...propsDoCaso(caso)}>
          {linhas.length > 0 &&
            linhas.map((linha) => <Caso key={linha.id} {...propsDoCaso(linha)} />)}
        </Caso>
      ))}

      <RodapeFontes fontes={dados.fontes}>
        Textos escritos em {dataBr(dados.escrito_em)} para a comparação com cidades de 500 mil a 1 milhão
        de habitantes. Se você mudar as cidades, os números mudam, e os textos não.
        {dados.diretriz && ` Casos conferidos pela diretriz ${dados.diretriz} do módulo.`}
      </RodapeFontes>

      {preparando?.meta && (
        <FormularioMeta
          pastaSigla={PASTA_ARRECADACAO}
          contexto={{
            origem: 'MANUAL',
            indicadorNome: nomeDaMeta(preparando),
            semPropostaIa: true,
            // Os textos do arquivo são de investigação: com a causa confirmada, não servem mais.
            ...(preparando.situacao === 'causa_confirmada' ? {} : preparando.meta),
            planoAcao: [{ acao: preparando.proximo_passo, fontes: [] }],
            // Sem prazo, a meta nunca apareceria como vencida para a prefeita.
            prazo: fimDoCicloPadrao(),
          }}
          onFechar={() => setPreparando(null)}
        />
      )}
    </div>
  );
};
