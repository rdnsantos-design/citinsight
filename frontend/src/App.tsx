import { useState } from 'react';
import { Download, FileText, Menu } from 'lucide-react';
import { Sidebar, NavSection } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { BenchmarkingView } from './components/BenchmarkingView';
import { SeriesHistoricasView } from './components/SeriesHistoricasView';
import { RelatorioFepeseView } from './components/RelatorioFepeseView';
import { AuditoriaOnda1View } from './components/AuditoriaOnda1View';
import { GovernancaView } from './views/GovernancaView';
import { IndicesView } from './views/IndicesView';
import { VisaoPrefeitaView } from './views/VisaoPrefeitaView';
import { OkrsView } from './views/OkrsView';
import { EtlPanelView } from './components/EtlPanelView';
import { useCitinsightData } from './hooks/useCitinsightData';

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Visão Geral (Duas Torres)',
  prefeita: 'Visão da Prefeita',
  indices: 'Índices & Sobreposição',
  benchmarking: 'Benchmarking Nacional',
  series: 'Séries Históricas (2019–2024)',
  relatorio: 'Relatório FEPESE (PDF)',
  auditoria: 'Auditoria Onda 1',
  governanca: 'Governança',
  okrs: 'OKRs',
  etl: 'Pipeline ETL e API',
};

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    mode,
    etlTokenRequerido,
    municipios,
    medicoes,
    auditoriaOnda1,
    lastSyncLabel,
    isRefreshing,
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

  const connectionLabel =
    mode === 'live'
      ? 'Conectado à API ao vivo'
      : mode === 'checking'
      ? 'Verificando API...'
      : 'Dados Consolidados (Modo Offline)';

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] print:bg-white text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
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
              <span className="text-slate-500 whitespace-nowrap shrink-0">Joinville</span>
              <span aria-hidden="true" className="text-slate-300">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {SECTION_LABELS[activeSection]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('etl')}
              title="Ver detalhes da conexão com a API e pipeline ETL"
              className={`hidden md:inline-flex items-center gap-2 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                mode === 'live'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  mode === 'live'
                    ? 'bg-emerald-600'
                    : mode === 'checking'
                    ? 'bg-slate-400'
                    : 'bg-amber-500'
                }`}
              />
              {connectionLabel}
            </button>

            <button
              type="button"
              onClick={() => setActiveSection('relatorio')}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <FileText className="w-3.5 h-3.5 text-teal-700" />
              Relatório FEPESE
            </button>

            <button
              type="button"
              onClick={handleExportBenchmarkCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exportar Benchmark CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>
          </div>
        </header>

        {/* Compact mobile connection banner so mobile presentations also see live vs offline mode */}
        <div className="md:hidden print:hidden px-4 py-2 bg-white border-b border-slate-200 flex items-center justify-between text-xs">
          <span className={mode === 'live' ? 'text-emerald-800 font-medium' : 'text-slate-600'}>
            {connectionLabel}
          </span>
          <button
            type="button"
            onClick={() => setActiveSection('etl')}
            className="text-teal-700 font-medium whitespace-nowrap"
          >
            Detalhes API
          </button>
        </div>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-8 print:max-w-none print:px-0 print:py-0">
          {activeSection === 'overview' && (
            <OverviewView
              municipios={municipios}
              medicoes={medicoes}
              auditoria={auditoriaOnda1}
              lastSyncLabel={lastSyncLabel}
              onNavigateBenchmarking={() => setActiveSection('benchmarking')}
              onNavigateOkrs={() => setActiveSection('okrs')}
              onNavigateAuditoria={() => setActiveSection('auditoria')}
            />
          )}
          {activeSection === 'benchmarking' && (
            <BenchmarkingView
              municipios={municipios}
              medicoes={medicoes}
              onNavigateAuditoria={() => setActiveSection('auditoria')}
            />
          )}
          {activeSection === 'series' && (
            <SeriesHistoricasView
              municipios={municipios}
              medicoes={medicoes}
              onNavigateAuditoria={() => setActiveSection('auditoria')}
            />
          )}
          {activeSection === 'relatorio' && (
            <RelatorioFepeseView
              mode={mode}
              municipios={municipios}
              medicoes={medicoes}
              auditoria={auditoriaOnda1}
              lastSyncLabel={lastSyncLabel}
              onBack={() => setActiveSection('overview')}
            />
          )}
          {activeSection === 'auditoria' && (
            <AuditoriaOnda1View
              mode={mode}
              municipios={municipios}
              medicoes={medicoes}
              auditoria={auditoriaOnda1}
              isRefreshing={isRefreshing}
              onRefresh={syncWithApi}
              onNavigateBenchmarking={() => setActiveSection('benchmarking')}
              onNavigateEtl={() => setActiveSection('etl')}
            />
          )}
          {activeSection === 'indices' && <IndicesView />}
          {activeSection === 'prefeita' && <VisaoPrefeitaView />}
          {activeSection === 'governanca' && <GovernancaView />}
          {activeSection === 'okrs' && <OkrsView />}
          {activeSection === 'etl' && (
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
        </main>
      </div>
    </div>
  );
}

export default App;
