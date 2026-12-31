import React, { useState } from 'react';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type LegislacaoTributaria,
} from '../../services/arrecadacaoApi';
import { TITULO } from '../prefeita/estilos';
import { AlertasJuridicos, dataDoAto } from './AlertaJuridico';
import { CARTAO, RodapeFontes, Selecao, SemResposta, dataBr } from './comuns';

const TRIBUTOS = [
  { id: 'TODOS', nome: 'IPTU, ISS e taxas' },
  { id: 'IPTU', nome: 'IPTU' },
  { id: 'ISS', nome: 'ISS' },
  { id: 'TAXAS', nome: 'Taxas' },
];
const TODOS_OS_ANOS = 'todos';

const NOME_DO_TRIBUTO: Record<string, string> = { TAXAS: 'Taxas', TODOS: 'Todos os impostos' };

/** Ano em que a mudança passa a valer ou, sem essa data, o do ato. */
const anoDe = (e: LegislacaoTributaria['eventos'][number]) => (e.desde ?? e.data).slice(0, 4);

const Linha: React.FC<{ evento: LegislacaoTributaria['eventos'][number] }> = ({ evento: e }) => (
  <li className="border-l-2 border-teal-700/30 pl-4 text-sm text-slate-700">
    <p className="text-xs font-semibold text-slate-600">
      {NOME_DO_TRIBUTO[e.tributo] ?? e.tributo} ·{' '}
      {e.desde ? `vale desde ${dataBr(e.desde)}` : `de ${dataDoAto(e.data)}, sem data de início confirmada`}
    </p>
    <h3 className="text-base font-bold text-slate-900">{e.titulo}</h3>
    <p className="mt-0.5">{e.texto}</p>
    <p className="mt-0.5 text-xs text-slate-600">{e.limite}</p>
    <a
      href={e.url}
      target="_blank"
      rel="noreferrer"
      className="mt-1 inline-block text-xs text-teal-800 underline"
    >
      {e.ato}
    </a>
  </li>
);

/** Onde está a lei de cada cidade. Texto encontrado não é lei conferida. */
export const LegislacaoArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const [cidade, setCidade] = useState(filtros.codigo_base as string);
  const [tributo, setTributo] = useState('TODOS');
  const [ano, setAno] = useState(TODOS_OS_ANOS);
  const { dados, carregando } = useArrecadacao<LegislacaoTributaria>('legislacao', {
    ...filtros,
    cidade,
  });
  if (!dados) return <SemResposta carregando={carregando} />;

  const { escolhida, eventos } = dados;
  // Fora do grupo novo, a cidade segue na lista enquanto estiver escolhida.
  const cidades = dados.cidades.some((c) => c.codigo_ibge === cidade)
    ? dados.cidades
    : [escolhida, ...dados.cidades];
  const anos = [...new Set(eventos.map(anoDe))].sort().reverse();
  const anoValido = anos.includes(ano) ? ano : TODOS_OS_ANOS;
  const doTributo = eventos.filter(
    (e) =>
      (tributo === 'TODOS' || e.tributo === 'TODOS' || e.tributo === tributo) &&
      (anoValido === TODOS_OS_ANOS || anoDe(e) === anoValido)
  );
  const alertas = dados.alertas.filter((a) => tributo === 'TODOS' || a.tributo === tributo);

  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className={TITULO}>Onde está a lei de cada imposto</h2>
        <p className="mt-1 text-sm text-slate-700 leading-relaxed">
          A pesquisa encontrou os textos nos sites das cidades. Nenhum foi conferido por quem responde
          pela lei. Por isso, servem para estudar, e não para calcular o imposto de alguém.
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {dados.resumo.map((r) => (
            <li key={r.tributo} className="rounded-xl bg-fundo px-4 py-3 text-sm text-slate-700">
              <strong className="block text-base text-slate-900">{r.tributo}</strong>
              Texto encontrado em {r.com_texto} de {r.N} cidades. Conferidos: {r.conferidas}.
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Selecao
            rotulo="Cidade"
            valor={cidade}
            opcoes={cidades.map((c) => ({ id: c.codigo_ibge, nome: `${c.nome} (${c.uf})` }))}
            onMudar={setCidade}
          />
          <Selecao rotulo="Imposto" valor={tributo} opcoes={TRIBUTOS} onMudar={setTributo} />
          <Selecao
            rotulo="Mudanças que valem desde"
            valor={anoValido}
            opcoes={[
              { id: TODOS_OS_ANOS, nome: 'Todos os anos' },
              ...anos.map((a) => ({ id: a, nome: a })),
            ]}
            onMudar={setAno}
          />
        </div>
      </section>

      <AlertasJuridicos alertas={alertas} />

      <section className={CARTAO}>
        <h2 className={TITULO}>O que mudou em {escolhida.nome}</h2>
        {doTributo.length > 0 ? (
          <ol className="mt-4 space-y-5">
            {doTributo.map((e) => (
              <Linha key={`${e.ato}-${e.titulo}`} evento={e} />
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-slate-700">
            {eventos.length > 0
              ? 'Nenhuma mudança registrada com esses filtros.'
              : 'As datas das leis desta cidade ainda não foram reconstruídas. Isso não quer dizer que nada mudou.'}
          </p>
        )}
      </section>

      <section className={CARTAO}>
        <h2 className={TITULO}>Textos de {escolhida.nome}</h2>
        {dados.tributos.length === 0 && (
          <p className="mt-2 text-sm text-slate-700">
            Cidade fora da pesquisa, que cobre as 47 com mais de 500 mil habitantes.
          </p>
        )}
        <div className="mt-2 divide-y divide-slate-200">
          {dados.tributos
            .filter((t) => tributo === 'TODOS' || t.id === tributo)
            .map((t) => (
              <details key={t.id} className="py-3 text-sm text-slate-700">
                <summary className="cursor-pointer">
                  <strong className="text-slate-900">{t.nome}:</strong> {t.estado.toLowerCase()}
                  {t.datas_em_parte && ', com parte das datas reconstruída'} ({t.documentos.length}{' '}
                  {t.documentos.length === 1 ? 'endereço' : 'endereços'})
                </summary>
                <ul className="mt-3 space-y-2.5">
                  {t.documentos.map((d) => (
                    <li key={d.id}>
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="break-words text-teal-800 underline"
                      >
                        {d.nome}
                      </a>
                      <span className="block text-xs text-slate-600">
                        {d.estado}.{d.espelho && ' Cópia em site que não é o da cidade.'} Consulta em{' '}
                        {dataBr(d.consulta)}.
                        {d.sha256 && (
                          <span title={d.sha256}> Código de conferência: {d.sha256.slice(0, 12)}.</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
        </div>
      </section>

      <RodapeFontes fontes={dados.fontes}>
        Os arquivos das leis não ficam no sistema: só o endereço e o código que prova qual versão foi
        lida.
      </RodapeFontes>
    </div>
  );
};
