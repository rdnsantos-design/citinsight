import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileText, Menu } from 'lucide-react';
import { Sidebar, NavSection } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { BenchmarkingView } from './components/BenchmarkingView';
import { EficienciaGastoView } from './components/EficienciaGastoView';
import { SeriesHistoricasView } from './components/SeriesHistoricasView';
import { RelatorioFepeseView } from './components/RelatorioFepeseView';
import { AuditoriaOnda1View } from './components/AuditoriaOnda1View';
import { GovernancaView } from './views/GovernancaView';
import { IndicesView, type AbaIndices } from './views/IndicesView';
import { IndiceDetalheView } from './views/IndiceDetalheView';
import { VisaoPrefeitaView } from './views/VisaoPrefeitaView';
import { ImplantacaoView } from './views/ImplantacaoView';
import { VisaoSecretarioView } from './views/VisaoSecretarioView';
import { PastaDetailView } from './views/PastaDetailView';
import { OkrsView } from './views/OkrsView';
import { ArrecadacaoView } from './views/ArrecadacaoView';
import { OuvidoriaView } from './views/OuvidoriaView';
import { DadosDesatualizadosView } from './views/DadosDesatualizadosView';
import { AbrirDesatualizadosContext } from './components/dados/DadoDesatualizado';
import {
  getIndiceCatalogoParaCidade,
  type IndiceHomeId,
} from './data/indicesCatalogoHome';
import { AvisoServidor } from './components/AvisoServidor';
import { Protecao } from './components/Protecao';
import { EtlPanelView } from './components/EtlPanelView';
import { sincronizarComCodigo, sincronizarMetas } from './data/okrsLocalStore';
import { CODIGO_ACESSO_EVENT } from './services/api';
import { SERVIDOR_CONECTADO_EVENT, useCitinsightData } from './hooks/useCitinsightData';
import { CidadeProvider, useCidadeAtiva } from './context/CidadeContext';

type BenchmarkSubTab = 'nacional' | 'eficiencia' | 'series' | 'duas_torres';
type TecnicoSubTab = 'relatorio' | 'auditoria' | 'etl';

const SECTION_LABELS: Record<NavSection, string> = {
  prefeita: 'Visão da Prefeita',
  secretario: 'Visão do Secretário',
  indices: 'Rankings e Temas em Comum',
  governanca: 'Todas as Pastas (25)',
  okrs: 'Metas e Projetos',
  ouvidoria: 'Ouvidoria (Voz do Cidadão)',
  benchmarking: 'Comparar Cidades',
  arrecadacao: 'Arrecadação',
  tecnico: 'Configurações e Dados',
};

