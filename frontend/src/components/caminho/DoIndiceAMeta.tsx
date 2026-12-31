import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  ASSUNTOS,
  COM_OPERACIONAL,
  INDICES_DO_CAMINHO,
  NOME_SITUACAO,
  ORDEM_SITUACAO,
  PASTAS_DO_CAMINHO,
  PERGUNTAS,
  contarAssuntos,
  listar,
  type AssuntoDoIndice,
  type SituacaoAssunto,
} from '../../data/caminhoDoIndice';
import type { OkrSalvoPasta } from '../../data/okrsLocalStore';
import { useMetas } from '../../hooks/useMetas';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { comUnidade } from '../metas/CamposMeta';
import { FormularioMeta } from '../metas/FormularioMeta';
import { andamentoDaMeta } from '../metas/andamentoDaMeta';
import { BOTAO, BOTAO_PRINCIPAL, LINK, SIGLA, TITULO } from '../prefeita/estilos';
import { LigacoesAConfirmar } from './LigacoesAConfirmar';
import { BolaSituacao, SinalSituacao } from './SinalSituacao';

const POR_VEZ = 10;
const PERGUNTAS_POR_VEZ = 6;
const CAMPO =
  'block w-full min-h-11 mt-1 px-3 text-sm font-normal bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-teal-700';
const COM_MEDICAO = ASSUNTOS.filter((a) => a.medicao);

const PASSOS = [
  { total: INDICES_DO_CAMINHO.length, nome: 'Índices públicos', apoio: listar([...INDICES_DO_CAMINHO]) },
  { total: ASSUNTOS.length, nome: 'Indicadores estratégicos', apoio: 'Assuntos medidos pelos índices' },
  {
    total: COM_OPERACIONAL,
    nome: 'Com indicador operacional mapeado',
    apoio: `${contarAssuntos('PRONTO')} prontos, ${contarAssuntos('DEFINIDO')} a construir e ${contarAssuntos('MAPEADO')} só em pergunta`,
  },
  {
    total: COM_MEDICAO.length,
    nome: 'Com medição da meta já proposta',
    apoio: `${contarAssuntos('SEM_OPERACIONAL', COM_MEDICAO)} delas ainda sem indicador operacional`,
  },
];

type Ordem = 'pior' | 'melhor';

