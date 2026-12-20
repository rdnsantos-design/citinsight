import { useState } from 'react';
import { Download, Menu } from 'lucide-react';
import { Sidebar, NavSection } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { BenchmarkingView } from './components/BenchmarkingView';
import { OkrsView } from './components/OkrsView';
import { EtlPanelView } from './components/EtlPanelView';
import { MUNICIPIOS_REFERENCIA } from './data/citinsightData';

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Visão Geral (Duas Torres)',
  benchmarking: 'Benchmarking Nacional',
  okrs: 'OKRs Estratégicos',
  etl: 'Pipeline ETL e API',
};

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleExportBenchmarkCsv = () => {
    const header = [
      'codigo_ibge',
      'municipio',
      'uf',
      'populacao_estimada',
      'receita_per_capita',
      'despesa_per_capita',
      'investimento_per_capita',
      'pct_despesa_ti_126',
      'banda_larga_fixa_scm_100hab',
      'banda_larga_movel_smp_100hab',
      'tempo_abertura_empresas_horas',
    ];
    const rows = MUNICIPIOS_REFERENCIA.map((m) => [
      m.codigo_ibge,
      `"${m.nome}"`,
      m.uf,
      m.populacao_estimada,
      m.receita_per_capita,
      m.despesa_per_capita,
      m.investimento_per_capita,
      m.pct_despesa_ti_126,
      m.banda_larga_fixa_scm_100hab,
      m.banda_larga_movel_smp_100hab,
      m.tempo_abertura_empresas_horas,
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
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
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

          <button
            type="button"
            onClick={handleExportBenchmarkCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exportar Benchmark CSV</span>
            <span className="sm:hidden">CSV</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-8">
          {activeSection === 'overview' && (
            <OverviewView
              onNavigateBenchmarking={() => setActiveSection('benchmarking')}
              onNavigateOkrs={() => setActiveSection('okrs')}
            />
          )}
          {activeSection === 'benchmarking' && <BenchmarkingView />}
          {activeSection === 'okrs' && <OkrsView />}
          {activeSection === 'etl' && <EtlPanelView />}
        </main>
      </div>
    </div>
  );
}

export default App;
