import React, { Suspense, useEffect, useState } from 'react';
import { AvisoServidor } from '../components/AvisoServidor';
import { Protecao } from '../components/Protecao';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import { useEstadoMetas } from '../components/metas/AcessoMetas';
import { FormularioMeta } from '../components/metas/FormularioMeta';
import { SituacaoPastas, type FiltroSituacao } from '../components/pastas/SituacaoPastas';
import { BOTAO_PRINCIPAL } from '../components/prefeita/estilos';
import { OKRS_UPDATED_EVENT, carregarOkrs, type OkrSalvoPasta } from '../data/okrsLocalStore';
import { useAbaVisivel } from '../hooks/useAbaVisivel';
import { useLeituraPastas } from '../hooks/useLeituraPastas';
import { LinkInterno } from '../navegacao/LinkInterno';
import type { AbaPastas } from '../navegacao/rotas';
import { telaSobDemanda } from '../navegacao/telaSobDemanda';

const OkrsView = telaSobDemanda(() => import('./OkrsView').then((m) => m.OkrsView));
const GovernancaView = telaSobDemanda(() =>
  import('./GovernancaView').then((m) => m.GovernancaView)
);

const ABAS: Array<{ id: AbaPastas | undefined; nome: string }> = [
  { id: undefined, nome: 'Situação' },
  { id: 'metas', nome: 'Metas e projetos' },
  { id: 'indicadores', nome: 'Indicadores e ações' },
];

interface PastasEMetasViewProps {
  servidorConectado: boolean;
  aba: AbaPastas | undefined;
  /** Pasta escolhida na lista de metas. */
  filtroMetas: string;
  onFiltrarMetas: (sigla: string) => void;
  /** Página da Pasta ou da meta, aberta no lugar da lista. Esta tela segue montada, com os filtros. */
  paginaAberta: React.ReactNode;
  onSelectPasta: (sigla: string) => void;
  onAbrirMetas: (sigla?: string) => void;
}

export const PastasEMetasView: React.FC<PastasEMetasViewProps> = ({
  servidorConectado,
  aba,
  filtroMetas,
  onFiltrarMetas,
  paginaAberta,
  onSelectPasta,
  onAbrirMetas,
}) => {
  const { dados, loading, baseDeApoio, carregar } = useLeituraPastas();
  const { conhecidas, podeEditar } = useEstadoMetas();
  const [metas, setMetas] = useState<OkrSalvoPasta[]>(() => carregarOkrs());
  const [filtro, setFiltro] = useState<FiltroSituacao>('TODAS');
  const [criando, setCriando] = useState(false);
  const abasRef = useAbaVisivel<HTMLElement>(aba);

  useEffect(() => {
    const sincronizar = () => setMetas(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, sincronizar);
    window.addEventListener('storage', sincronizar);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sincronizar);
      window.removeEventListener('storage', sincronizar);
    };
  }, []);

  if (paginaAberta) return paginaAberta;

  const pastas = dados.semaforo_pastas ?? [];

  return (
    <div className="space-y-5">
      {servidorConectado && baseDeApoio && !loading && aba === undefined && (
        <AvisoServidor tentando={loading} onTentar={() => void carregar()} />
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Pastas e metas</h1>
          <p className="mt-0.5 text-sm sm:text-base text-slate-600">
            As {pastas.length} Pastas em uma lista só. Abra uma para ver metas, indicadores e o
            especialista de IA.
          </p>
        </div>
        {podeEditar && (
          <button type="button" onClick={() => setCriando(true)} className={BOTAO_PRINCIPAL}>
            Nova meta
          </button>
        )}
      </div>

      <AvisoModeloReferenciaBanner />

      <nav
        ref={abasRef}
        aria-label="Partes de Pastas e metas"
        className="flex gap-x-6 overflow-x-auto border-b border-slate-300"
      >
        {ABAS.map(({ id, nome }) => (
          <LinkInterno
            key={nome}
            para={{ secao: 'pastas', aba: id }}
            aria-current={aba === id ? 'page' : undefined}
            className={`inline-flex items-center min-h-11 text-sm sm:text-base font-semibold whitespace-nowrap border-b-3 focus-visible:outline-2 focus-visible:outline-teal-700 ${
              aba === id
                ? 'border-teal-700 text-teal-700'
                : 'border-transparent text-slate-700 hover:text-slate-900'
            }`}
          >
            {nome}
          </LinkInterno>
        ))}
      </nav>

      <Protecao parte="esta parte" chave={aba}>
        {aba === undefined && (
          <SituacaoPastas
            pastas={pastas}
            carregada={!baseDeApoio}
            metas={conhecidas ? metas : null}
            filtro={filtro}
            onFiltrar={setFiltro}
            onSelectPasta={onSelectPasta}
          />
        )}
        <Suspense fallback={<p role="status" className="text-sm text-slate-600">Abrindo…</p>}>
          {aba === 'metas' && <OkrsView siglaFiltro={filtroMetas} onFiltrarPasta={onFiltrarMetas} />}
          {aba === 'indicadores' && (
            <GovernancaView servidorConectado={servidorConectado} onNavigateOkrs={onAbrirMetas} />
          )}
        </Suspense>
      </Protecao>

      {criando && (
        <FormularioMeta
          pastaSigla={filtroMetas || 'SITEC'}
          onFechar={() => setCriando(false)}
          onSalvo={() => onAbrirMetas()}
        />
      )}
    </div>
  );
};
