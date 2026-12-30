import React, { useContext, useState } from 'react';
import { useAcompanhamento } from '../../data/acompanhamentoStore';
import { useCobrancas } from '../../data/cobrancasStore';
import { useImplantacao } from '../../data/implantacaoStore';
import type { ItemCoberturaPastaDetalhe } from '../../data/lacunasOperacionaisData';
import type { OkrSalvoPasta } from '../../data/okrsLocalStore';
import { getResumoOuvidoriaPorPasta } from '../../data/ouvidoria2025Data';
import { LinkInterno } from '../../navegacao/LinkInterno';
import type { ApiPrefeitaSemaforoPasta } from '../../services/api';
import {
  useArrecadacao,
  type CasoArrecadacao,
  type Investigacoes,
} from '../../services/arrecadacaoApi';
import {
  proximoPasso,
  resultadoPrincipal,
  ritmoDaMeta,
  tituloDasMetas,
  type AcaoPasso,
  type IndicadorDaTela,
  type PassoDaPasta,
  type RitmoMeta,
} from '../../utils/resumoPasta';
import { Protecao } from '../Protecao';
import { ListaCasos, casosDaGestao, useMetaDoCaso } from '../arrecadacao/CasosEmGestao';
import { LowPolyAssistant } from '../assistant/LowPolyAssistant';
import { AbrirDesatualizadosContext } from '../dados/DadoDesatualizado';
import { useEstadoMetas } from '../metas/AcessoMetas';
import { comUnidade, formatarPrazo } from '../metas/CamposMeta';
import { ABERTURA, BOTAO, CARTAO, LINK, TITULO } from '../prefeita/estilos';
import { LinhaIndicador } from './LinhaIndicador';

const RITMO: Record<NonNullable<RitmoMeta>, { nome: string; cor: string }> = {
  NO_RITMO: { nome: 'No ritmo', cor: 'bg-emerald-50 text-emerald-800' },
  FORA_DO_RITMO: { nome: 'Fora do ritmo', cor: 'bg-amber-50 text-amber-800' },
  SEM_MEDICAO: { nome: 'Sem medição', cor: 'bg-slate-100 text-slate-700' },
  VENCIDA: { nome: 'Prazo vencido', cor: 'bg-rose-50 text-rose-800' },
  CONGELADA: { nome: 'Número antigo', cor: 'bg-slate-100 text-slate-700' },
};

const Faixa: React.FC<{ passo: PassoDaPasta; onAgir: (acao: AcaoPasso) => void }> = ({
  passo,
  onAgir,
}) => (
  <section
    aria-label="Próximo passo"
    className={`${ABERTURA} flex flex-col lg:flex-row lg:items-center justify-between gap-5 lg:gap-8`}
  >
    <div className="min-w-0">
      <p className="text-sm font-semibold text-teal-300">Próximo passo</p>
      <h2 className="mt-1 text-2xl font-extrabold leading-tight text-balance">{passo.titulo}</h2>
      <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-slate-200">{passo.texto}</p>
    </div>
    <div className="shrink-0 flex flex-col gap-1">
      <button
        type="button"
        onClick={() => onAgir(passo.principal.acao)}
        className="min-h-12 px-6 text-base font-bold text-marinho bg-white hover:bg-slate-100 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {passo.principal.rotulo}
      </button>
      {passo.outro && (
        <button
          type="button"
          onClick={() => passo.outro && onAgir(passo.outro.acao)}
          className="min-h-11 px-3 text-sm font-semibold text-white underline underline-offset-2 hover:text-teal-100 rounded focus-visible:outline-2 focus-visible:outline-white"
        >
          {passo.outro.rotulo}
        </button>
      )}
    </div>
  </section>
);

