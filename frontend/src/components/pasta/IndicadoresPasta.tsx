import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Landmark, Search } from 'lucide-react';
import { COMPARATIVO_CLP_2026, COMPARATIVO_CSC_2026 } from '../../data/comparativoIndicadores';
import { DADOS_OFICIAIS_RECENTES } from '../../data/dadosOficiaisRecentes';
import { dadoCongelado } from '../../data/dadosDesatualizados';
import { numeroNaLista } from '../../data/performanceComparativa';
import type {
  CoberturaIndicadoresDaPasta,
  ItemCoberturaPastaDetalhe,
} from '../../data/lacunasOperacionaisData';
import {
  OPERACIONAIS_UPDATED_EVENT,
  apagarOperacionalDoNavegador,
  carregarOperacionaisDerivados,
  enviarOperacionalDoNavegador,
  excluirOperacionalDerivado,
  listarOperacionaisDoNavegador,
  mensagemDeErro,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import type { IndicadorParaProposta } from '../../services/metasApi';
import { valorComUnidade, type IndicadorDaTela } from '../../utils/resumoPasta';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { ComparativoIndicadoresPanel } from '../indices/ComparativoIndicadoresPanel';
import { ErroAoSalvarMeta } from '../metas/AcessoMetas';
import { medidoDaArvore } from '../metas/contextoMeta';
import { BOTAO, CARTAO, LINK, TITULO } from '../prefeita/estilos';
import { DetalheIndicador } from './DetalheIndicador';
import { GavetaOperacional } from './GavetaOperacional';
import { LinhaIndicador } from './LinhaIndicador';

const semAcento = (texto: string): string =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const FOCO = 'focus-visible:outline-2 focus-visible:outline-teal-700 rounded';

/** O índice em palavras. O que não está aqui aparece com o próprio nome. */
const NOME_DO_INDICE: Record<string, string> = {
  'csc-2026': 'Cidade inteligente (CSC 2026)',
  'idgm-2024': 'Serviços básicos (IDGM 2024)',
  'ips-2026': 'Qualidade de vida (IPS Brasil 2026)',
  'iegm-2024': 'Gestão municipal (IEGM, do TCE-SC)',
};

/** Linha que abre e fecha. O conteúdo só é montado quando aberto. */
const Dobra: React.FC<{
  cabeca: React.ReactNode;
  aberta?: boolean;
  children: React.ReactNode;
}> = ({ cabeca, aberta: inicial = false, children }) => {
  const [aberta, setAberta] = useState(inicial);
  const Seta = aberta ? ChevronDown : ChevronRight;
  return (
    <li>
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta((v) => !v)}
        className={`w-full min-h-11 py-3 flex items-center gap-3 text-left hover:bg-slate-50 ${FOCO}`}
      >
        {cabeca}
        <Seta className="w-5 h-5 shrink-0 text-slate-500" aria-hidden="true" />
      </button>
      {aberta && <div className="pb-4 space-y-3">{children}</div>}
    </li>
  );
};

interface IndicadoresPastaProps {
  pastaSigla: string;
  pastaNome: string;
  podeEditar: boolean;
  cobertura: CoberturaIndicadoresDaPasta;
  comparados: IndicadorDaTela[];
  soNumero: IndicadorDaTela[];
  medidos: IndicadorParaProposta[];
  metas: OkrSalvoPasta[];
  /** Endereço antigo `?aba=comparar`: abre com a comparação cidade por cidade à vista. */
  comparacaoAberta: boolean;
  onCriarMeta: (indicador: IndicadorDaTela) => void;
  onCriarMetaDoIndice: (item: ItemCoberturaPastaDetalhe) => void;
}

