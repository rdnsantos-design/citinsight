import React, { useState } from 'react';
import {
  useArrecadacao,
  type FichaTecnologia,
  type FiltrosArrecadacao,
  type PraticasDeclaradas,
} from '../../services/arrecadacaoApi';
import { fimDoCicloPadrao } from '../../data/okrsLocalStore';
import { useEstadoMetas } from '../metas/AcessoMetas';
import { FormularioMeta } from '../metas/FormularioMeta';
import { andamentoDaMeta } from '../metas/andamentoDaMeta';
import { nomeDaInvestigacao, useMetaDoCaso } from './CasosEmGestao';
import { RespostaDeclarada } from './RespostaDeclarada';
import { CARTAO, RodapeFontes, SemResposta } from './comuns';

const SITUACAO_FICHA: Record<FichaTecnologia['situacao'], string> = {
  A_CONFIRMAR: 'A confirmar com a equipe',
  CONFERIR_HOJE: 'Pode ter mudado depois de 2024',
  FALTA_DADO: 'Falta dado',
};
const TEXTOS = {
  fiscal: {
    titulo: 'O que as cidades dizem fazer para cobrar e fiscalizar',
    explica:
      'Serve para achar com quem conversar e o que perguntar. Uma resposta diferente não prova que a cidade arrecada menos por causa dela.',
  },
  ti: {
    titulo: 'O que as cidades dizem fazer para governar a tecnologia',
    explica:
      'Este tema é avaliado sozinho: aqui nada é ligado a ganho de arrecadação. O objetivo é saber o que confirmar e quem já faz.',
  },
};

const comoCaso = (ficha: FichaTecnologia) =>
  ({ titulo: ficha.titulo, situacao: 'falta_dado' }) as const;

const Ficha: React.FC<{
  ficha: FichaTecnologia;
  declarado: string | null;
  ano: number;
  andamento: string | null;
  podeCriar: boolean;
  onPreparar: () => void;
  onAbrirMetas: () => void;
}> = ({ ficha, declarado, ano, andamento, podeCriar, onPreparar, onAbrirMetas }) => {
  const linhas: [string, string | null][] = [
    [`Resposta sobre ${ano}`, declarado ?? 'Sem resposta publicada'],
    ['O que se sabe depois', ficha.depois_de_2024 ?? 'Nada encontrado em fonte pública'],
    ['Cuidado ao ler', ficha.limite],
    ['Próximo passo', ficha.proximo_passo],
    ['Seria descartado se', ficha.refuta],
    ['Como acompanhar', ficha.medida],
    ['Pasta sugerida', `${ficha.pasta_sugerida}, a confirmar`],
  ];
  return (
    <details className="group py-3">
      <summary className="cursor-pointer text-sm">
        <span className="font-medium text-slate-900">{ficha.titulo}</span>
        <span className="block pl-4 text-xs text-slate-600">
          {SITUACAO_FICHA[ficha.situacao]}. {andamento ? `Meta: ${andamento}.` : 'Ainda sem meta.'}
        </span>
      </summary>
      <dl className="mt-3 space-y-2 text-sm leading-relaxed">
        {linhas.map(([nome, texto]) => (
          <div key={nome} className="sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt className="font-medium text-slate-900">{nome}</dt>
            <dd className="text-slate-700">{texto}</dd>
          </div>
        ))}
      </dl>
      {ficha.fontes.length > 0 && (
        <p className="mt-2 text-xs text-slate-600">
          Fontes:{' '}
          {ficha.fontes.map((f, i) => (
            <React.Fragment key={f.url}>
              {i > 0 && ', '}
              <a href={f.url} target="_blank" rel="noreferrer" className="text-teal-800 underline">
                {f.fonte}
              </a>
            </React.Fragment>
          ))}
        </p>
      )}
      <div className="mt-3">
        {andamento ? (
          <button
            type="button"
            onClick={onAbrirMetas}
            className="text-sm font-semibold text-teal-800 underline"
          >
            Abrir em Pastas e metas
          </button>
        ) : podeCriar ? (
          <>
            <button
              type="button"
              onClick={onPreparar}
              className="px-3.5 py-2 text-sm font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800"
            >
              Preparar meta de investigação
            </button>
            <p className="mt-1.5 text-xs text-slate-500">
              Abre o formulário de Gestão. Você pode trocar a Pasta, e nada é gravado até confirmar.
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-500">
            Para criar a meta, libere a edição em Pastas e metas.
          </p>
        )}
      </div>
    </details>
  );
};

