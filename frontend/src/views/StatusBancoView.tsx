import React, { useState } from 'react';
import { BarraDePartes, type Parte } from '../components/caminho/BarraDePartes';
import { LigacoesAConfirmar } from '../components/caminho/LigacoesAConfirmar';
import { PerguntasMapeadas } from '../components/caminho/PerguntasMapeadas';
import { PropostaNossa } from '../components/caminho/PropostaNossa';
import { SinalSituacao } from '../components/caminho/SinalSituacao';
import { BOTAO, CARTAO, SIGLA, TITULO } from '../components/prefeita/estilos';
import {
  ASSUNTOS,
  COM_OPERACIONAL,
  INDICES_DO_CAMINHO,
  NOME_COLETA,
  NOME_SITUACAO,
  ORDEM_SITUACAO,
  PASTAS_DO_CAMINHO,
  PERGUNTAS,
  contarAssuntos,
  listar,
  type AssuntoDoIndice,
  type Coleta,
  type SituacaoAssunto,
  type SituacaoOperacional,
} from '../data/caminhoDoIndice';
import {
  COM_NUMERO_PUBLICO,
  NOME_ORIGEM,
  NOME_SUGESTAO,
  PROPOSTAS_DAS_PERGUNTAS,
  contarOrigem,
  contarSugestao,
  propostaDoAssunto,
  sugestaoDe,
  temIndicador,
  type Sugestao,
} from '../data/propostasDeIndicadores';

const POR_VEZ = 14;
const CAMPO =
  'block w-full min-h-11 mt-1 px-3 text-sm font-normal bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700';
const COLUNAS =
  'grid gap-2.5 lg:gap-4 items-start lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_9.5rem_minmax(0,1fr)_9.5rem]';

const TODAS = Object.values(PERGUNTAS);
const contarColeta = (coleta: Coleta) => TODAS.filter((p) => p.coleta === coleta).length;
const contarSituacao = (situacao: SituacaoOperacional) =>
  TODAS.filter((p) => p.situacao === situacao).length;

const NUMEROS = [
  {
    total: ASSUNTOS.length,
    nome: 'Indicadores estratégicos',
    apoio: `De ${listar([...INDICES_DO_CAMINHO])}`,
  },
  {
    total: COM_OPERACIONAL,
    nome: 'Com indicador operacional',
    apoio: `${contarAssuntos('PRONTO')} deles com ao menos um pronto`,
  },
  {
    total: ASSUNTOS.length - COM_OPERACIONAL,
    nome: 'Sem indicador operacional',
    apoio: 'Nenhuma pergunta da FEPESE ligada',
    alerta: true,
  },
  {
    total: contarColeta('AUTOMATICA'),
    nome: 'Com coleta automática confirmada',
    apoio: 'A FEPESE não informa como atualiza',
    alerta: true,
  },
];

const BARRAS: { titulo: string; partes: Parte[] }[] = [
  {
    titulo: 'Situação',
    partes: [
      { nome: 'Prontos na FEPESE', total: contarSituacao('PRONTO'), cor: 'bg-teal-700' },
      { nome: 'Definidos, falta construir', total: contarSituacao('DEFINIDO'), cor: 'bg-blue-500' },
      { nome: 'Só mapeados na pergunta', total: contarSituacao('MAPEADO'), cor: 'bg-slate-400' },
    ],
  },
  {
    titulo: 'Coleta do dado',
    partes: [
      { nome: 'Coleta automática', total: contarColeta('AUTOMATICA'), cor: 'bg-teal-700' },
      {
        nome: 'Dado já recebido, falta saber se atualiza sozinho',
        total: contarColeta('A_CONFIRMAR'),
        cor: 'bg-blue-500',
      },
      { nome: 'Dependem de planilha', total: contarColeta('PLANILHA'), cor: 'bg-amber-600' },
      { nome: 'Sem acesso ao dado', total: contarColeta('SEM_ACESSO'), cor: 'bg-orange-800' },
      { nome: 'Origem a identificar', total: contarColeta('ORIGEM_A_DEFINIR'), cor: 'bg-slate-400' },
    ].filter((p) => p.total > 0),
  },
];

