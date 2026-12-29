import React, { useEffect, useRef, useState } from 'react';
import { CodigoConsultor } from '../components/assistant/CodigoConsultor';
import { okrParaIa } from '../components/assistant/okrParaIa';
import { PautaDaPrefeita } from '../components/colegiado/PautaDaPrefeita';
import { RespostaColegiado } from '../components/colegiado/RespostaColegiado';
import { prazoVencido } from '../components/metas/CamposMeta';
import { BOTAO, BOTAO_PRINCIPAL, CARTAO, LINK, TITULO } from '../components/prefeita/estilos';
import { AvisoModeloReferenciaBanner } from '../components/SeletorCidade';
import { useCidadeAtiva } from '../context/CidadeContext';
import { useAcompanhamento } from '../data/acompanhamentoStore';
import { descreverCobranca, useCobrancas } from '../data/cobrancasStore';
import { guardarTroca, historicoParaIa, limparConversa, useConversa } from '../data/colegiadoStore';
import { useImplantacao } from '../data/implantacaoStore';
import { PASTAS_JOINVILLE_CATALOGO, carregarOkrs } from '../data/okrsLocalStore';
import { useLeituraPastas } from '../hooks/useLeituraPastas';
import { ErroAssistente, guardarCodigoAssistente, perguntarAoColegiado } from '../services/api';
import { ROTULO_SEMAFORO_CURTO } from '../utils/leituraPasta';
import { assuntosDoColegiado } from '../utils/assuntosDoColegiado';
import { prioridadesParaIa } from '../utils/prioridadesDaPrefeita';

const PARA_COMECAR = [
  'O que levar à reunião de hoje?',
  'Em que a cidade está mais longe das melhores?',
  'Quais Pastas precisam trabalhar juntas para reduzir as mortes no trânsito?',
  'Joinville arrecada bem? Por onde melhorar?',
];

const SEM_FICHAS = PASTAS_JOINVILLE_CATALOGO.map((p) => p.sigla).filter(
  (sigla) => !__BASE_DAS_PASTAS__.fichas[sigla]
);

