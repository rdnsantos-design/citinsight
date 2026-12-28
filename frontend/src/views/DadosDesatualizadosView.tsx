import React, { useEffect } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { comUnidade } from '../components/metas/CamposMeta';
import { formatarDia } from '../data/cobrancasStore';
import {
  CONFERIDOS_EM,
  DADOS_DESATUALIZADOS,
  type DadoDesatualizado,
} from '../data/dadosDesatualizados';
import { getIndiceLabel } from '../utils/indiceLabels';

const CONGELADOS = DADOS_DESATUALIZADOS.filter((item) => item.situacao === 'CONGELADO');
const SUBSTITUIDOS = DADOS_DESATUALIZADOS.filter((item) => item.situacao === 'SUBSTITUIDO');

const Campo: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div>
    <dt className="text-xs font-semibold text-slate-500">{rotulo}</dt>
    <dd className="mt-0.5 text-sm text-slate-800">{children}</dd>
  </div>
);

const Item: React.FC<{ item: DadoDesatualizado; destaque: boolean }> = ({ item, destaque }) => {
  const congelado = item.situacao === 'CONGELADO';
  return (
    <article
      id={`desatualizado-${item.id}`}
      tabIndex={-1}
      aria-labelledby={`desatualizado-${item.id}-titulo`}
      className={`scroll-mt-20 bg-white border rounded-xl p-5 space-y-4 focus:outline-none ${
        destaque ? 'border-amber-500 ring-2 ring-amber-200' : 'border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <span className="font-mono text-xs font-bold text-teal-800">{item.pasta}</span>
          <h3 id={`desatualizado-${item.id}-titulo`} className="text-base font-semibold text-slate-900">
            {item.assunto}
          </h3>
          <p className="text-sm text-slate-700">
            {congelado ? 'No site: ' : 'No índice: '}
            <strong className="tabular-nums">{comUnidade(item.valor, item.unidade)}</strong>, dado de{' '}
            <strong>{item.ano}</strong>
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs font-semibold rounded border ${
            congelado
              ? 'border-slate-300 bg-slate-100 text-slate-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {congelado ? (
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {congelado ? 'Ações congeladas' : 'O site já usa 2025'}
        </span>
      </div>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Por que está marcado">{item.motivo}</Campo>
        <Campo rotulo="O que falta para voltar">{item.comoResolver}</Campo>
        {item.alternativa && (
          <Campo rotulo={congelado ? 'O que há de mais novo' : 'O que o site usa'}>
            {item.alternativa}
          </Campo>
        )}
        <Campo rotulo="Índice afetado">
          {item.indices.map((id) => getIndiceLabel(id, id).siglaSubtitulo).join(', ')}
          <span className="block text-xs text-slate-500">Fonte: {item.fonte}</span>
        </Campo>
      </dl>
    </article>
  );
};

/** Página única que explica os dados desatualizados e o que fica parado por causa deles. */
export const DadosDesatualizadosView: React.FC<{ foco: string | null; onVoltar: () => void }> = ({
  foco,
  onVoltar,
}) => {
  useEffect(() => {
    const alvo = foco && document.getElementById(`desatualizado-${foco}`);
    if (alvo) {
      alvo.scrollIntoView({ block: 'start' });
      alvo.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: 0 });
    }
  }, [foco]);

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onVoltar}
        className="print:hidden inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-teal-800 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Voltar para onde eu estava
      </button>

      <header className="space-y-2 max-w-3xl">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900">
          <AlertTriangle className="w-6 h-6 shrink-0 text-amber-700" aria-hidden="true" />
          Dados desatualizados
        </h1>
        <p className="text-sm text-slate-700">
          Estes números de Joinville continuam no site porque são os últimos que encontramos, mas são
          velhos demais para apoiar uma decisão. Lista conferida em {formatarDia(CONFERIDOS_EM)}.
        </p>
      </header>

      <section className="rounded-xl border border-amber-300 bg-amber-50 p-5 space-y-2 text-sm text-amber-950">
        <h2 className="text-base font-semibold">O que fica congelado</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>A IA não propõe meta a partir desses dados.</li>
          <li>Ninguém cria nem altera meta ligada a eles. Excluir continua possível.</li>
          <li>Eles não entram na cor da Pasta, nas cobranças da semana nem nas prioridades do ano.</li>
          <li>A cobrança automática para, mesmo em meta que já existia.</li>
        </ul>
        <p>
          A nota dos índices não muda: ela é publicada por quem faz o ranking, já com esses números
          dentro. Quando sair um dado mais novo, a marca some e as ações voltam.
        </p>
      </section>

      <section className="space-y-4" aria-label="Dados congelados">
        <h2 className="text-lg font-semibold text-slate-900">
          {CONGELADOS.length} dados congelados
        </h2>
        {CONGELADOS.map((item) => (
          <Item key={item.id} item={item} destaque={item.id === foco} />
        ))}
      </section>

      <section className="space-y-4" aria-label="Dados já trocados">
        <h2 className="text-lg font-semibold text-slate-900">Já trocado por um dado mais novo</h2>
        {SUBSTITUIDOS.map((item) => (
          <Item key={item.id} item={item} destaque={item.id === foco} />
        ))}
      </section>
    </div>
  );
};