/** Lugar relativo ao total: 18º de 19 é pior que 25º de 33. Sem posição, vai para o fim. */
function porPosicao(ordem: Ordem) {
  const lugar = ({ medida }: AssuntoDoIndice) =>
    medida.posicao === null || !medida.total ? null : medida.posicao / medida.total;
  return (a: AssuntoDoIndice, b: AssuntoDoIndice) => {
    const [x, y] = [lugar(a), lugar(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return ordem === 'pior' ? y - x : x - y;
  };
}

function apoioDaSituacao(a: AssuntoDoIndice): string {
  const total = a.perguntas.length;
  if (total === 0) {
    return a.municipal ? 'Nenhuma pergunta da FEPESE sobre isso' : 'A Prefeitura não controla; só acompanhar';
  }
  const ligadas = total === 1 ? '1 pergunta ligada' : `${total} perguntas ligadas`;
  if (a.mede.length) return ligadas;
  return `${ligadas}, que só ${total === 1 ? 'ajuda' : 'ajudam'} a mover o resultado`;
}

function oQueFalta(a: AssuntoDoIndice): string {
  if (a.sugestao) return `Sugestão de indicador para a equipe medir: ${a.sugestao}.`;
  return `A sugestão é só acompanhar o índice, sem indicador operacional. ${a.motivo}`;
}

/** A meta que já existe para o assunto. A que ainda está em andamento vem antes da concluída. */
function metaDoAssunto(a: AssuntoDoIndice, metas: OkrSalvoPasta[]): OkrSalvoPasta | null {
  const doAssunto = metas.filter(
    (m) =>
      m.pastaSigla === a.pasta &&
      (m.indicadorEstrategicoId
        ? m.indicadorEstrategicoId === a.id || m.indicadorEstrategicoId === a.indicadorId
        : m.indicadorOrigem === a.assunto)
  );
  return doAssunto.find((m) => m.status !== 'CONCLUIDO') ?? doAssunto[0] ?? null;
}

const Detalhe: React.FC<{
  item: AssuntoDoIndice;
  meta: OkrSalvoPasta | null;
  onCriarMeta: () => void;
}> = ({ item, meta, onCriarMeta }) => {
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? item.perguntas : item.perguntas.slice(0, PERGUNTAS_POR_VEZ);
  const resto = item.perguntas.length - visiveis.length;
  return (
    <div className="mt-4 p-4 rounded-xl bg-fundo space-y-4 text-sm text-slate-800">
      {item.perguntas.length > 0 ? (
        <div>
          <h4 className="font-semibold text-slate-900">Perguntas da FEPESE ligadas a este assunto</h4>
          <ul className="mt-2 space-y-2.5">
            {visiveis.map((codigo) => {
              const { texto, situacao } = PERGUNTAS[codigo];
              return (
                <li key={codigo} className="flex items-start gap-2.5">
                  <BolaSituacao situacao={situacao} />
                  <span>
                    <span className="block">{texto}</span>
                    <span className="text-slate-600">
                      {codigo} · {NOME_SITUACAO[situacao]} ·{' '}
                      {item.mede.includes(codigo) ? 'mede o mesmo assunto' : 'ajuda a mover'}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          {resto > 0 && (
            <button type="button" onClick={() => setTodas(true)} className={`${LINK} mt-2 min-h-11`}>
              Ver mais {resto}
            </button>
          )}
        </div>
      ) : (
        <div>
          <h4 className="font-semibold text-slate-900">O que falta</h4>
          <p className="mt-1">{oQueFalta(item)}</p>
        </div>
      )}
      {item.medicao && (
        <div>
          <h4 className="font-semibold text-slate-900">Como a meta seria medida</h4>
          <p className="mt-1">{item.medicao}</p>
        </div>
      )}
      {meta && (
        <div>
          <h4 className="font-semibold text-slate-900">Meta deste assunto</h4>
          <p className="mt-1">{meta.objetivo}</p>
          <p className="mt-0.5 text-slate-600">{andamentoDaMeta(meta)}.</p>
          <LinkInterno
            para={{ secao: 'pastas', pasta: item.pasta, abaPasta: 'metas' }}
            className={`${LINK} mt-1 inline-flex items-center min-h-11`}
          >
            Acompanhar na página da Pasta
          </LinkInterno>
        </div>
      )}
      {item.congelado ? (
        <AcoesCongeladas chave={item.id} />
      ) : (
        item.municipal &&
        (!meta || meta.status === 'CONCLUIDO') && (
          <button type="button" onClick={onCriarMeta} className={BOTAO_PRINCIPAL}>
            Criar meta
          </button>
        )
      )}
    </div>
  );
};

const Linha: React.FC<{
  item: AssuntoDoIndice;
  meta: OkrSalvoPasta | null;
  aberta: boolean;
  onAbrir: () => void;
  onCriarMeta: () => void;
}> = ({ item, meta, aberta, onAbrir, onCriarMeta }) => {
  const { nome, valor, unidade, ano, posicao, total, grupo } = item.medida;
  const seta = <ArrowRight className="hidden md:block w-5 h-5 mt-0.5 text-teal-700" aria-hidden="true" />;
  return (
    <li className="px-5 py-4 border-t border-slate-200">
      <div className="grid gap-3 md:gap-4 items-start md:grid-cols-[minmax(0,1.25fr)_1.25rem_minmax(0,1fr)_1.25rem_minmax(0,0.8fr)]">
        <div className="space-y-0.5 text-sm text-slate-600">
          <h3 className="text-base font-bold text-slate-900">
            {item.assunto} <span className={SIGLA}>{item.pasta}</span>
          </h3>
          {posicao === null || total === null ? (
            <p>Sem posição entre as cidades</p>
          ) : (
            <p className="text-slate-800">
              <strong className={`text-lg ${posicao / total > 0.6 ? 'text-rose-700' : 'text-slate-900'}`}>
                {posicao}º
              </strong>{' '}
              de {total} {grupo ?? 'cidades do mesmo porte'}
            </p>
          )}
          <p>
            {valor === null ? 'A fonte não publica o número de Joinville' : `${comUnidade(valor, unidade)}, ${ano}`}
            {valor !== null && nome && nome !== item.assunto && ` (${nome})`}
          </p>
          <p>Medido por {listar(item.indices)}</p>
          <SeloDesatualizado chave={item.id} />
        </div>
        {seta}
        <div>
          <SinalSituacao situacao={item.situacao} />
          <p className="mt-0.5 pl-8 text-sm text-slate-700">{apoioDaSituacao(item)}</p>
        </div>
        {seta}
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {meta
              ? 'Meta criada'
              : item.medicao
                ? 'Medição da meta já proposta'
                : 'Medição da meta a definir'}
          </p>
          {meta && <p className="text-sm text-slate-700">{andamentoDaMeta(meta)}</p>}
          <button
            type="button"
            onClick={onAbrir}
            aria-expanded={aberta}
            aria-label={`${aberta ? 'Fechar' : 'Ver o caminho'}: ${item.assunto}`}
            className={`${BOTAO} mt-1.5`}
          >
            {aberta ? 'Fechar' : 'Ver o caminho'}
          </button>
        </div>
      </div>
      {aberta && <Detalhe item={item} meta={meta} onCriarMeta={onCriarMeta} />}
    </li>
  );
};

/** Do índice público ao indicador do dia a dia e à meta, com destaque para onde o caminho se interrompe. */
export const DoIndiceAMeta: React.FC = () => {
  const [situacao, setSituacao] = useState<SituacaoAssunto>('SEM_OPERACIONAL');
  const [pasta, setPasta] = useState('');
  const [indice, setIndice] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('pior');
  const [soMunicipal, setSoMunicipal] = useState(true);
  const [quantos, setQuantos] = useState(POR_VEZ);
  const [aberta, setAberta] = useState<string | null>(null);
  const metas = useMetas();
  const [criando, setCriando] = useState<AssuntoDoIndice | null>(null);

  const mudar = (acao: () => void) => {
    acao();
    setQuantos(POR_VEZ);
    setAberta(null);
  };

  const doFiltro = ASSUNTOS.filter(
    (a) => (!pasta || a.pasta === pasta) && (!indice || a.indices.includes(indice))
  );
  const base = doFiltro.filter((a) => !soMunicipal || a.municipal);
  const lista = base.filter((a) => a.situacao === situacao).sort(porPosicao(ordem));
  const ocultos = contarAssuntos(situacao, doFiltro) - lista.length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Do índice à meta</h2>
        <p className="mt-0.5 text-sm sm:text-base text-slate-700">
          O que os índices medem, o que a equipe acompanha no dia a dia e a meta que nasce daí.
        </p>
      </div>

      <ol
        aria-label="O caminho em números"
        className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4 p-5 sm:p-6 bg-white border border-slate-200 rounded-2xl"
      >
        {PASSOS.map(({ total, nome, apoio }, i) => (
          <li key={nome} className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4 md:flex-1">
            {i > 0 && (
              <ArrowRight className="w-5 h-5 shrink-0 rotate-90 md:rotate-0 text-teal-700" aria-hidden="true" />
            )}
            <span>
              <strong className="block text-3xl font-extrabold tabular-nums text-slate-900">{total}</strong>
              <span className="block text-sm font-semibold text-slate-900">{nome}</span>
              <span className="block text-sm text-slate-600">{apoio}</span>
            </span>
          </li>
        ))}
      </ol>

      <section
        aria-labelledby="caminho-interrompido"
        className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
      >
        <div className="p-5 space-y-4">
          <h3 id="caminho-interrompido" className={TITULO}>
            Onde o caminho se interrompe
          </h3>
          <div
            role="group"
            aria-label="Filtrar pela situação do indicador operacional"
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[...ORDEM_SITUACAO].reverse().map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={situacao === s}
                onClick={() => mudar(() => setSituacao(s))}
                className={`flex lg:flex-col items-center lg:items-start gap-3 lg:gap-1.5 min-h-14 px-3.5 py-3 text-left rounded-xl border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  situacao === s ? 'border-teal-700 bg-teal-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <BolaSituacao situacao={s} />
                  <strong className="text-2xl font-bold tabular-nums text-slate-900">
                    {contarAssuntos(s, base)}
                  </strong>
                </span>
                <span className="text-sm font-semibold text-slate-900">{NOME_SITUACAO[s]}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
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
              Índice
              <select value={indice} onChange={(e) => mudar(() => setIndice(e.target.value))} className={CAMPO}>
                <option value="">Todos os índices</option>
                {INDICES_DO_CAMINHO.map((nome) => (
                  <option key={nome}>{nome}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-900">
              Ordenar por
              <select
                value={ordem}
                onChange={(e) => mudar(() => setOrdem(e.target.value as Ordem))}
                className={CAMPO}
              >
                <option value="pior">Pior posição primeiro</option>
                <option value="melhor">Melhor posição primeiro</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2.5 min-h-11 text-sm text-slate-900">
            <input
              type="checkbox"
              checked={soMunicipal}
              onChange={(e) => mudar(() => setSoMunicipal(e.target.checked))}
              className="w-5 h-5 accent-teal-700"
            />
            Só o que a Prefeitura controla, sozinha ou com outros
          </label>
          <p aria-live="polite" className="text-sm text-slate-700">
            {lista.length} {lista.length === 1 ? 'assunto' : 'assuntos'} em “{NOME_SITUACAO[situacao]}”.
            {ocultos === 1 && ' Outro depende só de outros órgãos e está oculto.'}
            {ocultos > 1 && ` Outros ${ocultos} dependem só de outros órgãos e estão ocultos.`}
          </p>
        </div>
        <ul>
          {lista.slice(0, quantos).map((item) => (
            <Linha
              key={item.id}
              item={item}
              meta={metaDoAssunto(item, metas)}
              aberta={aberta === item.id}
              onAbrir={() => setAberta(aberta === item.id ? null : item.id)}
              onCriarMeta={() => setCriando(item)}
            />
          ))}
        </ul>
        {lista.length > quantos && (
          <div className="px-5 py-4 border-t border-slate-200">
            <button type="button" onClick={() => setQuantos(quantos + POR_VEZ)} className={BOTAO}>
              Mostrar mais {Math.min(POR_VEZ, lista.length - quantos)}
            </button>
          </div>
        )}
      </section>

      <LigacoesAConfirmar>
        A ligação entre índices e perguntas da FEPESE foi feita pela leitura dos textos, e cada Pasta ainda precisa
        confirmar. A origem de cada dado está em{' '}
        <LinkInterno para={{ secao: 'banco' }} className="font-semibold text-teal-700 underline">
          Status do banco
        </LinkInterno>
        .
      </LigacoesAConfirmar>

      {criando && (
        <FormularioMeta
          pastaSigla={criando.pasta}
          contexto={{
            origem: 'ALAVANCA_RANKING',
            indicadorId: criando.id,
            indicadorNome: criando.assunto,
            indiceNome: listar(criando.indices),
            indicadorPropostaId: criando.indicadorId,
            indicesImpactados: criando.indices,
          }}
          onFechar={() => setCriando(null)}
        />
      )}
    </div>
  );
};
