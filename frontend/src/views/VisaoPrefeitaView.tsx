import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { AbaIndices } from './IndicesView';
import { getIndicesCatalogoParaCidade, type IndiceHomeId } from '../data/indicesCatalogoHome';
import { useCidadeAtiva } from '../context/CidadeContext';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import { useLeituraPastas } from '../hooks/useLeituraPastas';
import { useAcompanhamento } from '../data/acompanhamentoStore';
import { useImplantacao } from '../data/implantacaoStore';
import { prioridadesParaIa } from '../utils/prioridadesDaPrefeita';
import { AvisoServidor } from '../components/AvisoServidor';
import { Protecao } from '../components/Protecao';
import { PainelCobrancas } from '../components/cobrancas/PainelCobrancas';
import { ArrecadacaoDaPrefeita } from '../components/arrecadacao/ArrecadacaoDaPrefeita';
import { casosDaGestao, useMetaDoCaso } from '../components/arrecadacao/CasosEmGestao';
import { OutrosModulos } from '../components/modulos/OutrosModulos';
import { useArrecadacao, type Investigacoes } from '../services/arrecadacaoApi';
import { MetasVencidas } from '../components/metas/CicloMeta';
import { LowPolyAssistant } from '../components/assistant/LowPolyAssistant';
import { Avisos } from '../components/prefeita/Avisos';
import { DespachoImpresso } from '../components/prefeita/DespachoImpresso';
import { Destaque } from '../components/prefeita/Destaque';
import { Prioridades } from '../components/prefeita/Prioridades';
import { QuadroPastas } from '../components/prefeita/QuadroPastas';
import { ResumoIndices } from '../components/prefeita/ResumoIndices';
import { BOTAO } from '../components/prefeita/estilos';

interface VisaoPrefeitaViewProps {
  servidorConectado: boolean;
  onAbrirImplantacao: () => void;
  onAbrirPastas: () => void;
  onSelectIndice?: (indiceId: IndiceHomeId) => void;
  onSelectPasta?: (pastaSigla: string) => void;
  onNavigateIndicesTab: (tab: AbaIndices) => void;
  onExportBenchmarkCsv: () => void;
  onNavigateRelatorioFepese: () => void;
  onAbrirArrecadacao: () => void;
  onAbrirCaso: (casoId: string) => void;
  onAbrirMeta: (metaId: string) => void;
}