const LinhaMeta: React.FC<{ meta: OkrSalvoPasta; onAbrir: () => void }> = ({ meta, onAbrir }) => {
  const kr = resultadoPrincipal(meta);
  const situacao = ritmoDaMeta(meta);
  const pct = kr?.progressoPct ?? null;
  const prazo = meta.prazo ? `, até ${formatarPrazo(meta.prazo)}` : '';
  const partes = kr && [
    kr.descricao.replace(/\.$/, ''),
    typeof kr.valorAtual === 'number' &&
      `${comUnidade(kr.valorAtual, kr.unidadeAlvo)}${kr.medidoEm ? ` em ${formatarPrazo(kr.medidoEm)}` : ''}`,
    typeof kr.valorAlvo === 'number' &&
      (typeof kr.valorInicial === 'number'
        ? `De ${comUnidade(kr.valorInicial, kr.unidadeAlvo)} para ${comUnidade(kr.valorAlvo, kr.unidadeAlvo)}${prazo}`
        : `Alvo de ${comUnidade(kr.valorAlvo, kr.unidadeAlvo)}${prazo}`),
  ].filter(Boolean);
  return (
    <li>
      <button
        type="button"
        onClick={onAbrir}
        className="group w-full py-3.5 text-left grid sm:grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 items-center rounded focus-visible:outline-2 focus-visible:outline-teal-700"
      >
        <span className="min-w-0">
          <span className="block text-base font-semibold text-slate-900 leading-snug group-hover:underline">
            {meta.objetivo}
          </span>
          {partes && (
            <span className="block mt-0.5 text-sm text-slate-600 leading-relaxed tabular-nums">
              {partes.join('. ')}.
            </span>
          )}
          {pct !== null && (
            <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="block h-2 w-48 rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
                <span className="block h-full bg-teal-700 rounded-full" style={{ width: `${pct}%` }} />
              </span>
              <span className="text-sm text-slate-700 tabular-nums">
                {comUnidade(Math.round(pct), '%')} do caminho até o alvo
              </span>
            </span>
          )}
        </span>
        {situacao && (
          <span
            className={`justify-self-start rounded-md px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${RITMO[situacao].cor}`}
          >
            {RITMO[situacao].nome}
          </span>
        )}
      </button>
    </li>
  );
};

/** Quantas metas cabem no Resumo; as demais ficam a um toque, na aba. */
const METAS_NO_RESUMO = 4;

export interface ResumoPastaProps {
  pastaSigla: string;
  codigoIbge: string | null;
  /** undefined enquanto não chega; null quando o servidor não respondeu. */
  leitura: ApiPrefeitaSemaforoPasta | null | undefined;
  /** false enquanto os indicadores medidos não chegam. */
  medidosLidos: boolean;
  comparados: IndicadorDaTela[];
  soNumero: IndicadorDaTela[];
  metas: OkrSalvoPasta[];
  itensDosIndices: ItemCoberturaPastaDetalhe[];
  podeEditar: boolean;
  onAgir: (acao: AcaoPasso) => void;
  onNavigateOuvidoria?: () => void;
  onAbrirCaso?: (casoId: string) => void;
}

const contar = (n: number, um: string, varios: string) =>
  n === 0 ? `nenhuma ${um}` : `${n} ${n === 1 ? um : varios}`;

const Resumo: React.FC<
  ResumoPastaProps & { casos: CasoArrecadacao[]; casosLidos: boolean }
