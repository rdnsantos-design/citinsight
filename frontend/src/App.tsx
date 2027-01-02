import { Fragment, Suspense, useCallback, useEffect, useMemo } from 'react';
import { Download, FileText } from 'lucide-react';
import { BarraCelular } from './components/BarraCelular';
import { BarraModulos } from './components/BarraModulos';
import { Sidebar } from './components/Sidebar';
import { AbrirDesatualizadosContext } from './components/dados/DadoDesatualizado';
import { getIndiceCatalogoParaCidade } from './data/indicesCatalogoHome';
import { LinkInterno } from './navegacao/LinkInterno';
import { MODULOS, itemDaRota, nomeDaSecao, temVisualNovo } from './navegacao/modulos';
import { navegar, useEndereco } from './navegacao/navegador';
import {
  lerEndereco,
  montarEndereco,
  type AbaComparar,
  type AbaTecnico,
  type Rota,
} from './navegacao/rotas';
import { telaSobDemanda } from './navegacao/telaSobDemanda';
import { FaixaApresentacao } from './components/apresentacao/ModoApresentacao';
import { AvisoServidor } from './components/AvisoServidor';
import { Protecao } from './components/Protecao';
import { sincronizarComCodigo, sincronizarMetas } from './data/okrsLocalStore';
import { CODIGO_ACESSO_EVENT } from './services/api';
import { SERVIDOR_CONECTADO_EVENT, useCitinsightData } from './hooks/useCitinsightData';
import { CidadeProvider, useCidadeAtiva } from './context/CidadeContext';

const OverviewView = telaSobDemanda(() =>
  import('./components/OverviewView').then((m) => m.OverviewView)
);
const BenchmarkingView = telaSobDemanda(() =>
  import('./components/BenchmarkingView').then((m) => m.BenchmarkingView)
);
const EficienciaGastoView = telaSobDemanda(() =>
  import('./components/EficienciaGastoView').then((m) => m.EficienciaGastoView)
);
const SeriesHistoricasView = telaSobDemanda(() =>
  import('./components/SeriesHistoricasView').then((m) => m.SeriesHistoricasView)
);
const RelatorioFepeseView = telaSobDemanda(() =>
  import('./components/RelatorioFepeseView').then((m) => m.RelatorioFepeseView)
);
const AuditoriaOnda1View = telaSobDemanda(() =>
  import('./components/AuditoriaOnda1View').then((m) => m.AuditoriaOnda1View)
);
const IndicesView = telaSobDemanda(() =>
  import('./views/IndicesView').then((m) => m.IndicesView)
);
const IndiceDetalheView = telaSobDemanda(() =>
  import('./views/IndiceDetalheView').then((m) => m.IndiceDetalheView)
);
const VisaoPrefeitaView = telaSobDemanda(() =>
  import('./views/VisaoPrefeitaView').then((m) => m.VisaoPrefeitaView)
);
const ImplantacaoView = telaSobDemanda(() =>
  import('./views/ImplantacaoView').then((m) => m.ImplantacaoView)
);
const AcompanhamentoView = telaSobDemanda(() =>
  import('./views/AcompanhamentoView').then((m) => m.AcompanhamentoView)
);
const PastaDetailView = telaSobDemanda(() =>
  import('./views/PastaDetailView').then((m) => m.PastaDetailView)
);
const MetaView = telaSobDemanda(() => import('./views/MetaView').then((m) => m.MetaView));
const PastasEMetasView = telaSobDemanda(() =>
  import('./views/PastasEMetasView').then((m) => m.PastasEMetasView)
);
const ColegiadoView = telaSobDemanda(() =>
  import('./views/ColegiadoView').then((m) => m.ColegiadoView)
);
const StatusBancoView = telaSobDemanda(() =>
  import('./views/StatusBancoView').then((m) => m.StatusBancoView)
);
const ArrecadacaoView = telaSobDemanda(() =>
  import('./views/ArrecadacaoView').then((m) => m.ArrecadacaoView)
);
const JornadaLaboratorioView = telaSobDemanda(() =>
  import('./views/JornadaLaboratorioView').then((m) => m.JornadaLaboratorioView)
);
const JornadaSeasView = telaSobDemanda(() =>
  import('./views/JornadaSeasView').then((m) => m.JornadaSeasView)
);
const CidadaoJornadasView = telaSobDemanda(() =>
  import('./views/CidadaoJornadasView').then((m) => m.CidadaoJornadasView)
);
const OrientacaoNaEntradaView = telaSobDemanda(() =>
  import('./views/OrientacaoNaEntradaView').then((m) => m.OrientacaoNaEntradaView)
);
const CidadaoOportunidadesView = telaSobDemanda(() =>
  import('./views/CidadaoOportunidadesView').then((m) => m.CidadaoOportunidadesView)
);
const CidadaoCartaView = telaSobDemanda(() =>
  import('./views/CidadaoCartaView').then((m) => m.CidadaoCartaView)
);
const ServicoObservadoView = telaSobDemanda(() =>
  import('./views/ServicoObservadoView').then((m) => m.ServicoObservadoView)
);
const CidadaoView = telaSobDemanda(() =>
  import('./views/CidadaoView').then((m) => m.CidadaoView)
);
const EleicoesView = telaSobDemanda(() =>
  import('./views/EleicoesView').then((m) => m.EleicoesView)
);
const PercepcaoView = telaSobDemanda(() =>
  import('./views/PercepcaoView').then((m) => m.PercepcaoView)
);
const OuvidoriaView = telaSobDemanda(() =>
  import('./views/OuvidoriaView').then((m) => m.OuvidoriaView)
);
const DadosDesatualizadosView = telaSobDemanda(() =>
  import('./views/DadosDesatualizadosView').then((m) => m.DadosDesatualizadosView)
);
const EtlPanelView = telaSobDemanda(() =>
  import('./components/EtlPanelView').then((m) => m.EtlPanelView)
);

