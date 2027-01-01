import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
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
import type { OkrSalvoPasta } from '../../data/okrsLocalStore';
import { okrParaIa } from '../assistant/okrParaIa';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { CaminhoDoCaso } from '../modulos/CaminhoDoCaso';
import { LevarParaGestao } from '../modulos/LevarParaGestao';
import {
  PASTA_ARRECADACAO,
  numeroPrincipal,
  useMetaDoCaso,
  valorDoNumero,
} from './CasosEmGestao';
import { TITULO, TITULO_PAGINA } from '../prefeita/estilos';
import { AlertasJuridicos } from './AlertaJuridico';
import { AchadosDoCaso } from './AchadosDoCaso';
import { ComoFazemSecao } from './ComoFazem';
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
        <tr className="border-b border-slate-200 text-xs text-slate-600 text-right">
          <th className="py-2 pr-3 text-left font-medium">O que se vê</th>
          <th className="py-2 px-2 font-medium">{cidade}</th>
          <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
          <th className="py-2 px-2 font-medium">Posição</th>
          <th className="py-2 pl-2 font-medium">Com dado</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200 text-right text-slate-700">
        {caso.numeros.map((n) => (
          <tr key={`${n.nome}-${n.ano}`}>
            <th className="py-2 pr-3 text-left font-normal text-slate-900">
              {n.nome} <span className="text-xs text-slate-600">({n.ano})</span>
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
    <h3 className="text-base font-bold text-slate-900">
      {dados.servicos.length} serviços na lista a rever
    </h3>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
      Entram os serviços com alíquota pelo menos {dados.distancia_minima.toLocaleString('pt-BR')}{' '}
      pontos abaixo da cidade do meio do país, abaixo também do estado e das cidades do mesmo porte, e sem
      mudança desde 2017. É uma triagem: estar na lista não quer dizer que a alíquota deva subir.
    </p>
    <div className="mt-3 overflow-x-auto coluna-fixa">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-600 text-right">
            <th className="py-2 pr-3 text-left font-medium">Serviço</th>
            <th className="py-2 px-2 font-medium">{cidade}</th>
            <th className="py-2 px-2 font-medium">Mesmo porte ({dados.cidades_grupo})</th>
            <th className="py-2 px-2 font-medium">Santa Catarina ({dados.cidades_estado})</th>
            <th className="py-2 pl-2 font-medium">
              Brasil ({dados.cidades_pais.toLocaleString('pt-BR')})
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-right text-slate-700">
          {dados.servicos.map((s) => (
            <tr key={s.codigo}>
              <th className="py-2 pr-3 text-left font-normal text-slate-900">
                {s.codigo} {s.nome}
                {s.pago_no_local && (
                  <span className="block text-xs text-slate-600">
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
      <h3 className="text-base font-bold text-slate-900">Até onde dá para afirmar</h3>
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
    <h3 className="text-base font-bold text-slate-900">Empresas do Simples Nacional</h3>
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
            <tr className="border-b border-slate-200 text-xs text-slate-600 text-right">
              <th className="py-2 pr-3 text-left font-medium">Por habitante, em {dados.ano}</th>
              <th className="py-2 px-2 font-medium">Repasse do Simples</th>
              <th className="py-2 pl-2 font-medium">ISS total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-right text-slate-700">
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
      <h3 className="text-base font-bold text-slate-900">Pergunte à IA sobre este caso</h3>
      <div aria-live="polite" className="space-y-3">
        {trocas.map((t, i) => (
          <div key={i} className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-sm font-medium text-slate-900">{t.pergunta}</p>
            <p className="mt-1.5 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {t.resposta.replace(/\*\*/g, '')}
            </p>
            <p className="mt-2 text-xs text-slate-600">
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
    <h3 className="text-base font-bold text-slate-900">Cidades em estudo para o ISS</h3>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{dados.aviso}</p>
    <div className="mt-2 overflow-x-auto coluna-fixa">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-600 text-right">
            <th className="py-2 pr-3 text-left font-medium">Por habitante, em {dados.ano}</th>
            <th className={CABECALHO_ESTUDO}>ISS total</th>
            <th className={CABECALHO_ESTUDO}>Sem multa, juros e dívida</th>
            <th className="py-2 pl-2 text-left font-medium">
              Percebe quem para de emitir nota? (2024)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-right text-slate-700">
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
    <h3 className="text-base font-bold text-slate-900">O que há em documento</h3>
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

/** Cada fonte conta uma coisa. A tabela não soma nem subtrai. */
const ContagensDeImoveis: React.FC<{
  contagens: NonNullable<CasoArrecadacao['contagens']>;
  cidade: string;
}> = ({ contagens, cidade }) => (
  <div>
    <h3 className="text-base font-bold text-slate-900">Quantos imóveis tem {cidade}?</h3>
    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
      Depende do que se conta. As datas e as definições mudam, e a diferença entre dois números não é
      imóvel escondido. Nenhum deles diz quantos imóveis pagaram.
    </p>
    <div className="mt-2 overflow-x-auto coluna-fixa">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-600 text-left">
            <th className="py-2 pr-3 font-medium">O que foi contado</th>
            <th className="py-2 px-2 font-medium text-right">Total</th>
            <th className="py-2 px-2 font-medium">Data</th>
            <th className="py-2 pl-2 font-medium">Cuidado e fonte</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-slate-700">
          {contagens.map((c) => (
            <tr key={c.nome} className="align-top">
              <th className="py-2 pr-3 text-left font-normal text-slate-900">{c.nome}</th>
              <td className="py-2 px-2 text-right font-semibold text-slate-900 tabular-nums">
                {c.valor.toLocaleString('pt-BR')}
              </td>
              <td className="py-2 px-2 whitespace-nowrap">{dataBr(c.data)}</td>
              <td className="py-2 pl-2 min-w-52">
                {c.nota}{' '}
                <a href={c.url} target="_blank" rel="noreferrer" className="text-xs text-teal-800 underline">
                  {c.fonte}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/** Página de um caso: o que se vê, o que fazer agora e a passagem para Gestão; depois, o estudo. */
const Caso: React.FC<{
  caso: CasoArrecadacao;
  dados: Investigacoes;
  filtros: FiltrosArrecadacao;
}> = ({ caso, dados, filtros }) => {
  const { cidade, cidades_em_estudo: estudo, aliquotas_a_rever: aRever } = dados;
  const simples = dados.simples_nacional ?? null;
  const meta = useMetaDoCaso()(caso);
  const pai = dados.casos.find((c) => c.id === caso.parte_de);
  const linhas = agruparCasos(dados.casos).find((g) => g.caso.id === caso.id)?.linhas ?? [];
  const confirmada = caso.situacao === 'causa_confirmada';
  // No caso do ISS, estes documentos já estão em "Como as cidades fazem".
  const documentos = (caso.praticas_documentadas ?? []).filter(
    (p) => caso.id !== 'iss' || !p.funcoes?.length
  );
  const concluido = confirmada || caso.situacao === 'descartado';
  return (
    <article className="space-y-5">
      <header>
        <VoltarParaCasos />
        <h1 className={TITULO_PAGINA}>{caso.titulo}</h1>
        <p className="mt-1 text-base text-slate-700">{caso.pergunta}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
          <Etiqueta situacao={caso.situacao} />
          {caso.cp01 && FINALIDADES[caso.cp01.finalidade]}
          {caso.codigo && <span>{caso.codigo}</span>}
        </p>
        {pai && (
          <p className="mt-2 text-sm text-slate-600">
            Faz parte de{' '}
            <LinkInterno
              para={{ secao: 'arrecadacao', caso: pai.id }}
              className="font-medium text-teal-800 underline"
            >
              {pai.titulo}
            </LinkInterno>
            . Os resultados não se somam.
          </p>
        )}
      </header>

      {/* Caso encerrado sem meta não segue para Gestão. */}
      {(caso.situacao !== 'descartado' || meta) && (
        <CaminhoDoCaso modulo="arrecadacao" etapa={1} />
      )}

      <section className={`${CARTAO} space-y-4`}>
        <p className="text-lg font-bold text-slate-900">{numeroPrincipal(caso)}.</p>
        <div>
          <h2 className="text-base font-bold text-slate-900">Próximo passo</h2>
          <p className="mt-1 text-base text-slate-700">{caso.proximo_passo}</p>
        </div>
        {caso.meta && (
          <div className="border-t border-slate-200 pt-4">
            <LevarParaGestao
              modulo="arrecadacao"
              caso={caso}
              pastaSigla={PASTA_ARRECADACAO}
              proximoPasso={caso.proximo_passo}
              textos={caso.meta}
            />
          </div>
        )}
      </section>

      {caso.id === 'iptu' && <AlertasJuridicos alertas={dados.alertas ?? []} />}

      <section className={`${CARTAO} space-y-7`} aria-label="O estudo">
      <AchadosDoCaso caso={caso} ocultos={Boolean(dados.achados_ocultos)} />
      {(!pai || !caso.sinal) && <Numeros caso={caso} cidade={cidade.nome} />}
      {caso.contagens && <ContagensDeImoveis contagens={caso.contagens} cidade={cidade.nome} />}
      {linhas.length > 0 && (
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Perguntas sobre o trabalho da Prefeitura
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            São hipóteses do que pode explicar o caso. Cada uma pode ser confirmada ou descartada
            sozinha.
          </p>
          <ul className="mt-2 divide-y divide-slate-200">
            {linhas.map((linha) => (
              <li key={linha.id} className="space-y-1 py-3">
                <LinkInterno
                  para={{ secao: 'arrecadacao', caso: linha.id }}
                  className="font-medium text-teal-800 underline"
                >
                  {linha.titulo}
                </LinkInterno>{' '}
                <Etiqueta situacao={linha.situacao} />
                <p className="text-sm text-slate-700">{linha.pergunta}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {caso.id === 'iss' && <LeiturasDoCaso filtros={filtros} />}
      {caso.id === 'iss' && estudo && <CidadesEmEstudo dados={estudo} />}
      {caso.id === 'iss' && <ComoFazemSecao filtros={filtros} />}
      {caso.praticas_declaradas?.map((p) => (
        <RespostaDeclarada
          key={p.codigo}
          pergunta={p}
          cidade={cidade.nome}
          ano={dados.ano_das_respostas ?? 2024}
          nomes={dados.nomes ?? {}}
        />
      ))}
      {documentos.length > 0 && <PraticasComDocumento praticas={documentos} />}
      {caso.id === 'aliquotas' && aRever && <TabelaARever dados={aRever} cidade={cidade.nome} />}
      {caso.id === 'iss' && simples && (
        <TabelaSimples dados={simples} codigoIbge={cidade.codigo_ibge} />
      )}

      <div>
        <h3 className="text-base font-bold text-slate-900">
          {concluido && caso.achados?.length
            ? 'O que se supunha antes do achado da equipe'
            : 'O que pode explicar'}
        </h3>
        <ul className="mt-2 space-y-2.5">
          {caso.explicacoes.map((e) => (
            <li key={e.texto} className="text-sm text-slate-700 leading-relaxed">
              <strong className="font-medium text-slate-900">
                {e.apoio === 'tem_indicio' ? 'Há indício: ' : 'Ainda sem dado: '}
              </strong>
              {e.texto}{' '}
              {e.finalidade === 'P2' && (
                <span className="text-xs text-slate-600">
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
          <h3 className="text-base font-bold text-slate-900">O que falta saber</h3>
          <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-slate-700">
            {caso.falta.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {caso.caminhos.length > 0 && caso.situacao !== 'descartado' && (
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Caminhos possíveis{!confirmada && ', se a causa se confirmar'}
          </h3>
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
                  <span className="text-xs text-slate-600">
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
      </section>
    </article>
  );
};

const VoltarParaCasos: React.FC = () => (
  <LinkInterno
    para={{ secao: 'arrecadacao', aba: 'oportunidades' }}
    className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"
  >
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    Oportunidades
  </LinkInterno>
);

export const InvestigacoesArrecadacao: React.FC<{
  filtros: FiltrosArrecadacao;
  /** Caso aberto na própria página. Sem ele, é a lista. */
  casoId: string | null;
}> = ({ filtros, casoId }) => {
  const { dados, carregando } = useArrecadacao<Investigacoes>('investigacoes', filtros);
  const metaDoCaso = useMetaDoCaso();

  if (!dados) return <SemResposta carregando={carregando} />;
  const { cidade, casos } = dados;

  if (casos.length === 0) {
    return (
      <p className={`${CARTAO} text-sm text-slate-700`}>
        As investigações foram escritas só para Joinville. Não há casos para {cidade.nome}.
      </p>
    );
  }

  const caso = casos.find((c) => c.id === casoId);
  if (casoId && !caso) {
    return (
      <div>
        <VoltarParaCasos />
        <p className={`${CARTAO} text-sm text-slate-700`}>Este caso não existe ou saiu da lista.</p>
      </div>
    );
  }

  return (
    <div className={`space-y-4 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      {caso ? (
        <Caso key={caso.id} caso={caso} dados={dados} filtros={filtros} />
      ) : (
        <section className={CARTAO}>
            <h2 className={TITULO}>Onde {cidade.nome} pode melhorar</h2>
            <p className="mt-1 text-sm text-slate-700">
              Cada caso junta o que os dados públicos mostram, o que pode explicar e o que falta saber. O
              foco é processo, gestão, treinamento e ferramenta; mudar a regra do imposto é estudo complementar.
              A diferença para a cidade do meio não é dinheiro garantido.
            </p>
            <MatrizOportunidades dados={dados} metaDoCaso={metaDoCaso} />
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
      )}

      <RodapeFontes fontes={dados.fontes}>
        Textos escritos em {dataBr(dados.escrito_em)} para a comparação com cidades de 500 mil a 1 milhão
        de habitantes. Se você mudar as cidades, os números mudam, e os textos não.
        {dados.diretriz && ` Casos conferidos pela diretriz ${dados.diretriz} do módulo.`}
      </RodapeFontes>
    </div>
  );
};