> = ({
  pastaSigla,
  leitura,
  medidosLidos,
  comparados,
  soNumero,
  metas,
  itensDosIndices,
  podeEditar,
  casos,
  casosLidos,
  onAgir,
  onNavigateOuvidoria,
  onAbrirCaso,
}) => {
  const { conhecidas, situacao } = useEstadoMetas();
  const { cobrancas, leitura: leituraCobrancas } = useCobrancas();
  const { implantacao, leitura: leituraImplantacao } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const abrirDesatualizado = useContext(AbrirDesatualizadosContext);
  const metaDoCaso = useMetaDoCaso();
  const [rascunho, setRascunho] = useState<{ texto: string } | null>(null);

  const cobrancasDaPasta = cobrancas.filter(
    (c) => c.pastaSigla === pastaSigla && c.situacao !== 'ENCERRADA'
  );
  const nomes = new Map(
    implantacao?.candidatas.filter((c) => c.pastaSigla === pastaSigla).map((c) => [c.id, c.nome])
  );
  const confirmar = (implantacao?.prioridades ?? []).flatMap((prioridade) => {
    const nome = nomes.get(prioridade.id);
    return nome && prioridade.situacao === 'AGUARDANDO_PASTA' ? [{ prioridade, nome }] : [];
  });

  const semCodigo = situacao === 'sem_codigo';
  const falhou =
    leitura === null || leituraCobrancas === 'indisponivel' || leituraImplantacao === 'indisponivel';
  const carregando =
    leitura === undefined ||
    !medidosLidos ||
    !casosLidos ||
    !conhecidas ||
    leituraCobrancas === 'carregando' ||
    leituraImplantacao === 'carregando';
  // Um passo escolhido sem todos os dados poderia esconder uma cobrança.
  const passo =
    semCodigo || falhou || carregando
      ? null
      : proximoPasso({
          metas,
          cobrancas: cobrancasDaPasta,
          cobrancasDeMedicao: new Set(
            acompanhamento?.itens
              .filter((i) => i.tipo === 'MEDICAO' && i.fase !== 'ENCERRADA')
              .map((i) => i.chave)
          ),
          confirmar,
          comparados,
          soNumero,
          casosSemMeta: casos.filter((c) => metaDoCaso(c) === null),
          hoje: new Date(),
        });

  const agir = (acao: AcaoPasso) => {
    if (acao.tipo === 'VER_DESATUALIZADO') return abrirDesatualizado(acao.itemId);
    if (acao.tipo === 'VER_CASOS') {
      return document.getElementById('casos-arrecadacao')?.scrollIntoView({ block: 'start' });
    }
    if (acao.tipo === 'PEDIR_IDEIAS') {
      return setRascunho({
        texto: `Que números do trabalho da ${pastaSigla} podem virar a primeira meta da Pasta?`,
      });
    }
    onAgir(acao);
  };

  const abertas = metas.filter((m) => m.status !== 'CONCLUIDO');
  const concluidas = metas.length - abertas.length;
  const numeros = comparados.length > 0 ? comparados : soNumero;
  const divididos = itensDosIndices.filter((i) => i.papelNaPasta === 'Corresponsável');
  const dosIndices = divididos.length === itensDosIndices.length ? divididos : itensDosIndices;
  const ouvidoria = getResumoOuvidoriaPorPasta(pastaSigla);
  const verIndicadores = (
    <button type="button" onClick={() => agir({ tipo: 'VER_INDICADORES' })} className={`${LINK} min-h-11 sm:min-h-0`}>
      Ver todos os indicadores
    </button>
  );

  return (
    <div className="space-y-4">
      {passo ? (
        <Faixa passo={passo} onAgir={agir} />
      ) : (
        <section aria-label="Próximo passo" className={CARTAO} role="status">
          <h2 className={TITULO}>Próximo passo</h2>
          <p className="mt-1 text-sm sm:text-base text-slate-700">
            {semCodigo
              ? 'Informe o código de leitura, na aba Metas e projetos, para ver o que a Pasta tem a fazer.'
              : falhou
                ? 'Os dados da Pasta não carregaram, então o próximo passo não aparece. Atualize a página em um minuto.'
                : 'Buscando as metas e as cobranças da Pasta…'}
          </p>
          {semCodigo && (
            <button type="button" onClick={() => agir({ tipo: 'VER_METAS' })} className={`${BOTAO} mt-3`}>
              Informar o código
            </button>
          )}
        </section>
      )}

      {conhecidas &&
        leituraCobrancas === 'atualizada' &&
        (abertas.length === 0 ? (
          <section
            aria-label="Metas e cobranças"
            className="bg-white border border-slate-200 rounded-2xl px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="text-base text-slate-900">
              <strong className="font-semibold">Metas e cobranças:</strong>{' '}
              {cobrancasDaPasta.length === 0
                ? 'nenhuma meta e nenhuma cobrança em aberto.'
                : `nenhuma meta e ${contar(cobrancasDaPasta.length, 'cobrança em aberto', 'cobranças em aberto')}.`}
              {concluidas > 0 &&
                ` ${concluidas} ${concluidas === 1 ? 'meta concluída' : 'metas concluídas'}.`}
            </p>
            {podeEditar && passo && !passo.criaMeta && (
              <button
                type="button"
                onClick={() => agir({ tipo: 'CRIAR_META', indicador: null })}
                className={`${BOTAO} shrink-0`}
              >
                Nova meta
              </button>
            )}
          </section>
        ) : (
          <section className={CARTAO}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 className={TITULO}>{tituloDasMetas(abertas)}</h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {cobrancasDaPasta.length > 0 && (
                  <span className="rounded px-2.5 py-1 text-sm font-semibold bg-amber-50 text-amber-800">
                    {contar(cobrancasDaPasta.length, 'cobrança em aberto', 'cobranças em aberto')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => agir({ tipo: 'VER_METAS' })}
                  className={`${LINK} min-h-11 sm:min-h-0`}
                >
                  {abertas.length > METAS_NO_RESUMO
                    ? `Ver as ${metas.length} metas`
                    : 'Ver metas e projetos'}
                </button>
              </div>
            </div>
            <ul className="mt-1 -mb-2 divide-y divide-slate-200">
              {abertas.slice(0, METAS_NO_RESUMO).map((meta) => (
                <LinhaMeta
                  key={meta.id}
                  meta={meta}
                  onAbrir={() => agir({ tipo: 'ABRIR_META', metaId: meta.id })}
                />
              ))}
            </ul>
          </section>
        ))}

      {casos.length > 0 && onAbrirCaso && (
        <Protecao parte="os casos de Arrecadação">
          <section id="casos-arrecadacao" className={`${CARTAO} scroll-mt-20`}>
            <ListaCasos
              casos={casos}
              papel="PASTA"
              onAbrirCaso={onAbrirCaso}
              onAbrirMeta={(metaId) => agir({ tipo: 'ABRIR_META', metaId })}
            />
            <LinkInterno
              para={{ secao: 'arrecadacao' }}
              className={`${LINK} inline-flex items-center min-h-11 sm:min-h-8`}
            >
              Abrir Arrecadação
            </LinkInterno>
          </section>
        </Protecao>
      )}

      {numeros.length > 0 ? (
        <section className={CARTAO}>
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h2 className={TITULO}>Como está</h2>
            {verIndicadores}
          </div>
          <p className="mt-0.5 text-sm text-slate-600">
            {comparados.length === 0
              ? 'Números da Pasta, ainda sem comparação com outras cidades.'
              : comparados.every((i) => i.congelado)
                ? 'O número antigo segue à vista, mas não serve para meta nem cobrança.'
                : 'Alvo: o nível das 20% melhores entre as cidades de 500 mil a 1 milhão de habitantes.'}
          </p>
          <ul className="mt-1 -mb-2 divide-y divide-slate-200">
            {numeros.map((ind) => (
              <li key={ind.chave} className="py-3.5 flex">
                <LinhaIndicador indicador={ind} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        medidosLidos &&
        leitura &&
        dosIndices.length > 0 && (
          <section className={CARTAO}>
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <h2 className={TITULO}>
                {dosIndices === divididos ? 'Onde a Pasta ajuda outras' : 'O que os índices medem na Pasta'}
              </h2>
              {verIndicadores}
            </div>
            <p className="mt-0.5 text-sm text-slate-600">
              {contar(dosIndices.length, 'indicador', 'indicadores')} dos índices
              {dosIndices === divididos
                ? ' em que a Pasta divide a responsabilidade.'
                : ', ainda sem número próprio da Pasta.'}
            </p>
            <ul className="mt-1 -mb-2 divide-y divide-slate-200">
              {dosIndices.slice(0, 4).map((item) => (
                <li key={item.id} className="py-3">
                  <span className="block text-base font-semibold text-slate-900 leading-snug">
                    {item.nome}
                  </span>
                  <span className="block text-sm text-slate-600">{item.indiceNome}</span>
                </li>
              ))}
            </ul>
          </section>
        )
      )}

      <section
        aria-label="Ouvidoria 2025"
        className="bg-white border border-slate-200 rounded-2xl px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3"
      >
        <p className="text-base text-slate-900 tabular-nums">
          <strong className="font-semibold">Ouvidoria 2025:</strong>{' '}
          {ouvidoria.volumePrimeiroDespacho === null
            ? 'o relatório não separa as manifestações desta Pasta.'
            : `${ouvidoria.volumePrimeiroDespacho.toLocaleString('pt-BR')} manifestações, a ${ouvidoria.posicaoRankingPastas}ª Pasta com mais registros.`}
        </p>
        {onNavigateOuvidoria && (
          <button
            type="button"
            onClick={onNavigateOuvidoria}
            className={`${LINK} shrink-0 min-h-11 sm:min-h-0`}
          >
            Ver o que as pessoas pedem
          </button>
        )}
      </section>

      <Protecao parte="o assistente">
        <LowPolyAssistant
          pastaSigla={pastaSigla}
          semaforo={leitura ? [leitura] : undefined}
          rascunho={rascunho}
          proximoPasso={passo}
        />
      </Protecao>
    </div>
  );
};

const NENHUM_CASO: CasoArrecadacao[] = [];

const ResumoComCasos: React.FC<ResumoPastaProps & { codigoIbge: string }> = (props) => {
  const { dados, carregando } = useArrecadacao<Investigacoes>('investigacoes', {
    codigo_base: props.codigoIbge,
  });
  const metaDoCaso = useMetaDoCaso();
  return (
    <Resumo
      {...props}
      casos={casosDaGestao(dados, metaDoCaso)}
      casosLidos={dados !== null || !carregando}
    />
  );
};

/** Primeira aba da página da Pasta: o que fazer agora e como a Pasta está. */
export const ResumoPasta: React.FC<ResumoPastaProps & { comCasos: boolean }> = ({
  comCasos,
  ...props
}) =>
  comCasos && props.codigoIbge ? (
    <ResumoComCasos {...props} codigoIbge={props.codigoIbge} />
  ) : (
    <Resumo {...props} casos={NENHUM_CASO} casosLidos />
  );