const Abrindo = () => (
  <p role="status" className="text-sm text-slate-600">
    Abrindo…
  </p>
);

type RotaComPasta = Extract<Rota, { abaPasta?: unknown }>;

interface PassoTrilha {
  nome: string;
  /** Sem rota, é a tela aberta. */
  para?: Rota;
  sigla?: boolean;
}

/** Caminho no topo da tela, da parte do menu até a tela aberta. */
function montarTrilha(
  rota: Rota | null,
  nomeDoIndice: string | null,
  itemAtivo: string | null
): PassoTrilha[] {
  if (!rota) return [{ nome: 'Página não encontrada' }];
  if (rota.secao === 'desatualizados') return [{ nome: 'Dados desatualizados' }];
  if (rota.secao === 'arrecadacao' || rota.secao === 'cidadao') {
    const { nome, menu } = MODULOS[rota.secao];
    return [{ nome }, { nome: menu.find((item) => item.id === itemAtivo)?.nome ?? nome }];
  }
  if (rota.secao === 'prefeita' && (rota.implantacao || rota.acompanhamento)) {
    return [{ nome: MODULOS.gestao.menu.find((item) => item.id === itemAtivo)?.nome ?? '' }];
  }
  const indice = rota.secao === 'prefeita' ? rota.indice : undefined;
  const pasta = 'pasta' in rota ? rota.pasta : undefined;
  const trilha: PassoTrilha[] = [
    { nome: nomeDaSecao(rota.secao), ...((indice || pasta) && { para: { secao: rota.secao } }) },
  ];
  if (indice && nomeDoIndice) {
    trilha.push({ nome: nomeDoIndice, ...(pasta && { para: { secao: 'prefeita', indice } }) });
  }
  if (pasta) trilha.push({ nome: pasta, sigla: true });
  return trilha;
}

const abrirOuvidoria = () => navegar({ secao: 'ouvidoria' });
const abrirCaso = (caso: string) => navegar({ secao: 'arrecadacao', caso });
const abrirMetas = (filtro?: string) => navegar({ secao: 'pastas', aba: 'metas', filtro });
const abrirTecnico = (aba: AbaTecnico) => navegar({ secao: 'tecnico', aba });
const abrirComparar = (aba: AbaComparar) => navegar({ secao: 'benchmarking', aba });