/** Respostas aos Tribunais de Contas e, em tecnologia, as fichas a confirmar. */
export const PraticasArrecadacao: React.FC<{
  filtros: FiltrosArrecadacao;
  dimensao: 'fiscal' | 'ti';
  onAbrirMetas: (pastaSigla: string) => void;
}> = ({ filtros, dimensao, onAbrirMetas }) => {
  const { dados, carregando } = useArrecadacao<PraticasDeclaradas>('praticas', {
    ...filtros,
    dimensao,
  });
  const { podeEditar } = useEstadoMetas();
  const metaDoCaso = useMetaDoCaso();
  const [preparando, setPreparando] = useState<FichaTecnologia | null>(null);
  if (!dados) return <SemResposta carregando={carregando} />;

  const nome = dados.cidade.nome;
  const grupos = [
    {
      id: 'diferente',
      titulo: `${nome} respondeu diferente da maioria`,
      perguntas: dados.perguntas.filter((p) => p.diferente === true),
      aberto: true,
    },
    {
      id: 'igual',
      titulo: `${nome} deu a resposta mais comum`,
      perguntas: dados.perguntas.filter((p) => p.diferente === false),
      aberto: false,
    },
    {
      id: 'sem',
      titulo: 'Sem comparação, por falta de resposta',
      perguntas: dados.perguntas.filter((p) => p.diferente === null),
      aberto: false,
    },
  ].filter((g) => g.perguntas.length > 0);
  const resposta = (codigo: string) =>
    dados.perguntas.find((p) => p.codigo === codigo)?.resposta ?? null;

  return (
    <div className={`space-y-4 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">{TEXTOS[dimensao].titulo}</h2>
        <p className="mt-1 text-sm text-slate-700 leading-relaxed">{TEXTOS[dimensao].explica}</p>
        <p className="mt-2 text-sm text-slate-700 leading-relaxed">
          {dados.aviso} São respostas sobre {dados.ano}, de {dados.cidades_com_resposta} das {dados.N}{' '}
          cidades do grupo.
        </p>
        {dados.sem_resposta.length > 0 && (
          <details className="mt-2 text-xs text-slate-600">
            <summary className="cursor-pointer">
              Cidades sem resposta encontrada ({dados.sem_resposta.length})
            </summary>
            <p className="mt-1">{dados.sem_resposta.join(', ')}</p>
          </details>
        )}
      </section>

      {dados.fichas.length > 0 && (
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            O que confirmar em {nome} ({dados.fichas.length})
          </h2>
          <p className="mt-1 text-sm text-slate-700">
            São perguntas, e não falhas provadas: a resposta é de {dados.ano} e pode ter mudado.
          </p>
          <div className="mt-2 divide-y divide-slate-100">
            {dados.fichas.map((f) => {
              const meta = metaDoCaso(comoCaso(f));
              return (
                <Ficha
                  key={f.id}
                  ficha={f}
                  ano={dados.ano}
                  declarado={resposta(f.perguntas[0])}
                  andamento={meta && andamentoDaMeta(meta)}
                  podeCriar={podeEditar}
                  onPreparar={() => setPreparando(f)}
                  onAbrirMetas={() => onAbrirMetas(meta?.pastaSigla ?? f.pasta_sugerida)}
                />
              );
            })}
          </div>
        </section>
      )}

      {grupos.map((g) => (
        <details key={g.id} open={g.aberto} className={CARTAO}>
          <summary className="cursor-pointer text-base font-semibold text-slate-900">
            {g.titulo} ({g.perguntas.length})
          </summary>
          <div className="mt-3 divide-y divide-slate-100">
            {g.perguntas.map((p) => (
              <div key={p.codigo} className="py-4 first:pt-0 last:pb-0">
                <RespostaDeclarada pergunta={p} cidade={nome} ano={dados.ano} nomes={dados.nomes} />
              </div>
            ))}
          </div>
        </details>
      ))}

      <RodapeFontes fontes={dados.fontes}>
        Santa Catarina publicou o arquivo de 2025 vazio: por isso a comparação para em {dados.ano}.
      </RodapeFontes>

      {preparando && (
        <FormularioMeta
          pastaSigla={preparando.pasta_sugerida}
          contexto={{
            origem: 'MANUAL',
            indicadorNome: nomeDaInvestigacao(comoCaso(preparando)),
            semPropostaIa: true,
            ...preparando.meta,
            planoAcao: [{ acao: preparando.proximo_passo, fontes: [] }],
            prazo: fimDoCicloPadrao(),
          }}
          onFechar={() => setPreparando(null)}
        />
      )}
    </div>
  );
};