const BARRAS_PROPOSTAS: { titulo: string; partes: Parte[] }[] = [
  {
    titulo: `Os ${ASSUNTOS.length - COM_OPERACIONAL} indicadores estratégicos sem operacional`,
    partes: [
      { nome: NOME_SUGESTAO.INDICADOR, total: contarSugestao('INDICADOR'), cor: 'bg-teal-700' },
      { nome: NOME_SUGESTAO.SO_ACOMPANHAR, total: contarSugestao('SO_ACOMPANHAR'), cor: 'bg-blue-500' },
      { nome: NOME_SUGESTAO.OUTROS_DECIDEM, total: contarSugestao('OUTROS_DECIDEM'), cor: 'bg-slate-400' },
    ],
  },
  {
    titulo: `As ${PROPOSTAS_DAS_PERGUNTAS.length} perguntas que a FEPESE só mapeou, pela origem do dado`,
    partes: [
      { nome: NOME_ORIGEM.PUBLICO, total: contarOrigem('PUBLICO'), cor: 'bg-teal-700' },
      { nome: NOME_ORIGEM.RECEBIDA, total: contarOrigem('RECEBIDA'), cor: 'bg-blue-500' },
      { nome: NOME_ORIGEM.ACESSO_PEDIDO, total: contarOrigem('ACESSO_PEDIDO'), cor: 'bg-orange-800' },
      { nome: NOME_ORIGEM.PASTA, total: contarOrigem('PASTA'), cor: 'bg-amber-600' },
      { nome: NOME_ORIGEM.ESTUDO, total: contarOrigem('ESTUDO'), cor: 'bg-slate-400' },
    ],
  },
];

const FILTRO_COLETA: Partial<Record<Coleta, string>> = {
  A_CONFIRMAR: 'A confirmar com a FEPESE',
  PLANILHA: 'Depende de planilha',
  SEM_ACESSO: 'Sem acesso ao dado',
  ORIGEM_A_DEFINIR: 'Origem a identificar',
};

// Dos prontos aos sem indicador; dentro de cada situação, por Pasta.
const EM_ORDEM = [...ASSUNTOS].sort(
  (a, b) =>
    ORDEM_SITUACAO.indexOf(a.situacao) - ORDEM_SITUACAO.indexOf(b.situacao) ||
    a.pasta.localeCompare(b.pasta) ||
    a.assunto.localeCompare(b.assunto, 'pt-BR')
);

/** No celular, cada valor leva o nome da coluna em cima. */
const Celula: React.FC<{ nome: string; children: React.ReactNode }> = ({ nome, children }) => (
  <div className="text-sm text-slate-900">
    <span className="block lg:sr-only text-xs text-slate-600">{nome}</span>
    {children}
  </div>
);

const Operacional: React.FC<{ codigo: string }> = ({ codigo }) => {
  const { texto, situacao, origem, coleta } = PERGUNTAS[codigo];
  return (
    <>
      <Celula nome="Indicador operacional">{texto}</Celula>
      <Celula nome="Situação">
        <SinalSituacao situacao={situacao} />
      </Celula>
      <Celula nome="De onde sai o dado">{origem ?? 'Origem a identificar'}</Celula>
      <Celula nome="Coleta automática?">{NOME_COLETA[coleta]}</Celula>
    </>
  );
};

/** Sem pergunta da FEPESE: o indicador que propomos ou o motivo de só acompanhar o índice. */
const SemOperacional: React.FC<{ item: AssuntoDoIndice }> = ({ item }) => {
  const proposta = propostaDoAssunto(item.pasta, item.assunto);
  return (
    <div className="lg:col-span-4 space-y-2">
      <SinalSituacao situacao="SEM_OPERACIONAL" />
      <div className="lg:pl-8">
        {proposta && temIndicador(proposta) && <PropostaNossa proposta={proposta} />}
        {proposta && !temIndicador(proposta) && (
          <p className="text-sm text-slate-700">
            <strong className="font-semibold text-slate-900">
              {proposta.tipo === 'OUTROS_DECIDEM'
                ? `O resultado depende de: ${proposta.dependeDe}.`
                : 'Sugerimos só acompanhar o índice.'}
            </strong>{' '}
            {proposta.motivo}
            {proposta.tipo === 'SO_ACOMPANHAR' &&
              proposta.seQuiserMedir &&
              ` Se a Pasta quiser medir algo: ${proposta.seQuiserMedir}.`}
          </p>
        )}
      </div>
    </div>
  );
};