function AppShell() {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();

  const { endereco, fundo, modulo, veioDe } = useEndereco();
  const rotaAberta = useMemo(() => lerEndereco(endereco), [endereco]);
  const desatualizados = rotaAberta?.secao === 'desatualizados' ? rotaAberta : null;
  // Embaixo da página de dados desatualizados, a tela de antes fica montada, com os filtros dela.
  const enderecoDaTela = desatualizados ? (fundo ?? '/') : endereco;
  const rota = useMemo(() => lerEndereco(enderecoDaTela), [enderecoDaTela]);

  const secao = rota?.secao === 'desatualizados' ? null : (rota?.secao ?? null);
  const indiceAberto = rota?.secao === 'prefeita' ? (rota.indice ?? null) : null;
  const nomeDoIndice = indiceAberto
    ? getIndiceCatalogoParaCidade(indiceAberto, cidadeAtiva).nome
    : null;
  const itemAtivo = itemDaRota(rota, ehJoinville);
  const trilha = montarTrilha(rotaAberta, nomeDoIndice, itemAtivo);
  // Estas telas têm título e botões próprios; a barra do topo só repetiria.
  const semBarraNoTopo =
    !desatualizados &&
    rota !== null &&
    (['/', '/acompanhamento'].includes(montarEndereco(rota)) ||
      rota.secao === 'colegiado' ||
      rota.secao === 'banco' ||
      rota.secao === 'eleicoes' ||
      rota.secao === 'arrecadacao' ||
      rota.secao === 'cidadao' ||
      (rota.secao === 'pastas' && !rota.pasta));

  const visualNovo = rota !== null && temVisualNovo(rota, ehJoinville);

  const titulo = trilha.map((passo) => passo.nome).reverse().join(' · ');
  useEffect(() => {
    document.title = `${titulo} | CitInsight`;
  }, [titulo]);

  const abrirDesatualizados = useCallback(
    (item?: string) => navegar({ secao: 'desatualizados', item }),
    []
  );
  // Com a tela de antes no histórico, voltar por ele devolve também a rolagem.
  const voltarDosDesatualizados = () =>
    fundo ? window.history.back() : navegar({ secao: 'prefeita' });

  useEffect(() => {
    void sincronizarMetas();
    const aoConectar = () => void sincronizarMetas();
    const aoInformarCodigo = () => void sincronizarComCodigo();
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, aoConectar);
    window.addEventListener(CODIGO_ACESSO_EVENT, aoInformarCodigo);
    return () => {
      window.removeEventListener(SERVIDOR_CONECTADO_EVENT, aoConectar);
      window.removeEventListener(CODIGO_ACESSO_EVENT, aoInformarCodigo);
    };
  }, []);

  const {
    mode,
    etlTokenRequerido,
    municipios,
    medicoes,
    auditoriaOnda1,
    lastSyncLabel,
    isRefreshing,
    reconectando,
    tentarReconectar,
    syncWithApi,
  } = useCitinsightData();

  const handleExportBenchmarkCsv = () => {
    const header = [
      'codigo_ibge',
      'municipio',
      'uf',
      'ano_populacao_ibge',
      'populacao_estimada',
      'receita_per_capita',
      'despesa_per_capita',
      'investimento_per_capita',
      'coleta_esgoto_pct',
      'ideb_anos_iniciais',
      'ideb_anos_finais',
      'cobertura_atencao_basica_pct',
      'indice_transparencia_tcesc',
      'pct_despesa_ti_126',
      'banda_larga_fixa_scm_100hab',
      'banda_larga_movel_smp_100hab',
      'tempo_abertura_empresas_horas',
    ];
    const rows = municipios.map((m) => [
      m.codigo_ibge,
      `"${m.nome}"`,
      m.uf,
      m.ano_populacao_ibge,
      m.populacao_estimada,
      m.receita_per_capita ?? '',
      m.despesa_per_capita ?? '',
      m.investimento_per_capita ?? '',
      m.coleta_esgoto_pct ?? '',
      m.ideb_anos_iniciais ?? '',
      m.ideb_anos_finais ?? '',
      m.cobertura_atencao_basica_pct ?? '',
      m.indice_transparencia_tcesc ?? '',
      m.pct_despesa_ti_126 ?? '',
      m.banda_larga_fixa_scm_100hab ?? '',
      m.banda_larga_movel_smp_100hab ?? '',
      m.tempo_abertura_empresas_horas ?? '',
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'citinsight-joinville-benchmarking.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const paginaDaPasta = (rotaDaPasta: RotaComPasta, pasta: string, caminho: string) => (
    <PastaDetailView
      pastaSigla={pasta}
      aba={rotaDaPasta.abaPasta}
      onMudarAba={(aba) =>
        navegar(
          { ...rotaDaPasta, abaPasta: aba },
          { manterRolagem: true }
        )
      }
      breadcrumbPrefix={caminho}
      onVoltar={() => navegar({ ...rotaDaPasta, pasta: undefined, abaPasta: undefined })}
      onNavigateOkrs={abrirMetas}
      onAbrirCaso={abrirCaso}
      onNavigateOuvidoria={abrirOuvidoria}
    />
  );

  return (
    <div
      className={`min-h-screen flex flex-col print:bg-white text-slate-900 ${visualNovo ? 'visual-novo bg-fundo' : 'bg-[#F8FAFC]'}`}
    >
      <BarraModulos modulo={modulo} />
      <FaixaApresentacao />
      <div className="flex flex-1">
      <Sidebar modulo={modulo} ativo={itemAtivo} />

      <div className="flex-1 flex flex-col min-w-0">
        {!semBarraNoTopo && (
        <header className="print:hidden sticky top-14 lg:top-18 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <nav aria-label="Caminho de navegação" className="flex items-center gap-2 text-sm min-w-0">
              <span className={`text-slate-500 whitespace-nowrap shrink-0 ${trilha.length > 1 ? 'max-sm:hidden' : ''}`}>
                {cidadeAtiva.nome}
              </span>
              {trilha.map((passo, i) => (
                <Fragment key={passo.nome}>
                  <span
                    aria-hidden="true"
                    className={`text-slate-300 ${i === 0 && trilha.length > 1 ? 'max-sm:hidden' : ''}`}
                  >
                    /
                  </span>
                  {passo.para ? (
                    <LinkInterno
                      para={passo.para}
                      className="text-slate-600 hover:text-teal-800 font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 rounded truncate max-w-[200px]"
                    >
                      {passo.nome}
                    </LinkInterno>
                  ) : (
                    <span
                      className={`font-semibold text-slate-900 truncate ${passo.sigla ? 'font-mono' : ''}`}
                    >
                      {passo.nome}
                    </span>
                  )}
                </Fragment>
              ))}
            </nav>
          </div>

          {!desatualizados && secao !== null && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => abrirTecnico('relatorio')}
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <FileText className="w-3.5 h-3.5 text-teal-700" />
                Relatório FEPESE
              </button>

              <button
                type="button"
                onClick={handleExportBenchmarkCsv}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-teal-600 hover:text-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
              >
                <Download className="w-3.5 h-3.5 text-teal-700" />
                <span className="hidden sm:inline">Exportar CSV</span>
                <span className="sm:hidden">CSV</span>
              </button>
            </div>
          )}
        </header>
        )}

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-28 lg:pb-10 print:max-w-none print:px-0 print:py-0">
          {desatualizados && (
            <Protecao parte="os dados desatualizados">
              <Suspense fallback={<Abrindo />}>
                <DadosDesatualizadosView
                  foco={desatualizados.item ?? null}
                  onVoltar={voltarDosDesatualizados}
                />
              </Suspense>
            </Protecao>
          )}
          <AbrirDesatualizadosContext.Provider value={abrirDesatualizados}>
          <div hidden={desatualizados !== null}>
          <Protecao parte="esta tela" chave={enderecoDaTela}>
          <Suspense fallback={<Abrindo />}>
          {/* A aba de metas mostra a última lista recebida, e Arrecadação só mostra o que vem do
              servidor: as duas têm aviso próprio. */}
          {mode !== 'live' && !(rota?.secao === 'pastas' && rota.aba === 'metas') && secao !== 'arrecadacao' && secao !== 'banco' && secao !== 'eleicoes' && (
            <AvisoServidor tentando={reconectando} onTentar={tentarReconectar} />
          )}
          {!rota && (
            <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2.5">
              <h1 className="text-base font-semibold text-slate-900">Esta página não existe</h1>
              <p className="text-sm text-slate-600">
                Confira o endereço ou volte para a{' '}
                <LinkInterno
                  para={{ secao: 'prefeita' }}
                  className="font-semibold text-teal-800 underline"
                >
                  Visão da Prefeita
                </LinkInterno>
                .
              </p>
            </section>
          )}

          {rota?.secao === 'prefeita' &&
            (rota.pasta ? (
              paginaDaPasta(
                rota,
                rota.pasta,
                nomeDoIndice ? `${nomeDoIndice} / Pastas` : 'Visão da Prefeita / Pastas'
              )
            ) : rota.indice ? (
              <IndiceDetalheView
                indiceId={rota.indice}
                onVoltar={() => navegar({ secao: 'prefeita' })}
                onNavigateIndicesTab={(aba) => navegar({ secao: 'indices', aba })}
                onOpenPasta={(pasta) => navegar({ secao: 'prefeita', indice: rota.indice, pasta })}
              />
            ) : rota.implantacao ? (
              <ImplantacaoView onVoltar={() => navegar({ secao: 'prefeita' })} />
            ) : rota.acompanhamento ? (
              <AcompanhamentoView
                onAbrirImplantacao={() => navegar({ secao: 'prefeita', implantacao: true })}
                onSelectPasta={(pasta) => navegar({ secao: 'prefeita', pasta })}
              />
            ) : (
              <VisaoPrefeitaView
                onAbrirAcompanhamento={() => navegar({ secao: 'prefeita', acompanhamento: true })}
                onAbrirImplantacao={() => navegar({ secao: 'prefeita', implantacao: true })}
                servidorConectado={mode === 'live'}
                onSelectIndice={(indice) => navegar({ secao: 'prefeita', indice })}
                onSelectPasta={(pasta) => navegar({ secao: 'prefeita', pasta })}
                onNavigateIndicesTab={(aba) => navegar({ secao: 'indices', aba })}
                onExportBenchmarkCsv={handleExportBenchmarkCsv}
                onNavigateRelatorioFepese={() => abrirTecnico('relatorio')}
                onAbrirPastas={() => navegar({ secao: 'pastas' })}
                onAbrirArrecadacao={() => navegar({ secao: 'arrecadacao' })}
                onAbrirCaso={abrirCaso}
                onAbrirMeta={(meta) => navegar({ secao: 'pastas', aba: 'metas', meta })}
              />
            ))}

          {rota?.secao === 'colegiado' && (
            <ColegiadoView
              onAbrirImplantacao={() => navegar({ secao: 'prefeita', implantacao: true })}
            />
          )}

          {rota?.secao === 'banco' && <StatusBancoView />}

          {rota?.secao === 'eleicoes' && <EleicoesView />}

          {rota?.secao === 'ouvidoria' &&
            (rota.pasta ? (
              paginaDaPasta(rota, rota.pasta, 'Ouvidoria / Pastas')
            ) : (
              <OuvidoriaView onSelectPasta={(pasta) => navegar({ secao: 'ouvidoria', pasta })} />
            ))}

          {rota?.secao === 'indices' && (
            <IndicesView
              aba={rota.aba}
              onMudarAba={(aba) => navegar({ secao: 'indices', aba }, { manterRolagem: true })}
            />
          )}

          {rota?.secao === 'pastas' && (
            <PastasEMetasView
              servidorConectado={mode === 'live'}
              aba={rota.aba}
              filtroMetas={rota.filtro ?? ''}
              onFiltrarMetas={(sigla) =>
                navegar(
                  { secao: 'pastas', aba: 'metas', filtro: sigla || undefined },
                  { substituir: true, manterRolagem: true }
                )
              }
              paginaAberta={
                rota.pasta ? (
                  paginaDaPasta(rota, rota.pasta, 'Pastas e metas')
                ) : rota.meta ? (
                  <MetaView key={rota.meta} metaId={rota.meta} veioDe={veioDe} />
                ) : null
              }
              onSelectPasta={(pasta) => navegar({ secao: 'pastas', pasta })}
              onAbrirMetas={abrirMetas}
            />
          )}

          {rota?.secao === 'arrecadacao' && (
            <ArrecadacaoView
              aba={rota.aba}
              caso={rota.caso}
              onAbrirCaso={abrirCaso}
            />
          )}

          {rota?.secao === 'cidadao' &&
            (rota.aba === 'percepcao' ? (
              <PercepcaoView />
            ) : rota.entrega ? (
              <OrientacaoNaEntradaView />
            ) : rota.aba === 'oportunidades' ? (
              <CidadaoOportunidadesView />
            ) : rota.jornada === 'abordagem-social' ? (
              <JornadaSeasView />
            ) : rota.jornada ? (
              <JornadaLaboratorioView />
            ) : rota.aba === 'jornadas' ? (
              <CidadaoJornadasView />
            ) : rota.aba ? (
              <CidadaoCartaView key={rota.grupo} aba={rota.aba} grupo={rota.grupo} />
            ) : rota.ficha ? (
              <ServicoObservadoView key={rota.ficha} id={rota.ficha} />
            ) : (
              <CidadaoView servicoId={rota.servico} />
            ))}

          {rota?.secao === 'benchmarking' && (
            <div className="space-y-6">
              <div className="print:hidden flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
                {(
                  [
                    { id: 'nacional', label: 'Benchmarking Nacional' },
                    { id: 'eficiencia', label: 'Eficiência do Gasto (Proxy)' },
                    { id: 'series', label: 'Séries Históricas (2019–2025)' },
                    { id: 'duas_torres', label: 'Visão Geral (Duas Torres)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      navegar({ secao: 'benchmarking', aba: tab.id }, { manterRolagem: true })
                    }
                    className={`max-lg:min-h-10 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      (rota.aba ?? 'nacional') === tab.id
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {(rota.aba ?? 'nacional') === 'nacional' && (
                <BenchmarkingView
                  municipios={municipios}
                  medicoes={medicoes}
                  onNavigateAuditoria={() => abrirTecnico('auditoria')}
                />
              )}
              {(rota.aba ?? 'nacional') === 'eficiencia' && (
                <EficienciaGastoView municipios={municipios} medicoes={medicoes} />
              )}
              {(rota.aba ?? 'nacional') === 'series' && (
                <SeriesHistoricasView
                  municipios={municipios}
                  medicoes={medicoes}
                  onNavigateAuditoria={() => abrirTecnico('auditoria')}
                />
              )}
              {(rota.aba ?? 'nacional') === 'duas_torres' && (
                <OverviewView
                  municipios={municipios}
                  medicoes={medicoes}
                  auditoria={auditoriaOnda1}
                  lastSyncLabel={lastSyncLabel}
                  onNavigateBenchmarking={() => abrirComparar('nacional')}
                  onNavigateOkrs={() => abrirMetas()}
                  onNavigateAuditoria={() => abrirTecnico('auditoria')}
                />
              )}
            </div>
          )}

          {rota?.secao === 'tecnico' && (
            <div className="space-y-6">
              <div className="print:hidden flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
                {(
                  [
                    { id: 'relatorio', label: 'Relatório FEPESE (PDF)' },
                    { id: 'auditoria', label: 'Auditoria Onda 1' },
                    { id: 'etl', label: 'Pipeline ETL e API' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => navegar({ secao: 'tecnico', aba: tab.id }, { manterRolagem: true })}
                    className={`max-lg:min-h-10 px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      (rota.aba ?? 'relatorio') === tab.id
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {(rota.aba ?? 'relatorio') === 'relatorio' && (
                <RelatorioFepeseView
                  mode={mode}
                  municipios={municipios}
                  medicoes={medicoes}
                  auditoria={auditoriaOnda1}
                  lastSyncLabel={lastSyncLabel}
                  onBack={() => navegar({ secao: 'prefeita' })}
                />
              )}
              {(rota.aba ?? 'relatorio') === 'auditoria' && (
                <AuditoriaOnda1View
                  mode={mode}
                  municipios={municipios}
                  medicoes={medicoes}
                  auditoria={auditoriaOnda1}
                  isRefreshing={isRefreshing}
                  onRefresh={syncWithApi}
                  onNavigateBenchmarking={() => abrirComparar('nacional')}
                  onNavigateEtl={() => abrirTecnico('etl')}
                />
              )}
              {(rota.aba ?? 'relatorio') === 'etl' && (
                <EtlPanelView
                  mode={mode}
                  etlTokenRequerido={etlTokenRequerido}
                  municipios={municipios}
                  medicoes={medicoes}
                  lastSyncLabel={lastSyncLabel}
                  isRefreshing={isRefreshing}
                  onRefresh={syncWithApi}
                />
              )}
            </div>
          )}
          </Suspense>
          </Protecao>
          </div>
          </AbrirDesatualizadosContext.Provider>
        </main>
      </div>
      </div>
      <BarraCelular modulo={modulo} ativo={itemAtivo} />
    </div>
  );
}

export function App() {
  return (
    <CidadeProvider>
      <AppShell />
    </CidadeProvider>
  );
}

export default App;