function AppShell() {
  const { cidadeAtiva } = useCidadeAtiva();
  const [activeSection, setActiveSection] = useState<NavSection>('prefeita');
  const [indicesTab, setIndicesTab] = useState<AbaIndices>('ips');
  const [benchmarkSubTab, setBenchmarkSubTab] = useState<BenchmarkSubTab>('nacional');
  const [tecnicoSubTab, setTecnicoSubTab] = useState<TecnicoSubTab>('relatorio');
  const [selectedIndiceId, setSelectedIndiceId] = useState<IndiceHomeId | null>(null);
  const [selectedPastaSigla, setSelectedPastaSigla] = useState<string | null>(null);
  const [pastaOkrInicial, setPastaOkrInicial] = useState<string | null>(null);
  const [casoArrecadacao, setCasoArrecadacao] = useState<string | null>(null);
  const [implantacaoAberta, setImplantacaoAberta] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // null: fechada. O conteúdo de antes fica montado, para a volta cair no mesmo lugar.
  const [desatualizados, setDesatualizados] = useState<{ foco: string | null } | null>(null);
  const rolagemAnterior = useRef(0);

  const abrirDesatualizados = useCallback((foco?: string) => {
    rolagemAnterior.current = window.scrollY;
    setDesatualizados({ foco: foco ?? null });
  }, []);

  const voltarDosDesatualizados = () => {
    setDesatualizados(null);
    requestAnimationFrame(() => window.scrollTo({ top: rolagemAnterior.current }));
  };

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

  const handleSelectSection = (section: NavSection) => {
    setDesatualizados(null);
    setImplantacaoAberta(false);
    setSelectedIndiceId(null);
    setSelectedPastaSigla(null);
    setCasoArrecadacao(null);
    setActiveSection(section);
  };

  const handleAbrirCaso = (casoId: string) => {
    handleSelectSection('arrecadacao');
    setCasoArrecadacao(casoId);
  };

  const handleSelectIndice = useCallback((indiceId: IndiceHomeId) => {
    setSelectedPastaSigla(null);
    setSelectedIndiceId(indiceId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenPastaFromPrefeita = useCallback((pastaSigla: string) => {
    setSelectedPastaSigla(pastaSigla);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleNavigateIndicesTab = (tab: AbaIndices) => {
    setSelectedIndiceId(null);
    setSelectedPastaSigla(null);
    setIndicesTab(tab);
    setActiveSection('indices');
  };

  const handleNavigateOkrs = useCallback((pastaSigla?: string) => {
    setSelectedIndiceId(null);
    setSelectedPastaSigla(null);
    setPastaOkrInicial(pastaSigla ?? null);
    setActiveSection('okrs');
  }, []);

  // Quem vem de um caso está no meio da página.
  const handleAbrirMetasDoCaso = (pastaSigla: string) => {
    handleNavigateOkrs(pastaSigla);
    window.scrollTo({ top: 0 });
  };

  const handleLimparPastaOkrInicial = useCallback(() => {
    setPastaOkrInicial(null);
  }, []);

  const handleNavigateTecnico = (subTab: TecnicoSubTab) => {
    setSelectedIndiceId(null);
    setSelectedPastaSigla(null);
    setTecnicoSubTab(subTab);
    setActiveSection('tecnico');
  };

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

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] print:bg-white text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        totalMunicipios={municipios.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="print:hidden sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir navegação"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Caminho de navegação" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0">
                {cidadeAtiva.nome}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              {desatualizados ? (
                <span className="font-semibold text-slate-900 truncate">Dados desatualizados</span>
              ) : activeSection === 'prefeita' && (selectedIndiceId || selectedPastaSigla) ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPastaSigla(null);
                      setSelectedIndiceId(null);
                    }}
                    className="text-slate-600 hover:text-teal-800 font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                  >
                    {SECTION_LABELS.prefeita}
                  </button>
                  {selectedIndiceId && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        /
                      </span>
                      {selectedPastaSigla ? (
                        <button
                          type="button"
                          onClick={() => setSelectedPastaSigla(null)}
                          className="text-slate-600 hover:text-teal-800 font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 rounded truncate max-w-[200px]"
                        >
                          {getIndiceCatalogoParaCidade(selectedIndiceId, cidadeAtiva).nome}
                        </button>
                      ) : (
                        <span className="font-semibold text-slate-900 truncate">
                          {getIndiceCatalogoParaCidade(selectedIndiceId, cidadeAtiva).nome}
                        </span>
                      )}
                    </>
                  )}
                  {selectedPastaSigla && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        /
                      </span>
                      <span className="font-mono font-semibold text-slate-900 truncate">
                        {selectedPastaSigla}
                      </span>
                    </>
                  )}
                </>
              ) : activeSection === 'secretario' && selectedPastaSigla ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedPastaSigla(null)}
                    className="text-slate-600 hover:text-teal-800 font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                  >
                    {SECTION_LABELS.secretario}
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    /
                  </span>
                  <span className="font-mono font-semibold text-slate-900 truncate">
                    {selectedPastaSigla}
                  </span>
                </>
              ) : activeSection === 'ouvidoria' && selectedPastaSigla ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedPastaSigla(null)}
                    className="text-slate-600 hover:text-teal-800 font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-teal-700 rounded"
                  >
                    {SECTION_LABELS.ouvidoria}
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    /
                  </span>
                  <span className="font-mono font-semibold text-slate-900 truncate">
                    {selectedPastaSigla}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-slate-900 truncate">
                  {SECTION_LABELS[activeSection]}
                </span>
              )}
            </nav>
          </div>

          {/* Os botões exportam os indicadores gerais, e não os de Arrecadação. */}
          {!desatualizados &&
            activeSection !== 'arrecadacao' &&
            !(activeSection === 'prefeita' && !selectedIndiceId && !selectedPastaSigla) && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleNavigateTecnico('relatorio')}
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

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-10 pb-10 print:max-w-none print:px-0 print:py-0">
          {desatualizados && (
            <DadosDesatualizadosView
              foco={desatualizados.foco}
              onVoltar={voltarDosDesatualizados}
            />
          )}
          <AbrirDesatualizadosContext.Provider value={abrirDesatualizados}>
          <div hidden={desatualizados !== null}>
          <Protecao
            parte="esta tela"
            chave={[activeSection, selectedIndiceId, selectedPastaSigla, casoArrecadacao].join('/')}
          >
          {/* Metas e Projetos mostra a última lista recebida, e Arrecadação só mostra o que vem do
              servidor: as duas têm aviso próprio. */}
          {mode !== 'live' && activeSection !== 'okrs' && activeSection !== 'arrecadacao' && (
            <AvisoServidor tentando={reconectando} onTentar={tentarReconectar} />
          )}
          {activeSection === 'prefeita' &&
            (selectedPastaSigla ? (
              <PastaDetailView
                pastaSigla={selectedPastaSigla}
                breadcrumbPrefix={
                  selectedIndiceId
                    ? `${getIndiceCatalogoParaCidade(selectedIndiceId, cidadeAtiva).nome} / Pastas`
                    : 'Visão da Prefeita / Pastas'
                }
                onVoltar={() => setSelectedPastaSigla(null)}
                onNavigateOkrs={handleNavigateOkrs}
                onAbrirCaso={handleAbrirCaso}
                onNavigateOuvidoria={() => handleSelectSection('ouvidoria')}
              />
            ) : selectedIndiceId ? (
              <IndiceDetalheView
                indiceId={selectedIndiceId}
                onVoltar={() => setSelectedIndiceId(null)}
                onNavigateIndicesTab={handleNavigateIndicesTab}
                onOpenPasta={handleOpenPastaFromPrefeita}
              />
            ) : implantacaoAberta ? (
              <ImplantacaoView onVoltar={() => setImplantacaoAberta(false)} />
            ) : (
              <VisaoPrefeitaView
                onAbrirImplantacao={() => setImplantacaoAberta(true)}
                servidorConectado={mode === 'live'}
                onSelectIndice={handleSelectIndice}
                onSelectPasta={handleOpenPastaFromPrefeita}
                onNavigateIndicesTab={handleNavigateIndicesTab}
                onExportBenchmarkCsv={handleExportBenchmarkCsv}
                onNavigateRelatorioFepese={() => handleNavigateTecnico('relatorio')}
                onNavigateOuvidoria={() => handleSelectSection('ouvidoria')}
                onAbrirArrecadacao={() => handleSelectSection('arrecadacao')}
                onAbrirCaso={handleAbrirCaso}
                onAbrirMetas={handleAbrirMetasDoCaso}
              />
            ))}

          {activeSection === 'secretario' &&
            (selectedPastaSigla ? (
              <PastaDetailView
                pastaSigla={selectedPastaSigla}
                breadcrumbPrefix="Visão do Secretário / Pastas"
                onVoltar={() => setSelectedPastaSigla(null)}
                onNavigateOkrs={handleNavigateOkrs}
                onAbrirCaso={handleAbrirCaso}
                onNavigateOuvidoria={() => handleSelectSection('ouvidoria')}
              />
            ) : (
              <VisaoSecretarioView onSelectPasta={handleOpenPastaFromPrefeita} />
            ))}

          {activeSection === 'ouvidoria' &&
            (selectedPastaSigla ? (
              <PastaDetailView
                pastaSigla={selectedPastaSigla}
                breadcrumbPrefix="Ouvidoria (Voz do Cidadão) / Pastas"
                onVoltar={() => setSelectedPastaSigla(null)}
                onNavigateOkrs={handleNavigateOkrs}
                onAbrirCaso={handleAbrirCaso}
                onNavigateOuvidoria={() => setSelectedPastaSigla(null)}
              />
            ) : (
              <OuvidoriaView onSelectPasta={handleOpenPastaFromPrefeita} />
            ))}

          {activeSection === 'indices' && <IndicesView initialTab={indicesTab} />}

          {activeSection === 'governanca' && (
            <GovernancaView
              servidorConectado={mode === 'live'}
              onNavigateOkrs={handleNavigateOkrs}
              onAbrirCaso={handleAbrirCaso}
            />
          )}

          {activeSection === 'okrs' && (
            <OkrsView
              pastaInicialSigla={pastaOkrInicial}
              onLimparPastaInicial={handleLimparPastaOkrInicial}
            />
          )}

          {activeSection === 'arrecadacao' && (
            <ArrecadacaoView casoInicial={casoArrecadacao} onAbrirMetas={handleAbrirMetasDoCaso} />
          )}

          {activeSection === 'benchmarking' && (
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
                    onClick={() => setBenchmarkSubTab(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      benchmarkSubTab === tab.id
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {benchmarkSubTab === 'nacional' && (
                <BenchmarkingView
                  municipios={municipios}
                  medicoes={medicoes}
                  onNavigateAuditoria={() => handleNavigateTecnico('auditoria')}
                />
              )}
              {benchmarkSubTab === 'eficiencia' && (
                <EficienciaGastoView municipios={municipios} medicoes={medicoes} />
              )}
              {benchmarkSubTab === 'series' && (
                <SeriesHistoricasView
                  municipios={municipios}
                  medicoes={medicoes}
                  onNavigateAuditoria={() => handleNavigateTecnico('auditoria')}
                />
              )}
              {benchmarkSubTab === 'duas_torres' && (
                <OverviewView
                  municipios={municipios}
                  medicoes={medicoes}
                  auditoria={auditoriaOnda1}
                  lastSyncLabel={lastSyncLabel}
                  onNavigateBenchmarking={() => setBenchmarkSubTab('nacional')}
                  onNavigateOkrs={() => handleNavigateOkrs()}
                  onNavigateAuditoria={() => handleNavigateTecnico('auditoria')}
                />
              )}
            </div>
          )}

          {activeSection === 'tecnico' && (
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
                    onClick={() => setTecnicoSubTab(tab.id)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                      tecnicoSubTab === tab.id
                        ? 'bg-teal-50 border-teal-300 text-teal-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {tecnicoSubTab === 'relatorio' && (
                <RelatorioFepeseView
                  mode={mode}
                  municipios={municipios}
                  medicoes={medicoes}
                  auditoria={auditoriaOnda1}
                  lastSyncLabel={lastSyncLabel}
                  onBack={() => handleSelectSection('prefeita')}
                />
              )}
              {tecnicoSubTab === 'auditoria' && (
                <AuditoriaOnda1View
                  mode={mode}
                  municipios={municipios}
                  medicoes={medicoes}
                  auditoria={auditoriaOnda1}
                  isRefreshing={isRefreshing}
                  onRefresh={syncWithApi}
                  onNavigateBenchmarking={() => {
                    setBenchmarkSubTab('nacional');
                    handleSelectSection('benchmarking');
                  }}
                  onNavigateEtl={() => setTecnicoSubTab('etl')}
                />
              )}
              {tecnicoSubTab === 'etl' && (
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
          </Protecao>
          </div>
          </AbrirDesatualizadosContext.Provider>
        </main>
      </div>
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
