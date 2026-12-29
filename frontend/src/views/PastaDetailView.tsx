import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AbaPasta } from '../navegacao/rotas';
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import { Protecao } from '../components/Protecao';
import { PASTA_ARRECADACAO } from '../components/arrecadacao/CasosEmGestao';
import { PastaConsultorPanel } from '../components/governanca/PastaConsultorPanel';
import { useEstadoMetas } from '../components/metas/AcessoMetas';
import { FormularioMeta, type FormularioMetaProps } from '../components/metas/FormularioMeta';
import { contextoDaSugestao, contextoDoIndicador } from '../components/metas/contextoMeta';
import { IndicadoresPasta } from '../components/pasta/IndicadoresPasta';
import { MetasPasta } from '../components/pasta/MetasPasta';
import { ResumoPasta } from '../components/pasta/ResumoPasta';
import { SIGLA } from '../components/prefeita/estilos';
import { CONSULTORES_POR_PASTA } from '../data/consultores';
import {
  calcularLacunasOperacionais,
  getIndicadoresCoberturaPorPasta,
} from '../data/lacunasOperacionaisData';
import {
  OKRS_UPDATED_EVENT,
  carregarOkrs,
  getPastaPorSigla,
  versoesDasMetas,
  type OkrSalvoPasta,
} from '../data/okrsLocalStore';
import type { ApiPrefeitaSemaforoPasta } from '../services/api';
import { listarIndicadoresPropostaApi, type IndicadorParaProposta } from '../services/metasApi';
import { useAbaVisivel } from '../hooks/useAbaVisivel';
import { buscarAoConectar } from '../utils/buscarAoConectar';
import {
  COR_SITUACAO_PASTA,
  REGRA_SEMAFORO,
  ROTULO_SITUACAO_PASTA,
  carregarLeituraPastas,
} from '../utils/leituraPasta';
import {
  fraseDaSituacao,
  juntarIndicadores,
  type AcaoPasso,
  type IndicadorDaTela,
} from '../utils/resumoPasta';

export interface PastaDetailViewProps {
  pastaSigla: string;
  /** Sem aba, é o Resumo. */
  aba?: AbaPasta;
  onMudarAba: (aba: AbaPasta | undefined) => void;
  onVoltar: () => void;
  onNavigateOkrs?: (pastaSigla?: string) => void;
  onNavigateOuvidoria?: () => void;
  /** Abre um caso no módulo de Arrecadação. */
  onAbrirCaso?: (casoId: string) => void;
  breadcrumbPrefix?: string;
}

const NENHUM_MEDIDO: IndicadorParaProposta[] = [];