const Linha: React.FC<{
  item: AssuntoDoIndice;
  perguntas: string[];
  aberta: boolean;
  onAbrir: () => void;
}> = ({ item, perguntas, aberta, onAbrir }) => {
  const [primeira, ...outras] = perguntas;
  return (
    <li className="px-5 py-3.5 border-t border-slate-200">
      <div className={COLUNAS}>
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            {item.assunto} <span className={SIGLA}>{item.pasta}</span>
          </h3>
          <p className="text-sm text-slate-600">{item.indices.join(', ')}</p>
          {outras.length > 0 && (
            <button
              type="button"
              onClick={onAbrir}
              aria-expanded={aberta}
              aria-label={`${aberta ? 'Fechar os outros indicadores de' : `Ver mais ${outras.length} de`} ${item.assunto}`}
              className={`${BOTAO} mt-1.5 print:hidden`}
            >
              {aberta ? 'Fechar' : `Ver mais ${outras.length}`}
            </button>
          )}
        </div>
        {primeira ? (
          <Operacional codigo={primeira} />
        ) : (
          <SemOperacional item={item} />
        )}
      </div>
      {aberta && (
        <ul className="mt-3">
          {outras.map((codigo) => (
            <li key={codigo} className={`${COLUNAS} py-3 border-t border-dashed border-slate-300`}>
              <span className="hidden lg:block" />
              <Operacional codigo={codigo} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

/** Diagnóstico: cada indicador estratégico, o operacional ligado, a situação, a origem do dado e a coleta. */
export const StatusBancoView: React.FC = () => {
  const [pasta, setPasta] = useState('');
  const [situacao, setSituacao] = useState<SituacaoAssunto | ''>('');
  const [coleta, setColeta] = useState<Coleta | ''>('');
  const [sugestao, setSugestao] = useState<Sugestao | ''>('');
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);

  const mudar = (acao: () => void) => {
    acao();
    setMostrarTodos(false);
    setAberta(null);
  };

  const filtrando = situacao !== '' || coleta !== '' || sugestao !== '';
  const lista = EM_ORDEM.filter((a) => !pasta || a.pasta === pasta)
    .map((item) => ({
      item,
      perguntas: item.perguntas.filter(
        (c) =>
          (!situacao || PERGUNTAS[c].situacao === situacao) && (!coleta || PERGUNTAS[c].coleta === coleta)
      ),
    }))
    .filter(({ item }) => {
      const proposta = propostaDoAssunto(item.pasta, item.assunto);
      return !sugestao || (proposta && sugestaoDe(proposta) === sugestao);
    })
    .filter(({ item, perguntas }) =>
      sugestao || situacao === 'SEM_OPERACIONAL'
        ? item.situacao === 'SEM_OPERACIONAL' && !coleta && (!situacao || situacao === 'SEM_OPERACIONAL')
        : !filtrando || perguntas.length > 0
    );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Status do banco</h1>
        <p className="mt-0.5 max-w-3xl text-sm sm:text-base text-slate-700">
          O que já dá para acompanhar no dia a dia em cada indicador estratégico, de onde vem o dado e o que ainda
          falta.
        </p>
      </div>

      <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {NUMEROS.map(({ total, nome, apoio, alerta }) => (
          <li key={nome} className="p-4 bg-white border border-slate-200 rounded-xl">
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

      <section aria-labelledby="operacionais-ligados" className={CARTAO}>
        <h2 id="operacionais-ligados" className={TITULO}>
          Os {TODAS.length} indicadores operacionais ligados
        </h2>
        <div className="mt-3 grid gap-6 md:grid-cols-2 md:gap-10">
          {BARRAS.map((barra) => (
            <BarraDePartes key={barra.titulo} {...barra} />
          ))}
        </div>
      </section>

      <section aria-labelledby="propostas-nossas" className={CARTAO}>
        <h2 id="propostas-nossas" className={TITULO}>
          O que propomos para o que falta
        </h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-700">
          São propostas nossas, com dono a definir e ainda não confirmadas pelas Pastas. Não entram nas contas acima.
          Em {COM_NUMERO_PUBLICO} delas já existe um número público.
        </p>
        <div className="mt-3 grid gap-6 md:grid-cols-2 md:gap-10">
          {BARRAS_PROPOSTAS.map((barra) => (
            <BarraDePartes key={barra.titulo} {...barra} />
          ))}
        </div>
      </section>

      <section
        aria-labelledby="indicador-por-indicador"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="p-5 space-y-3.5">
          <h2 id="indicador-por-indicador" className={TITULO}>
            Indicador por indicador
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-sm font-semibold text-slate-900">
              Pasta
              <select value={pasta} onChange={(e) => mudar(() => setPasta(e.target.value))} className={CAMPO}>
                <option value="">Todas as Pastas</option>
                {PASTAS_DO_CAMINHO.map((sigla) => (
                  <option key={sigla}>{sigla}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-900">
              Situação
              <select
                value={situacao}
                onChange={(e) => mudar(() => setSituacao(e.target.value as SituacaoAssunto | ''))}
                className={CAMPO}
              >
                <option value="">Todas as situações</option>
                {ORDEM_SITUACAO.map((s) => (
                  <option key={s} value={s}>
                    {NOME_SITUACAO[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-900">
              Coleta
              <select
                value={coleta}
                onChange={(e) => mudar(() => setColeta(e.target.value as Coleta | ''))}
                className={CAMPO}
              >
                <option value="">Todas</option>
                {Object.entries(FILTRO_COLETA).map(([valor, nome]) => (
                  <option key={valor} value={valor}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-900">
              Nossa sugestão
              <select
                value={sugestao}
                onChange={(e) => mudar(() => setSugestao(e.target.value as Sugestao | ''))}
                className={CAMPO}
              >
                <option value="">Todas</option>
                {Object.entries(NOME_SUGESTAO).map(([valor, nome]) => (
                  <option key={valor} value={valor}>
                    {nome}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p aria-live="polite" className="text-sm text-slate-700">
            {lista.length} {lista.length === 1 ? 'indicador estratégico' : 'indicadores estratégicos'}
            {!filtrando && lista.length > 1 && ', dos prontos aos que ainda não têm indicador operacional'}.
          </p>
        </div>
        <div
          aria-hidden="true"
          className={`hidden lg:grid ${COLUNAS} px-5 py-2.5 bg-slate-100 border-t border-slate-200 text-sm font-semibold text-slate-700`}
        >
          <span>Indicador estratégico</span>
          <span>Indicador operacional ligado</span>
          <span>Situação</span>
          <span>De onde sai o dado</span>
          <span>Coleta automática?</span>
        </div>
        <ul>
          {lista.slice(0, mostrarTodos ? undefined : POR_VEZ).map(({ item, perguntas }) => (
            <Linha
              key={item.id}
              item={item}
              perguntas={perguntas}
              aberta={aberta === item.id}
              onAbrir={() => setAberta(aberta === item.id ? null : item.id)}
            />
          ))}
        </ul>
        {!mostrarTodos && lista.length > POR_VEZ && (
          <div className="px-5 py-4 border-t border-slate-200">
            <button type="button" onClick={() => setMostrarTodos(true)} className={BOTAO}>
              Mostrar todos os {lista.length}
            </button>
          </div>
        )}
      </section>

      <PerguntasMapeadas />

      <LigacoesAConfirmar>
        A ligação entre indicadores e a origem de cada dado foram deduzidas da leitura das perguntas e dos nomes dos
        painéis. A FEPESE e cada Pasta precisam confirmar.
      </LigacoesAConfirmar>
    </div>
  );
};
