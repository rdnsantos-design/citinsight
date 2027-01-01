import React, { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { SinalSituacao } from '../components/caminho/SinalSituacao';
import { Comparacoes, OutrasEmResumo, Perguntas, Prazo } from '../components/cidadao/ligacoes';
import { PainelObservados } from '../components/cidadao/PainelObservados';
import { SoJoinville } from '../components/cidadao/SoJoinville';
import { BOTAO, CARTAO, LINK, SIGLA, TITULO, TITULO_PAGINA } from '../components/prefeita/estilos';
import { formatarDia } from '../data/cobrancasStore';
import {
  CARTA_LIDA_EM,
  FICHAS,
  LIGACOES,
  NOME_PRAZO,
  RESUMO_POR_TEMA,
  contarPrazo,
  enderecoDaFicha,
  ligacaoDe,
  temComparacao,
  type Ficha,
  type Ligacao,
  type SituacaoPrazo,
} from '../data/cartaServicos';
import { AVISOS } from '../data/jornadasServicos';
import {
  GRUPO_DA_ROTA,
  NOME_LEITURA,
  OBSERVADOS,
  observadoPorId,
  type Leitura,
} from '../data/servicosObservados';
import { LinkInterno } from '../navegacao/LinkInterno';
import type { AbaCidadao, GrupoNaRota } from '../navegacao/rotas';

const POR_VEZ = 20;
const CAMPO =
  'block w-full min-h-11 mt-1 px-3 text-sm font-normal bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700';
const COLUNAS =
  'grid gap-3 lg:gap-5 items-start lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]';

const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const parte = (n: number, total: number) => `${Math.round((n / total) * 100)}%`;

const Celula: React.FC<{ nome: string; children: React.ReactNode }> = ({ nome, children }) => (
  <div className="text-sm text-slate-800">
    <span className="mb-0.5 block text-xs text-slate-600 lg:sr-only">{nome}</span>
    {children}
  </div>
);

const LinhaLigada: React.FC<{ ligacao: Ligacao }> = ({ ligacao }) => {
  const { ficha, perguntas, assuntos, estudo } = ligacao;
  const [todas, setTodas] = useState(false);
  return (
    <li className={`${COLUNAS} border-t border-slate-200 px-5 py-4`}>
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          {ficha.nome} <span className={SIGLA}>{ficha.pastas[0]}</span>
        </h3>
        {estudo && (
          <LinkInterno
            para={{ secao: 'cidadao', servico: estudo }}
            className={`${LINK} inline-flex min-h-11 items-center lg:min-h-8`}
          >
            Ver o estudo<span className="sr-only">: {ficha.nome}</span>
          </LinkInterno>
        )}
      </div>
      <Celula nome="Tempo na Carta de Serviços">
        <Prazo ficha={ficha} />
      </Celula>
      <Celula nome="Pergunta da FEPESE">
        {perguntas.length > 0 ? (
          <>
            <Perguntas codigos={todas ? perguntas : perguntas.slice(0, 1)} />
            {!todas && perguntas.length > 1 && (
              <button
                type="button"
                onClick={() => setTodas(true)}
                aria-label={`Ver mais ${perguntas.length - 1} de ${ficha.nome}`}
                className={`${LINK} ml-8 min-h-11 lg:min-h-8`}
              >
                Ver mais {perguntas.length - 1}
              </button>
            )}
          </>
        ) : (
          <SinalSituacao situacao="SEM_OPERACIONAL" />
        )}
      </Celula>
      <Celula nome="Comparação entre cidades">
        {temComparacao(ligacao) ? (
          <div className="space-y-2">
            {assuntos.length > 0 && <Comparacoes assuntos={assuntos} />}
            <OutrasEmResumo {...ligacao.outras} />
          </div>
        ) : (
          <span className="text-slate-600">Sem comparação ainda</span>
        )}
      </Celula>
    </li>
  );
};

const NUMEROS = [
  { total: FICHAS.length, nome: 'Serviços na Carta', apoio: 'Sem os do Hospital São José' },
  {
    total: contarPrazo('NAO_INFORMA'),
    nome: 'Não informam o tempo',
    apoio: `${parte(contarPrazo('NAO_INFORMA'), FICHAS.length)} dos serviços`,
    alerta: true,
  },
  {
    total: LIGACOES.filter((l) => l.perguntas.length > 0).length,
    nome: 'Com pergunta da FEPESE',
    apoio: 'Ligação feita por nós, a confirmar',
  },
  {
    total: LIGACOES.filter(temComparacao).length,
    nome: 'Com comparação entre cidades',
    apoio: 'Índice ou dado oficial do mesmo assunto',
  },
];

// Primeiro os estudos; depois quem não informa o tempo.
const EM_ORDEM = [...LIGACOES].sort(
  (a, b) =>
    Number(b.estudo !== null) - Number(a.estudo !== null) ||
    Number(b.ficha.situacaoPrazo === 'NAO_INFORMA') - Number(a.ficha.situacaoPrazo === 'NAO_INFORMA') ||
    a.ficha.nome.localeCompare(b.ficha.nome, 'pt-BR')
);

const PRIMEIROS = 12;

const Indicadores: React.FC = () => {
  const [todos, setTodos] = useState(false);
  return (
  <div className="space-y-6">
    <header>
      <h1 className={TITULO_PAGINA}>O que tem indicador</h1>
      <p className="mt-1 max-w-3xl text-base text-slate-700">O que já dá para medir em cada serviço, e onde ainda não há número nenhum.</p>
    </header>

    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {NUMEROS.map(({ total, nome, apoio, alerta }) => (
        <li key={nome} className="rounded-xl border border-slate-200 bg-white p-4">
          <strong
            className={`block text-3xl font-bold tabular-nums ${alerta ? 'text-orange-800' : 'text-slate-900'}`}
          >
            {total}
          </strong>
          <span className="block text-sm font-semibold text-slate-900">{nome}</span>
          <span className="block text-sm text-slate-600">{apoio}</span>
        </li>
      ))}
    </ul>

    <section className={CARTAO} aria-labelledby="por-tema">
      <h2 id="por-tema" className={TITULO}>
        Tema por tema
      </h2>
      <p className="mt-0.5 text-sm text-slate-600">
        Do tema em que mais serviços deixam de informar o tempo ao que menos deixa. Um serviço pode
        estar em mais de um tema.
      </p>
      <table className="mt-3 w-full text-left text-sm tabular-nums text-slate-800">
        <thead className="text-xs text-slate-600">
          <tr>
            <th scope="col" className="py-2 pr-2 font-semibold">Tema</th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">Serviços</th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">Sem tempo</th>
            <th scope="col" className="hidden px-2 py-2 text-right font-semibold sm:table-cell">
              Com pergunta da FEPESE
            </th>
            <th scope="col" className="hidden py-2 pl-2 text-right font-semibold sm:table-cell">
              Com comparação
            </th>
          </tr>
        </thead>
        <tbody>
          {RESUMO_POR_TEMA.map((t) => (
            <tr key={t.tema} className="border-t border-slate-200">
              <th scope="row" className="py-2.5 pr-2 font-medium text-slate-900">{t.tema}</th>
              <td className="px-2 text-right">{t.servicos}</td>
              <td className="px-2 text-right">
                {t.semTempo} ({parte(t.semTempo, t.servicos)})
              </td>
              <td className="hidden px-2 text-right sm:table-cell">{t.comPergunta}</td>
              <td className="hidden pl-2 text-right sm:table-cell">{t.comComparacao}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>

    <section
      className="overflow-hidden rounded-xl novo:rounded-2xl border border-slate-200 bg-white"
      aria-labelledby="servico-por-servico"
    >
      <div className="p-5">
        <h2 id="servico-por-servico" className={TITULO}>
          Serviço por serviço
        </h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-600">
          Os {LIGACOES.length} serviços que já ligamos a uma pergunta da FEPESE, a um dado de
          outras cidades ou a um estudo. Os outros {FICHAS.length - LIGACOES.length} ainda não foram ligados a nada: estão
          no catálogo.
        </p>
      </div>
      <div
        aria-hidden="true"
        className={`hidden border-t border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 lg:grid ${COLUNAS}`}
      >
        <span>Serviço</span>
        <span>Tempo na Carta de Serviços</span>
        <span>Pergunta da FEPESE</span>
        <span>Comparação entre cidades</span>
      </div>
      <ul>
        {EM_ORDEM.slice(0, todos ? undefined : PRIMEIROS).map((l) => (
          <LinhaLigada key={l.ficha.id} ligacao={l} />
        ))}
      </ul>
      {!todos && (
        <div className="border-t border-slate-200 px-5 py-4">
          <button type="button" onClick={() => setTodos(true)} className={BOTAO}>
            Mostrar todos os {EM_ORDEM.length}
          </button>
        </div>
      )}
    </section>

    <PainelObservados />

    <div className="max-w-3xl space-y-1.5 text-sm text-slate-600">
      <p>
        <strong className="text-slate-900">O que ainda precisa ser confirmado.</strong> As ligações
        são hipóteses nossas, feitas pela leitura dos textos. Cada Pasta e a FEPESE precisam
        confirmar.
      </p>
      <p>
        “Pronto na FEPESE” quer dizer que o painel existe. Ainda não recebemos os números dele. A
        comparação entre cidades mostra o assunto do serviço, e não a qualidade do atendimento.
      </p>
      <p>
        Carta de Serviços lida em {formatarDia(CARTA_LIDA_EM)}. Em alguns serviços, como os de
        urgência, um tempo fixo pode não caber.
      </p>
    </div>
  </div>
  );
};

const TEMAS = [...new Set(FICHAS.flatMap((f) => f.temas))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
const PASTAS = [...new Set(FICHAS.flatMap((f) => f.pastas))].sort();
const TEXTO_DE_BUSCA = new Map(FICHAS.map((f) => [f.id, semAcento(`${f.nome} ${f.descricao}`)]));

const ItemCatalogo: React.FC<{ ficha: Ficha }> = ({ ficha }) => {
  const ligacao = ligacaoDe(ficha.id);
  const observado = observadoPorId(ficha.id);
  return (
    <li className="space-y-1.5 border-t border-slate-200 px-5 py-4">
      <h3 className="text-base font-semibold text-slate-900">
        {ficha.nome} <span className={SIGLA}>{ficha.pastas.join(', ')}</span>
      </h3>
      <p className="max-w-3xl text-sm text-slate-700">{ficha.descricao}</p>
      <p className="max-w-3xl text-sm text-slate-800">
        <span className="text-slate-600">Quanto tempo leva: </span>
        <Prazo ficha={ficha} />
      </p>
      {AVISOS[ficha.id] && (
        <p className="max-w-3xl text-sm font-semibold text-orange-800">{AVISOS[ficha.id]}</p>
      )}
      {observado && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-slate-800">
          <span>Em observação. {NOME_LEITURA[observado.leitura]}.</span>
          <LinkInterno
            para={{ secao: 'cidadao', ficha: ficha.id }}
            className={`${LINK} inline-flex min-h-11 items-center lg:min-h-8`}
          >
            Ver o que se sabe<span className="sr-only">: {ficha.nome}</span>
          </LinkInterno>
        </p>
      )}
      {ligacao && !observado && (
        <details className="text-sm text-slate-800">
          <summary className={`${LINK} min-h-11 cursor-pointer content-center lg:min-h-8`}>
            Ver o que mede este serviço
          </summary>
          <div className="mt-1 max-w-3xl space-y-3">
            {ligacao.perguntas.length > 0 ? (
              <Perguntas codigos={ligacao.perguntas} />
            ) : (
              <SinalSituacao situacao="SEM_OPERACIONAL" />
            )}
            {ligacao.assuntos.length > 0 && <Comparacoes assuntos={ligacao.assuntos} />}
            {ligacao.estudo && (
              <LinkInterno
                para={{ secao: 'cidadao', servico: ligacao.estudo }}
                className={`${LINK} inline-flex min-h-11 items-center`}
              >
                Ver o estudo
              </LinkInterno>
            )}
          </div>
        </details>
      )}
      <p className="flex flex-wrap items-center gap-x-3 text-xs text-slate-600">
        <span>{ficha.temas.join(', ')}</span>
        <span>
          {ficha.atualizada
            ? `Atualizada em ${formatarDia(ficha.atualizada)}`
            : 'Sem data de atualização válida'}
        </span>
        <a
          href={enderecoDaFicha(ficha)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-1 text-teal-800 underline lg:min-h-6"
        >
          Ver na Carta<span className="sr-only">: {ficha.nome}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </p>
    </li>
  );
};

const Filtro: React.FC<{
  nome: string;
  todos: string;
  valor: string;
  opcoes: [string, string][];
  onMudar: (valor: string) => void;
}> = ({ nome, todos, valor, opcoes, onMudar }) => (
  <label className="text-sm font-semibold text-slate-900">
    {nome}
    <select value={valor} onChange={(e) => onMudar(e.target.value)} className={CAMPO}>
      <option value="">{todos}</option>
      {opcoes.map(([id, texto]) => (
        <option key={id} value={id}>
          {texto}
        </option>
      ))}
    </select>
  </label>
);

const contar = (grupo: GrupoNaRota) => OBSERVADOS.filter((o) => noGrupo(o.id, grupo)).length;
function noGrupo(id: string, grupo: string): boolean {
  const observado = observadoPorId(id);
  if (!observado) return false;
  return grupo === 'todos' || observado.grupo === GRUPO_DA_ROTA[grupo as keyof typeof GRUPO_DA_ROTA];
}
const OBSERVACAO: [GrupoNaRota, string][] = [
  ['todos', `Os ${contar('todos')} em observação`],
  ['nucleo', `Núcleo (${contar('nucleo')})`],
  ['aprofundados', `Aprofundados (${contar('aprofundados')})`],
  ['selecionados', `Selecionados (${contar('selecionados')})`],
];
/** Páginas que a Carta tem, mas fora do formato de ficha: não entram no catálogo. */
const FORA_DO_CATALOGO = OBSERVADOS.filter((o) => o.nome);

const Catalogo: React.FC<{ grupoInicial?: GrupoNaRota }> = ({ grupoInicial = '' }) => {
  const [busca, setBusca] = useState('');
  const [tema, setTema] = useState('');
  const [pasta, setPasta] = useState('');
  const [prazo, setPrazo] = useState('');
  const [grupo, setGrupo] = useState<string>(grupoInicial);
  const [leitura, setLeitura] = useState('');
  const [mostrar, setMostrar] = useState(POR_VEZ);

  const mudar = (guardar: (valor: string) => void) => (valor: string) => {
    guardar(valor);
    setMostrar(POR_VEZ);
  };
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  const lista = FICHAS.filter(
    (f) =>
      (!tema || f.temas.includes(tema)) &&
      (!pasta || f.pastas.includes(pasta)) &&
      (!prazo || f.situacaoPrazo === prazo) &&
      (!grupo || noGrupo(f.id, grupo)) &&
      (!leitura || observadoPorId(f.id)?.leitura === leitura) &&
      palavras.every((p) => TEXTO_DE_BUSCA.get(f.id)?.includes(p))
  );
  const semFicha =
    busca || tema || pasta || prazo
      ? []
      : FORA_DO_CATALOGO.filter(
          (o) => grupo && noGrupo(o.id, grupo) && (!leitura || o.leitura === leitura)
        );

  return (
    <div className="space-y-6">
      <header>
      <h1 className={TITULO_PAGINA}>Catálogo de serviços</h1>
      <p className="mt-1 max-w-3xl text-base text-slate-700">Tudo o que a Prefeitura diz oferecer na Carta de Serviços, e quanto tempo diz que leva.</p>
    </header>
      <section className="overflow-hidden rounded-xl novo:rounded-2xl border border-slate-200 bg-white">
        <div className="space-y-3.5 p-5">
          <label className="block text-sm font-semibold text-slate-900">
            Buscar serviço
            <span className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 mt-0.5 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={busca}
                onChange={(e) => mudar(setBusca)(e.target.value)}
                placeholder="Ex.: vacina, IPTU, árvore"
                className={`${CAMPO} pl-9`}
              />
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Filtro nome="Tema" todos="Todos os temas" valor={tema} opcoes={TEMAS.map((t) => [t, t])} onMudar={mudar(setTema)} />
            <Filtro nome="Pasta" todos="Todas as Pastas" valor={pasta} opcoes={PASTAS.map((p) => [p, p])} onMudar={mudar(setPasta)} />
            <Filtro
              nome="Tempo"
              todos="Todos"
              valor={prazo}
              opcoes={Object.entries(NOME_PRAZO) as [SituacaoPrazo, string][]}
              onMudar={mudar(setPrazo)}
            />
            <Filtro nome="Observação" todos="Todo o catálogo" valor={grupo} opcoes={OBSERVACAO} onMudar={mudar(setGrupo)} />
            <Filtro
              nome="O que dá para ler"
              todos="Tudo"
              valor={leitura}
              opcoes={Object.entries(NOME_LEITURA) as [Leitura, string][]}
              onMudar={mudar(setLeitura)}
            />
          </div>
          <p aria-live="polite" className="text-sm text-slate-700">
            {lista.length === 0
              ? 'Nenhum serviço com esses filtros.'
              : `${lista.length} ${lista.length === 1 ? 'serviço' : 'serviços'}. ${contarPrazo('NAO_INFORMA', lista)} não ${
                  contarPrazo('NAO_INFORMA', lista) === 1 ? 'informa' : 'informam'
                } quanto tempo leva.`}
          </p>
          {semFicha.map((o) => (
            <p key={o.id} className="text-sm text-slate-700">
              Mais um, fora do catálogo porque a página da Carta não tem ficha:{' '}
              <LinkInterno para={{ secao: 'cidadao', ficha: o.id }} className={LINK}>
                {o.nome}
              </LinkInterno>
            </p>
          ))}
        </div>
        <ul>
          {lista.slice(0, mostrar).map((f) => (
            <ItemCatalogo key={f.id} ficha={f} />
          ))}
        </ul>
        {lista.length > mostrar && (
          <div className="border-t border-slate-200 px-5 py-4">
            <button type="button" onClick={() => setMostrar(mostrar + POR_VEZ * 2)} className={BOTAO}>
              Mostrar mais
            </button>
          </div>
        )}
      </section>
      <p className="max-w-3xl text-sm text-slate-600">
        Textos da Carta de Serviços pública, lidos em {formatarDia(CARTA_LIDA_EM)}. Páginas repetidas
        contam uma vez. Onde a Carta diz Secretaria do município, aqui se lê Pasta. O filtro de tempo é uma leitura automática do texto.
      </p>
    </div>
  );
};

/** Carta de Serviços: o catálogo com busca e o que já se mede em cada serviço. */
export const CidadaoCartaView: React.FC<{
  aba: Exclude<AbaCidadao, 'percepcao' | 'jornadas' | 'oportunidades'>;
  grupo?: GrupoNaRota;
}> = ({ aba, grupo }) => (
  <SoJoinville>{aba === 'catalogo' ? <Catalogo grupoInicial={grupo} /> : <Indicadores />}</SoJoinville>
);