function emLista(itens: string[]): string {
  return itens.length < 2 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

export const ColegiadoView: React.FC<{ onAbrirImplantacao: () => void }> = ({ onAbrirImplantacao }) => {
  const { cidadeAtiva, ehJoinville } = useCidadeAtiva();
  const { dados, loading, baseDeApoio } = useLeituraPastas();
  const { implantacao, leitura: leituraPrioridades } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const { cobrancas } = useCobrancas();
  const conversa = useConversa();

  const [texto, setTexto] = useState('');
  const [emCurso, setEmCurso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pedidoCodigo, setPedidoCodigo] = useState<{ pergunta: string; recusado: boolean } | null>(null);
  /** Pergunta anterior reaberta. Sem escolha, vale a última. */
  const [reaberta, setReaberta] = useState<number | null>(null);
  const topo = useRef<HTMLDivElement>(null);

  const troca = conversa.find((t) => t.id === reaberta) ?? conversa.at(-1) ?? null;
  const outras = conversa.filter((t) => t !== troca);

  useEffect(() => {
    if (emCurso) topo.current?.scrollIntoView({ block: 'start' });
  }, [emCurso]);

  const perguntar = async (pergunta: string, comCodigoNovo = false) => {
    const limpa = pergunta.trim();
    if (limpa.length < 2 || emCurso) return;
    setEmCurso(limpa);
    setErro(null);
    setPedidoCodigo(null);
    try {
      const metas = [...carregarOkrs()].sort((a, b) => Number(prazoVencido(b)) - Number(prazoVencido(a)));
      const resposta = await perguntarAoColegiado({
        cidade_ibge: cidadeAtiva.codigoIbge ?? '',
        pergunta: limpa,
        prioridades_da_tela: prioridadesParaIa(implantacao, acompanhamento) ?? undefined,
        semaforo_contexto: baseDeApoio
          ? []
          : (dados.semaforo_pastas ?? [])
              .filter((p) => p.semaforo_status !== 'SEM_DADOS')
              .map((p) => ({
                pasta: p.sigla,
                cor: ROTULO_SEMAFORO_CURTO[p.semaforo_status],
                motivos: p.semaforo_motivos,
              })),
        okrs_contexto: metas.slice(0, 12).map(okrParaIa),
        cobrancas_contexto: cobrancas
          .filter((c) => c.situacao !== 'ENCERRADA')
          .slice(0, 12)
          .map(descreverCobranca),
        historico: historicoParaIa(conversa),
      });
      if (resposta.modo === 'SEM_IA') {
        setErro(resposta.resposta);
        setTexto(limpa);
        return;
      }
      guardarTroca(limpa, resposta);
      setReaberta(null);
      setTexto('');
    } catch (falha) {
      setTexto(limpa);
      if (falha instanceof ErroAssistente && falha.status === 401) {
        guardarCodigoAssistente(null);
        setPedidoCodigo({ pergunta: limpa, recusado: comCodigoNovo });
      } else {
        setErro(
          (falha instanceof ErroAssistente && falha.status === 503 && falha.message) ||
            'O servidor não respondeu. A sua pergunta continua no campo: tente de novo em alguns instantes.'
        );
      }
    } finally {
      setEmCurso(null);
    }
  };

  // Sem a situação e as prioridades, a resposta poderia contrariar as outras telas.
  const carregando = loading || leituraPrioridades === 'carregando';
  const bloqueado = emCurso !== null || carregando || !ehJoinville;
  const campo = (rotulo: string, exemplo: string, principal: boolean) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void perguntar(texto);
      }}
      className={`${CARTAO} flex flex-col sm:flex-row sm:items-end gap-3`}
    >
      <label className="flex-1 min-w-0 space-y-2">
        <span className="block font-semibold text-slate-900">{rotulo}</span>
        <input
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={500}
          disabled={emCurso !== null || !ehJoinville}
          placeholder={exemplo}
          className="w-full min-h-12 px-3.5 text-base text-slate-900 placeholder:text-slate-500 bg-white border border-slate-400 rounded-lg focus:border-teal-700 focus:outline-2 focus:outline-teal-700"
        />
      </label>
      <button
        type="submit"
        disabled={bloqueado || texto.trim().length < 2}
        className={`${principal ? BOTAO_PRINCIPAL : BOTAO} min-h-12 w-full sm:w-auto`}
      >
        {carregando ? 'Carregando…' : 'Perguntar'}
      </button>
    </form>
  );

  return (
    <div ref={topo} className="max-w-4xl mx-auto space-y-4 scroll-mt-6">
      <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Colegiado</h1>
          <p className="mt-1 text-sm sm:text-base text-slate-600">
            Uma pergunta para todas as Pastas e a Arrecadação. A IA junta o que cada uma tem e mostra de onde
            veio.
          </p>
        </div>
        {conversa.length > 0 && !emCurso && (
          <button
            type="button"
            onClick={() => {
              limparConversa();
              setReaberta(null);
              setErro(null);
            }}
            className={`${BOTAO} self-start`}
          >
            Nova conversa
          </button>
        )}
      </header>

      <AvisoModeloReferenciaBanner />

      {emCurso ? (
        <section role="status" className="bg-teal-900 text-white rounded-xl p-5 sm:p-7">
          <p className="text-sm text-teal-100">Pergunta</p>
          <h2 className="mt-0.5 text-xl sm:text-2xl font-bold leading-tight break-words">{emCurso}</h2>
          <p className="mt-4 text-lg text-teal-50">
            Consultando as Pastas e conferindo as fontes. Costuma levar uns 10 segundos.
          </p>
        </section>
      ) : (
        <>
          {erro && (
            <p role="alert" className="px-4 py-3 text-amber-900 bg-amber-50 border border-amber-200 rounded-xl">
              {erro}
            </p>
          )}
          {pedidoCodigo && (
            <CodigoConsultor
              recusado={pedidoCodigo.recusado}
              enviando={false}
              onInformar={(codigo) => {
                guardarCodigoAssistente(codigo);
                void perguntar(pedidoCodigo.pergunta, true);
              }}
            />
          )}

          {troca ? (
            <>
              <RespostaColegiado key={troca.id} troca={troca} />
              {campo('Continuar a conversa', 'E quanto custa uma creche?', false)}
              {outras.length > 0 && (
                <section className={CARTAO}>
                  <h2 className={TITULO}>Outras perguntas desta conversa</h2>
                  <ul className="mt-3">
                    {outras.map((t) => (
                      <li key={t.id} className="border-t border-slate-200">
                        <button
                          type="button"
                          onClick={() => {
                            setReaberta(t.id);
                            topo.current?.scrollIntoView({ block: 'start' });
                          }}
                          className={`${LINK} w-full min-h-12 text-base`}
                        >
                          {t.pergunta}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <p className="text-sm text-slate-600">
                A IA usa só o que está no CitInsight. Frase com número que não está na fonte citada é retirada
                antes de aparecer aqui.
              </p>
            </>
          ) : (
            <>
              {campo('O que a reunião quer saber?', 'Escreva a pergunta como você falaria', true)}
              {ehJoinville && (
                <PautaDaPrefeita
                  assuntos={assuntosDoColegiado(implantacao, acompanhamento)}
                  implantacao={implantacao}
                  bloqueado={bloqueado}
                  onPerguntar={(pergunta) => void perguntar(pergunta)}
                  onAbrirImplantacao={onAbrirImplantacao}
                />
              )}
              <section className={CARTAO}>
                <h2 className={TITULO}>Para começar</h2>
                <ul className="mt-3">
                  {PARA_COMECAR.map((pergunta) => (
                    <li key={pergunta} className="border-t border-slate-200">
                      <button
                        type="button"
                        disabled={bloqueado}
                        onClick={() => void perguntar(pergunta)}
                        className={`${LINK} w-full min-h-12 py-2 text-base disabled:text-slate-500 disabled:no-underline`}
                      >
                        {pergunta}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className={CARTAO}>
                <h2 className={TITULO}>O que a IA consulta</h2>
                <p className="mt-2 text-slate-700 leading-relaxed">
                  Os indicadores e as fichas das Pastas, os casos de Arrecadação, a Ouvidoria de 2025, os
                  índices, e as prioridades, metas e cobranças do momento.
                </p>
                {SEM_FICHAS.length > 0 && (
                  <p className="mt-2 text-slate-700 leading-relaxed">
                    <strong className="font-semibold">Ainda sem fichas próprias:</strong> {emLista(SEM_FICHAS)}.
                    Sobre elas, a IA diz o que não sabe.
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
};