const MenuExportar: React.FC<{ itens: Array<{ rotulo: string; aoClicar: () => void }> }> = ({
  itens,
}) => {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!aberto) return;
    const aoClicarFora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false);
    };
    document.addEventListener('mousedown', aoClicarFora);
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={aberto}
        aria-haspopup="menu"
        onClick={() => setAberto((v) => !v)}
        className={BOTAO}
      >
        Exportar ou imprimir
        <ChevronDown className="w-4 h-4" aria-hidden="true" />
      </button>
      {aberto && (
        <div
          role="menu"
          className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-72 max-w-[85vw] bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
        >
          {itens.map(({ rotulo, aoClicar }) => (
            <button
              key={rotulo}
              type="button"
              role="menuitem"
              onClick={() => {
                setAberto(false);
                aoClicar();
              }}
              className="w-full px-4 min-h-11 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              {rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const VisaoPrefeitaView: React.FC<VisaoPrefeitaViewProps> = ({
  servidorConectado,
  onAbrirImplantacao,
  onAbrirPastas,
  onSelectIndice,
  onSelectPasta,
  onNavigateIndicesTab,
  onExportBenchmarkCsv,
  onNavigateRelatorioFepese,
  onAbrirArrecadacao,
  onAbrirCaso,
  onAbrirMeta,
}) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const indices = useMemo(() => getIndicesCatalogoParaCidade(cidadeAtiva), [cidadeAtiva]);
  const acompanhamento = useAcompanhamento();
  const acompanhada = Boolean(acompanhamento?.resumo);
  const { implantacao } = useImplantacao();

  const { dados: investigacoes } = useArrecadacao<Investigacoes>('investigacoes', {
    codigo_base: cidadeAtiva.codigoIbge,
  });
  const metaDoCaso = useMetaDoCaso();
  // Sem código do IBGE, o servidor responderia por Joinville.
  const casos = cidadeAtiva.codigoIbge ? casosDaGestao(investigacoes, metaDoCaso) : [];

  const { dados, loading, baseDeApoio, carregar } = useLeituraPastas();
  const pastas = dados.semaforo_pastas ?? [];
  const avisos = (
    <Protecao parte="os avisos">
      <Avisos />
    </Protecao>
  );
  const outrosModulos = (
    <Protecao parte="o que vem dos outros módulos">
      <OutrosModulos casos={casos} ehJoinville={ehJoinville} />
    </Protecao>
  );
  const hoje = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <>
      <div className="space-y-5 print:hidden">
        {/* Sem conexão geral, o aviso já aparece no topo da página. */}
        {servidorConectado && baseDeApoio && (
          <AvisoServidor tentando={loading} onTentar={() => void carregar()} />
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Visão da Prefeita</h1>
            <p className="mt-0.5 text-sm sm:text-base text-slate-600">
              {cidadeAtiva.nome}, {hoje}
            </p>
          </div>
          <MenuExportar
            itens={[
              ...(!loading && pastas.length > 0
                ? [{ rotulo: `Despacho das ${pastas.length} Pastas (PDF)`, aoClicar: () => window.print() }]
                : []),
              { rotulo: 'Relatório de indicadores (PDF)', aoClicar: onNavigateRelatorioFepese },
              { rotulo: 'Planilha das cidades (CSV)', aoClicar: onExportBenchmarkCsv },
              { rotulo: 'Importar planilha de índice', aoClicar: () => onNavigateIndicesTab('importar') },
            ]}
          />
        </div>

        {/* A camada das Pastas é de Joinville: com outra cidade ativa, a tela avisa. */}
        <AvisoModeloReferenciaBanner />

        <Protecao parte="a implantação do ano">
          <Destaque onAbrirImplantacao={onAbrirImplantacao} />
        </Protecao>

        <div
          className={
            acompanhada
              ? undefined
              : 'grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start'
          }
        >
          <Protecao parte="as prioridades">
            <Prioridades onAbrir={onAbrirImplantacao} onSelectPasta={onSelectPasta} />
          </Protecao>
          {!acompanhada && (
            <div className="space-y-5">
              {avisos}
              {outrosModulos}
            </div>
          )}
        </div>

        <Protecao parte="o assistente">
          <LowPolyAssistant
            semaforo={baseDeApoio ? undefined : pastas}
            prioridades={prioridadesParaIa(implantacao, acompanhamento)}
          />
        </Protecao>

        {acompanhada && avisos}
        {acompanhada && outrosModulos}

        <Protecao parte="o quadro das Pastas">
          <QuadroPastas
            pastas={pastas}
            carregada={!baseDeApoio}
            onSelectPasta={onSelectPasta}
            onAbrirPastas={onAbrirPastas}
          />
        </Protecao>

        <Protecao parte="as cobranças">
          <PainelCobrancas papel="PREFEITA" onSelectPasta={onSelectPasta} />
        </Protecao>
        <Protecao parte="as metas vencidas">
          <MetasVencidas onSelectPasta={onSelectPasta} />
        </Protecao>

        <Protecao parte="os índices">
          <ResumoIndices cidade={cidadeAtiva.nome} indices={indices} onSelectIndice={onSelectIndice} />
        </Protecao>

        {cidadeAtiva.codigoIbge && (
          <Protecao parte="o bloco de Arrecadação">
            <ArrecadacaoDaPrefeita
              codigoIbge={cidadeAtiva.codigoIbge}
              onAbrirArrecadacao={onAbrirArrecadacao}
              onAbrirCaso={onAbrirCaso}
              onAbrirMeta={onAbrirMeta}
              casos={casos}
            />
          </Protecao>
        )}
      </div>

      {!loading && (
        <DespachoImpresso
          pastas={pastas}
          baseDeApoio={baseDeApoio}
          metasOcultas={Boolean(dados.metas_ocultas)}
        />
      )}
    </>
  );
};