/** Página de uma Pasta: situação, próximo passo, metas e indicadores. */
export const PastaDetailView: React.FC<PastaDetailViewProps> = ({
  pastaSigla,
  aba,
  onMudarAba,
  onVoltar,
  onNavigateOkrs,
  onNavigateOuvidoria,
  onAbrirCaso,
  breadcrumbPrefix = 'Pastas e metas',
}) => {
  const { cidadeAtiva } = useCidadeAtiva();
  const siglaNorm = pastaSigla.trim().toUpperCase();
  const pastaInfo = useMemo(() => getPastaPorSigla(siglaNorm), [siglaNorm]);
  const consultorData = CONSULTORES_POR_PASTA[siglaNorm] ?? null;
  const { podeEditar } = useEstadoMetas();

  const [todosOkrs, setTodosOkrs] = useState<OkrSalvoPasta[]>(() => carregarOkrs());
  const [formulario, setFormulario] = useState<Omit<FormularioMetaProps, 'onFechar'> | null>(null);
  // undefined enquanto a leitura não chega; null quando o servidor não respondeu.
  const [leitura, setLeitura] = useState<ApiPrefeitaSemaforoPasta | null | undefined>(undefined);
  const [medidos, setMedidos] = useState<IndicadorParaProposta[] | null>(null);
  const [responderId, setResponderId] = useState<string | undefined>();
  const [rolarPara, setRolarPara] = useState<{ id: string } | null>(null);

  useEffect(() => {
    const syncOkrs = () => setTodosOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, syncOkrs);
    window.addEventListener('storage', syncOkrs);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, syncOkrs);
      window.removeEventListener('storage', syncOkrs);
    };
  }, []);

  useEffect(() => {
    setFormulario(null);
    setResponderId(undefined);
  }, [siglaNorm]);

  // A cor muda com prazo e situação das metas, então é relida quando alguma meta muda. O aviso de
  // atualização também sai quando as metas são só relidas: sem mudança, não há o que buscar.
  useEffect(() => {
    let ativo = true;
    let pedido = 0;
    let versoesLidas = versoesDasMetas();
    const ler = async (): Promise<boolean> => {
      const atual = ++pedido;
      const visao = await carregarLeituraPastas().catch(() => null);
      // Sem servidor, nenhuma cor é mostrada. Uma resposta antiga não cobre a mais nova.
      if (ativo && atual === pedido) {
        setLeitura(visao?.semaforo_pastas?.find((p) => p.sigla === siglaNorm) ?? null);
      }
      return visao !== null;
    };
    const aoMudarMetas = () => {
      const versoes = versoesDasMetas();
      if (versoes === versoesLidas) return;
      versoesLidas = versoes;
      void ler();
    };
    setLeitura(undefined);
    const parar = buscarAoConectar(ler);
    window.addEventListener(OKRS_UPDATED_EVENT, aoMudarMetas);
    return () => {
      ativo = false;
      parar();
      window.removeEventListener(OKRS_UPDATED_EVENT, aoMudarMetas);
    };
  }, [siglaNorm]);

  useEffect(() => {
    let ativo = true;
    setMedidos(null);
    const parar = buscarAoConectar(async () => {
      const lista = await listarIndicadoresPropostaApi(siglaNorm).catch(() => null);
      // Sem a lista, a meta ainda pode ser escrita à mão.
      if (ativo) setMedidos(lista ?? NENHUM_MEDIDO);
      return lista !== null;
    });
    return () => {
      ativo = false;
      parar();
    };
  }, [siglaNorm]);

  // Só depois de a aba aparecer o destino existe.
  useEffect(() => {
    if (rolarPara) document.getElementById(rolarPara.id)?.scrollIntoView({ block: 'start' });
  }, [rolarPara]);

  const cobertura = useMemo(
    () => getIndicadoresCoberturaPorPasta(calcularLacunasOperacionais(null), siglaNorm),
    [siglaNorm]
  );
  const { comparados, soNumero } = useMemo(
    () => juntarIndicadores(leitura ?? null, medidos ?? NENHUM_MEDIDO),
    [leitura, medidos]
  );
  const okrsDaPasta = useMemo(
    () => todosOkrs.filter((o) => o.pastaSigla === siglaNorm),
    [todosOkrs, siglaNorm]
  );

  const irParaMetas = (destino?: string) => {
    onMudarAba('metas');
    if (destino) setRolarPara({ id: destino });
  };
  const abrirMeta = (id: string) => irParaMetas(`meta-${id}`);
  const abrirNovaMeta = () => setFormulario({ pastaSigla: siglaNorm });
  const criarMetaDoIndicador = (ind: IndicadorDaTela) =>
    setFormulario({
      pastaSigla: siglaNorm,
      contexto: {
        origem: 'MANUAL',
        indicadorId: ind.chave,
        indicadorNome: ind.nome,
        indicadorPropostaId: ind.medido?.id ?? null,
      },
    });

  const agir = (acao: AcaoPasso) => {
    switch (acao.tipo) {
      case 'RESPONDER':
        setResponderId(acao.cobrancaId);
        return irParaMetas(`cobranca-${acao.cobrancaId}`);
      case 'VER_COBRANCA':
        setResponderId(undefined);
        return irParaMetas(`cobranca-${acao.cobrancaId}`);
      case 'CONFIRMAR':
        return irParaMetas('confirmar-metas');
      case 'ABRIR_META':
        return abrirMeta(acao.metaId);
      case 'VER_METAS':
        return irParaMetas('abas-da-pasta');
      case 'VER_INDICADORES':
        onMudarAba('arvore');
        return setRolarPara({ id: 'abas-da-pasta' });
      case 'ABRIR_CASO':
        return onAbrirCaso?.(acao.casoId);
      case 'CRIAR_META':
        // Sem poder editar, a aba de metas mostra onde informar o código.
        if (!podeEditar) return irParaMetas('abas-da-pasta');
        return acao.indicador ? criarMetaDoIndicador(acao.indicador) : abrirNovaMeta();
    }
  };

  const abaAtiva = aba === 'comparar' ? 'arvore' : aba;
  const abasRef = useAbaVisivel<HTMLDivElement>(abaAtiva);
  const abas: Array<{ id: AbaPasta | undefined; nome: string }> = [
    { id: undefined, nome: 'Resumo' },
    { id: 'metas', nome: 'Metas e projetos' },
    { id: 'arvore', nome: 'Indicadores' },
    ...(consultorData || aba === 'consultor'
      ? [{ id: 'consultor' as const, nome: 'Estudo da IA' }]
      : []),
  ];

  return (
    <div className="space-y-4">
      <header className="space-y-1.5">
        <button
          type="button"
          onClick={onVoltar}
          className="inline-flex items-center gap-1.5 min-h-11 sm:min-h-7 text-sm font-semibold text-teal-700 hover:text-teal-900 hover:underline rounded focus-visible:outline-2 focus-visible:outline-teal-700"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {breadcrumbPrefix}
        </button>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {pastaInfo.nome} <span className={`${SIGLA} sm:text-sm tracking-normal`}>{siglaNorm}</span>
          </h1>
          {leitura && (
            <span
              title={REGRA_SEMAFORO}
              className={`rounded px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${COR_SITUACAO_PASTA[leitura.semaforo_status].fundo} ${COR_SITUACAO_PASTA[leitura.semaforo_status].texto}`}
            >
              {ROTULO_SITUACAO_PASTA[leitura.semaforo_status]}
            </span>
          )}
        </div>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          {leitura
            ? fraseDaSituacao(leitura)
            : leitura === null
              ? 'A situação da Pasta não carregou.'
              : 'Buscando a situação da Pasta…'}
        </p>
      </header>

      <AvisoModeloReferenciaBanner />

      <div
        id="abas-da-pasta"
        ref={abasRef}
        role="tablist"
        aria-label={`Partes da página da ${siglaNorm}`}
        className="scroll-mt-20 flex gap-x-5 sm:gap-x-6 overflow-x-auto [scrollbar-width:none] border-b border-slate-300"
      >
        {abas.map(({ id, nome }) => (
          <button
            key={nome}
            type="button"
            role="tab"
            aria-selected={abaAtiva === id}
            onClick={() => {
              setResponderId(undefined);
              onMudarAba(id);
            }}
            className={`min-h-11 text-sm sm:text-base font-semibold whitespace-nowrap border-b-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-700 ${
              abaAtiva === id
                ? 'border-teal-700 text-teal-700'
                : 'border-transparent text-slate-700 hover:text-slate-900'
            }`}
          >
            {nome}
          </button>
        ))}
      </div>

      <Protecao parte="esta parte da Pasta" chave={`${siglaNorm}-${aba}`}>
        {abaAtiva === undefined && (
          <ResumoPasta
            key={siglaNorm}
            comCasos={siglaNorm === PASTA_ARRECADACAO}
            pastaSigla={siglaNorm}
            codigoIbge={cidadeAtiva.codigoIbge}
            leitura={leitura}
            medidosLidos={medidos !== null}
            comparados={comparados}
            soNumero={soNumero}
            metas={okrsDaPasta}
            itensDosIndices={cobertura.itens}
            podeEditar={podeEditar}
            onAgir={agir}
            onNavigateOuvidoria={onNavigateOuvidoria}
            onAbrirCaso={onAbrirCaso}
          />
        )}

        {abaAtiva === 'metas' && (
          <MetasPasta
            key={siglaNorm}
            pastaSigla={siglaNorm}
            metas={okrsDaPasta}
            responderId={responderId}
            onAbrirMeta={abrirMeta}
            onCriarMeta={abrirNovaMeta}
            onEditarMeta={(okr) => setFormulario({ pastaSigla: siglaNorm, okr })}
            onNavigateOkrs={onNavigateOkrs && (() => onNavigateOkrs())}
          />
        )}

        {abaAtiva === 'arvore' && (
          <IndicadoresPasta
            key={siglaNorm}
            pastaSigla={siglaNorm}
            pastaNome={pastaInfo.nome}
            podeEditar={podeEditar}
            cobertura={cobertura}
            comparados={comparados}
            soNumero={soNumero}
            medidos={medidos ?? NENHUM_MEDIDO}
            metas={okrsDaPasta}
            comparacaoAberta={aba === 'comparar'}
            onCriarMeta={criarMetaDoIndicador}
            onCriarMetaDoIndice={(item) =>
              setFormulario({
                pastaSigla: siglaNorm,
                contexto: contextoDoIndicador(item, medidos ?? NENHUM_MEDIDO),
              })
            }
          />
        )}

        {abaAtiva === 'consultor' &&
          (consultorData ? (
            <PastaConsultorPanel
              data={consultorData}
              municipioReferencia={cidadeAtiva.nome}
              ocultarAvisoCidadeReferencia
              onUsarOkr={(okr) =>
                setFormulario({ pastaSigla: siglaNorm, contexto: contextoDaSugestao(okr) })
              }
            />
          ) : (
            <p className="bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-700">
              O estudo da IA para a {siglaNorm} ainda não foi preparado. A comparação com outras
              cidades está na aba Indicadores.
            </p>
          ))}
      </Protecao>

      {formulario && (
        <FormularioMeta
          {...formulario}
          pastaFixa
          onFechar={() => setFormulario(null)}
          onSalvo={(id) => abrirMeta(id)}
        />
      )}
    </div>
  );
};