/** Aba Indicadores: os números da Pasta, os indicadores dos índices e a comparação entre cidades. */
export const IndicadoresPasta: React.FC<IndicadoresPastaProps> = ({
  pastaSigla,
  pastaNome,
  podeEditar,
  cobertura,
  comparados,
  soNumero,
  medidos,
  metas,
  comparacaoAberta,
  onCriarMeta,
  onCriarMetaDoIndice,
}) => {
  const [busca, setBusca] = useState('');
  const [externosAberto, setExternosAberto] = useState(false);
  const [gaveta, setGaveta] = useState<ItemCoberturaPastaDetalhe | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [operacionais, setOperacionais] = useState(carregarOperacionaisDerivados);
  const [doNavegador, setDoNavegador] = useState(listarOperacionaisDoNavegador);

  useEffect(() => {
    const ler = () => {
      setOperacionais(carregarOperacionaisDerivados());
      setDoNavegador(listarOperacionaisDoNavegador());
    };
    window.addEventListener(OPERACIONAIS_UPDATED_EVENT, ler);
    window.addEventListener('storage', ler);
    return () => {
      window.removeEventListener(OPERACIONAIS_UPDATED_EVENT, ler);
      window.removeEventListener('storage', ler);
    };
  }, []);

  useEffect(() => {
    if (comparacaoAberta) {
      document.getElementById('comparar-cidades')?.scrollIntoView({ block: 'start' });
    }
  }, [comparacaoAberta]);

  const pendentesDoNavegador = doNavegador.filter((op) => op.pastaSigla === pastaSigla);
  const executarOperacional = async (operacao: () => Promise<void>) => {
    setErro(null);
    try {
      await operacao();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    }
  };

  const comparativos = useMemo(
    () =>
      [DADOS_OFICIAIS_RECENTES, COMPARATIVO_CLP_2026, COMPARATIVO_CSC_2026].filter((dados) =>
        dados.indicadores.some((indicador) => indicador.pasta === pastaSigla)
      ),
    [pastaSigla]
  );

  const termo = semAcento(busca.trim());
  const combina = (texto: string) => !termo || semAcento(texto).includes(termo);
  const doIndice = (ids: string[] | undefined) =>
    cobertura.itens.filter((item) => ids?.includes(item.id));
  // O indicador do índice que já tem número aparece dentro da linha dele, e não de novo embaixo.
  const buscaDe = (ind: IndicadorDaTela) =>
    [ind.nome, ...doIndice(ind.medido?.arvore).map((i) => i.nome)].join(' ');
  const comparadosVistos = comparados.filter((i) => combina(buscaDe(i)));
  const soNumeroVistos = soNumero.filter((i) => combina(buscaDe(i)));
  const grupos = useMemo(() => {
    const comNumero = new Set(medidos.flatMap((m) => m.arvore ?? []));
    const mapa = new Map<string, ItemCoberturaPastaDetalhe[]>();
    for (const item of cobertura.itens) {
      if (comNumero.has(item.id)) continue;
      mapa.set(item.indiceNome, [...(mapa.get(item.indiceNome) ?? []), item]);
    }
    return [...mapa];
  }, [cobertura.itens, medidos]);
  const gruposVistos = grupos
    .map(
      ([nome, itens]) =>
        [nome, itens.filter((i) => combina(`${i.nome} ${i.grupo} ${nome}`))] as const
    )
    .filter(([, itens]) => itens.length > 0);

  const detalhe = (item: ItemCoberturaPastaDetalhe) => (
    <DetalheIndicador
      item={item}
      pastaSigla={pastaSigla}
      podeEditar={podeEditar}
      operacionais={operacionais.filter(
        (op) => op.pastaSigla === pastaSigla && op.indicadorEstrategicoId === item.id
      )}
      metas={metas.filter(
        (m) =>
          m.indicadorEstrategicoId === item.id ||
          m.indicadorOrigem === item.nome ||
          medidos.some((x) => x.id === m.indicadorEstrategicoId && x.arvore?.includes(item.id))
      )}
      onAcompanhar={setGaveta}
      onExcluirOperacional={(id) =>
        void executarOperacional(() => excluirOperacionalDerivado(id))
      }
    />
  );

  const linhaComNumero = (ind: IndicadorDaTela) => {
    const { medido, comparado } = ind;
    const ligados = doIndice(medido?.arvore);
    return (
      <Dobra key={ind.chave} cabeca={<LinhaIndicador indicador={ind} />}>
        <div className="space-y-1.5 text-sm text-slate-700 leading-relaxed">
          {medido?.comparacao ? (
            <p>
              Melhores entre {medido.comparacao.grupo}:{' '}
              {medido.comparacao.melhores
                .map((m) => `${m.cidade}, ${valorComUnidade(m.valor, ind.unidade)}`)
                .join('; ')}
              .
            </p>
          ) : (
            typeof comparado?.p80 === 'number' && (
              <p>
                Alvo, o nível das 20% melhores cidades:{' '}
                {valorComUnidade(comparado.p80, ind.unidade)}. {comparado.n_municipios_calculo} de{' '}
                {comparado.total_municipios_faixa} cidades com o dado.
              </p>
            )
          )}
          {medido?.sem_comparacao && <p>{medido.sem_comparacao}</p>}
          {medido?.referencias.map((r) => (
            <p key={r.texto}>
              {r.texto}
              {r.valor === null ? '.' : `: ${valorComUnidade(r.valor, ind.unidade)}.`}
            </p>
          ))}
          {medido && (
            <p className="text-slate-600">
              Fonte: {medido.fonte}. {medido.observacao}
            </p>
          )}
        </div>
        {ind.congelado ? (
          <div className="flex flex-wrap items-center gap-2">
            <SeloDesatualizado chave={ind.chave} />
            <AcoesCongeladas chave={ind.chave} />
          </div>
        ) : (
          podeEditar && (
            <button type="button" onClick={() => onCriarMeta(ind)} className={BOTAO}>
              {medido ? 'Criar meta com a IA' : 'Criar meta'}
            </button>
          )
        )}
        {ligados.length > 0 && (
          <ul className="border-t border-slate-200 divide-y divide-slate-200">
            {ligados.map((item) => (
              <Dobra
                key={item.id}
                cabeca={
                  <span className="flex-1 min-w-0 text-sm text-slate-700">
                    <strong className="font-semibold text-slate-900">{item.indiceNome}:</strong>{' '}
                    {item.nome}
                  </span>
                }
              >
                {detalhe(item)}
              </Dobra>
            ))}
          </ul>
        )}
      </Dobra>
    );
  };

  const vazio = comparados.length + soNumero.length + grupos.length === 0;
  const nadaNaBusca =
    !vazio && comparadosVistos.length + soNumeroVistos.length + gruposVistos.length === 0;

  return (
    <section className="space-y-4">
      {!gaveta && <ErroAoSalvarMeta mensagem={erro} />}
      {podeEditar && pendentesDoNavegador.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-xl p-4 space-y-2 text-sm">
          <p className="font-semibold text-slate-900">
            Indicadores operacionais que estão só neste navegador
          </p>
          {pendentesDoNavegador.map((op) => (
            <div key={op.id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-700">
                {op.nome} ({op.indicadorEstrategicoNome})
              </span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void executarOperacional(() => enviarOperacionalDoNavegador(op.id))
                  }
                  className="px-2.5 py-1 font-semibold text-teal-900 border border-teal-300 hover:bg-teal-50 rounded-md"
                >
                  Enviar ao servidor
                </button>
                <button
                  type="button"
                  onClick={() => apagarOperacionalDoNavegador(op.id)}
                  className="px-2.5 py-1 text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-md"
                >
                  Apagar
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {vazio ? (
        <div className={CARTAO}>
          <h2 className={TITULO}>Esta Pasta ainda não tem indicador</h2>
          <p className="mt-1 text-sm text-slate-600">
            Os índices que o CitInsight acompanha não medem o trabalho dela, e nenhum número foi
            estimado. A Pasta pode criar metas com um número do próprio trabalho.
          </p>
        </div>
      ) : (
        <label className="relative block">
          <span className="sr-only">Procurar um indicador</span>
          <Search
            className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Procurar um indicador"
            className="w-full min-h-11 pl-11 pr-4 text-base text-slate-900 placeholder:text-slate-500 bg-white border border-slate-300 rounded-lg focus:border-teal-600 focus:outline-none"
          />
        </label>
      )}

      {nadaNaBusca && (
        <p className={`${CARTAO} text-sm text-slate-700`}>
          Nenhum indicador com esse nome.{' '}
          <button type="button" onClick={() => setBusca('')} className={LINK}>
            Limpar a busca
          </button>
        </p>
      )}

      {comparadosVistos.length > 0 && (
        <div className={CARTAO}>
          <h2 className={TITULO}>Comparados com outras cidades</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Abra um para ver as melhores cidades, a fonte e criar meta.
          </p>
          <ul className="mt-2 -mb-2 divide-y divide-slate-200">{comparadosVistos.map(linhaComNumero)}</ul>
        </div>
      )}

      {soNumeroVistos.length > 0 && (
        <div className={CARTAO}>
          <h2 className={TITULO}>Com número, sem comparação</h2>
          <ul className="mt-2 -mb-2 divide-y divide-slate-200">{soNumeroVistos.map(linhaComNumero)}</ul>
        </div>
      )}

      {gruposVistos.length > 0 && (
        <div className={CARTAO}>
          <h2 className={TITULO}>Outros indicadores dos índices</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Abra um índice para ver os indicadores dele e criar meta.
          </p>
          <ul className="mt-2 -mb-2 divide-y divide-slate-200">
            {gruposVistos.map(([nome, itens]) => (
              <Dobra
                // Com busca, os índices com resultado já abrem.
                key={`${nome}-${Boolean(termo)}`}
                aberta={Boolean(termo)}
                cabeca={
                  <span className="flex-1 min-w-0 flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="text-base font-semibold text-slate-900">
                      {NOME_DO_INDICE[itens[0].indiceId] ?? nome}
                    </span>
                    <span className="text-sm text-slate-600 tabular-nums">
                      {itens.length} {itens.length === 1 ? 'indicador' : 'indicadores'}
                    </span>
                  </span>
                }
              >
                <ul className="pl-3 sm:pl-5 border-l-2 border-slate-200 divide-y divide-slate-200">
                  {itens.map((item) => (
                    <Dobra
                      key={item.id}
                      cabeca={
                        <span className="flex-1 min-w-0">
                          <span className="block text-base font-medium text-slate-900 leading-snug">
                            {item.nome}
                          </span>
                          <span className="block text-sm text-slate-600">
                            {item.grupo}
                            {item.papelNaPasta === 'Corresponsável' &&
                              `, dividido com a ${item.pastaPrincipal}`}
                            {dadoCongelado(item.id) && ', número antigo'}
                          </span>
                          <span className="block text-sm font-semibold text-slate-800 tabular-nums empty:hidden">
                            {numeroNaLista(item)}
                          </span>
                        </span>
                      }
                    >
                      <div className="flex flex-wrap items-center gap-2 empty:hidden">
                        <SeloDesatualizado chave={item.id} />
                        <AcoesCongeladas chave={item.id} />
                        {podeEditar && !dadoCongelado(item.id) && (
                          <button
                            type="button"
                            onClick={() => onCriarMetaDoIndice(item)}
                            className={BOTAO}
                          >
                            {medidoDaArvore(item, medidos) ? 'Criar meta com a IA' : 'Criar meta'}
                          </button>
                        )}
                      </div>
                      {detalhe(item)}
                    </Dobra>
                  ))}
                </ul>
              </Dobra>
            ))}
          </ul>
        </div>
      )}

      {cobertura.itensExternos.length > 0 && (
        <div className="bg-slate-50 border border-slate-300/90 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setExternosAberto((prev) => !prev)}
            aria-expanded={externosAberto}
            className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-100/80 transition-colors"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <span className="text-slate-500 shrink-0 mt-0.5 sm:mt-0">
                {externosAberto ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </span>
              <Landmark className="w-4 h-4 text-slate-600 shrink-0 mt-0.5 sm:mt-0" />
              <div className="min-w-0">
                <span className="text-base font-semibold text-slate-900 block">
                    Fora do controle direto da Prefeitura ({cobertura.itensExternos.length})
                </span>
                <span className="text-xs text-slate-600 block">
                  Quem cuida é o órgão indicado em cada um. Não contam para a situação da Pasta.
                </span>
              </div>
            </div>
          </button>

          {externosAberto && (
            <div className="divide-y divide-slate-200/80 border-t border-slate-200 bg-white">
              {cobertura.itensExternos.map((ext) => (
                <div
                  key={ext.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-semibold text-slate-900">
                        {ext.nome}
                      </span>
                      <span className="px-1.5 py-0.5 text-xs font-mono font-semibold rounded border border-slate-200 bg-slate-100 text-slate-700">
                        {ext.indiceNome}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {ext.grupo} · Interface municipal ({ext.papelNaPasta}): {pastaSigla}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 bg-slate-100 text-slate-800">
                      <Landmark className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      <span>Atribuição: {ext.orgaoExterno ?? 'Órgão Externo'}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {comparativos.length > 0 && (
        <div id="comparar-cidades" className={`${CARTAO} scroll-mt-20`}>
          <h2 className={TITULO}>Comparar cidade por cidade</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Os indicadores da Pasta em cada fonte, com a lista completa de cidades.
          </p>
          <ul className="mt-2 -mb-2 divide-y divide-slate-200">
            {comparativos.map((dados) => (
              <Dobra
                key={`${dados.indice}-${comparacaoAberta}`}
                aberta={comparacaoAberta}
                cabeca={
                  <span className="flex-1 min-w-0 text-base font-semibold text-slate-900">
                    {dados === DADOS_OFICIAIS_RECENTES
                      ? 'Dados oficiais mais novos que os dos índices'
                      : dados.indice}
                  </span>
                }
              >
                <ComparativoIndicadoresPanel
                  dados={dados}
                  pastaFixa={pastaSigla}
                  titulo={
                    dados === DADOS_OFICIAIS_RECENTES
                      ? 'Dados oficiais mais novos que os dos índices'
                      : undefined
                  }
                  descricao={
                    dados === DADOS_OFICIAIS_RECENTES
                      ? 'Vêm direto das bases oficiais. O mesmo assunto pode aparecer nas outras tabelas com o ano que o índice usou.'
                      : undefined
                  }
                />
              </Dobra>
            ))}
          </ul>
        </div>
      )}

      {gaveta && (
        <GavetaOperacional
          item={gaveta}
          pastaSigla={pastaSigla}
          pastaNome={pastaNome}
          onFechar={() => setGaveta(null)}
        />
      )}
    </section>
  );
};
