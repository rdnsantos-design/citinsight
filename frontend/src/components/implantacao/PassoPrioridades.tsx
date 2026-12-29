import React, { useEffect, useRef, useState } from 'react';
import { Check, Minus, Users, X } from 'lucide-react';
import { salvarImplantacao } from '../../data/implantacaoStore';
import { carregarOkrs } from '../../data/okrsLocalStore';
import {
  apagarRascunho,
  guardarRascunho,
  lerRascunho,
  type Rascunho,
} from '../../data/rascunhoPrioridades';
import type { CandidataPrioridade, Implantacao, RespostaMetodo } from '../../services/metasApi';
import { TOTAL_PRIORIDADES, assuntosPrincipais } from '../../utils/assuntosDaPrefeita';
import { SimboloDoTema } from '../prefeita/SimboloDoTema';
import { AssuntoEmFoco } from './AssuntoEmFoco';
import { ListaCompleta } from './ListaCompleta';
import { SugestaoDaIa } from './SugestaoDaIa';
import { CARTAO, PRINCIPAL, SECUNDARIO, type PassoProps } from './comum';

type Resposta = Rascunho['respostas'][string];

const RESPOSTA: Record<Resposta, { rotulo: string; Icone: typeof Check; cor: string }> = {
  SIM: { rotulo: 'É prioridade', Icone: Check, cor: 'border-teal-700 bg-teal-50 text-teal-900' },
  NAO: { rotulo: 'Não agora', Icone: Minus, cor: 'border-slate-300 bg-slate-100 text-slate-600' },
  COLEGIADO: {
    rotulo: 'Para o colegiado',
    Icone: Users,
    cor: 'border-amber-300 bg-amber-50 text-amber-900',
  },
};

const doServidor = (dados: Implantacao): Rascunho => ({
  respostas: {
    ...dados.respostas,
    ...Object.fromEntries(dados.prioridades.map((p) => [p.id, 'SIM' as const])),
  },
  metodo: dados.metodo ?? null,
});

const Metodo: React.FC<{
  pesos: NonNullable<Implantacao['pesosNota']>;
  resposta: RespostaMetodo | null;
  tituloRef: React.RefObject<HTMLHeadingElement | null>;
  onResponder: (resposta: RespostaMetodo) => void;
}> = ({ pesos, resposta, tituloRef, onResponder }) => {
  const partes: Array<[string, number, string]> = [
    [
      'Distância',
      pesos.distancia,
      'Quantas cidades do mesmo porte estão melhores que Joinville.',
    ],
    [
      'Importância',
      pesos.importancia,
      'Quanto a falta do serviço pesa na vida do cidadão. Hoje é uma hipótese técnica. A análise de importância e desempenho (IPA) entra quando houver pesquisa com os moradores.',
    ],
    ['Peso nos índices', pesos.peso, 'Quanto o assunto conta no CLP, no IPS e no Connected Smart Cities.'],
  ];
  return (
    <div className="space-y-5">
      <div>
        <h2
          ref={tituloRef}
          tabIndex={-1}
          className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 outline-none"
        >
          Como os assuntos foram ordenados
        </h2>
        <p className="mt-1 text-base text-slate-700 leading-relaxed">
          Cada assunto recebe uma nota de 0 a 100, feita de três partes. Você concorda com esse critério?
        </p>
      </div>
      <div className="flex h-4 gap-1" aria-hidden="true">
        {partes.map(([nome, peso], i) => (
          <span
            key={nome}
            style={{ width: `${peso}%` }}
            className={`rounded-sm ${['bg-teal-800', 'bg-teal-600', 'bg-teal-600/40'][i]}`}
          />
        ))}
      </div>
      <dl className="grid gap-4 sm:grid-cols-3">
        {partes.map(([nome, peso, texto]) => (
          <div key={nome}>
            <dt className="font-semibold text-slate-900">
              <span className="block text-2xl font-bold tabular-nums">{peso}%</span>
              {nome}
            </dt>
            <dd className="mt-1 text-sm text-slate-700 leading-relaxed">{texto}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => onResponder('CONCORDA')} className={PRINCIPAL}>
          Concordo com o critério
        </button>
        <button type="button" onClick={() => onResponder('DISCUTIR')} className={SECUNDARIO}>
          Quero discutir o critério
        </button>
      </div>
      <p className="text-sm text-slate-600">
        {resposta === 'DISCUTIR' && 'Você pediu para discutir este critério. '}
        Se quiser discutir, fica anotado e a ordem continua esta por enquanto. A decisão sobre cada
        assunto é sua nos dois casos.
      </p>
    </div>
  );
};

/** Um assunto por vez: primeiro os fatos, depois a decisão dela. A opinião da IA só vem se ela pedir. */
export const PassoPrioridades: React.FC<PassoProps> = ({
  dados,
  ocupado,
  podeEditar,
  executar,
  irPara,
}) => {
  const { ciclo, versao, candidatas, pesosNota } = dados;
  const [{ respostas, metodo }, setRascunho] = useState<Rascunho>(
    () => lerRascunho(ciclo, versao) ?? doServidor(dados)
  );
  // A fila fica parada enquanto a tela está aberta: marcar um assunto na lista não o tira do lugar.
  const [fila] = useState<CandidataPrioridade[]>(() => {
    const principais = new Set(assuntosPrincipais(candidatas));
    return candidatas.filter((c) => principais.has(c) || respostas[c.id]);
  });
  const [foco, setFoco] = useState<string>(() =>
    pesosNota && !metodo ? 'metodo' : (fila.find((c) => !respostas[c.id])?.id ?? 'fim')
  );
  const titulo = useRef<HTMLHeadingElement | null>(null);
  const cartao = useRef<HTMLElement | null>(null);
  const jaMudou = useRef(false);

  useEffect(() => {
    // Ao trocar de assunto, quem usa teclado ou leitor de tela começa pelo título novo.
    if (jaMudou.current) {
      titulo.current?.focus({ preventScroll: true });
      if ((cartao.current?.getBoundingClientRect().top ?? 0) < 0) cartao.current?.scrollIntoView();
    }
    jaMudou.current = true;
  }, [foco]);

  const mudar = (novo: Rascunho) => {
    setRascunho(novo);
    guardarRascunho(ciclo, versao, novo);
  };
  const proximo = (depoisDe: string | null, r: Rascunho['respostas']) => {
    const inicio = fila.findIndex((c) => c.id === depoisDe) + 1;
    const falta = [...fila.slice(inicio), ...fila.slice(0, inicio)].find((c) => !r[c.id]);
    setFoco(falta?.id ?? 'fim');
  };
  const responder = (id: string, resposta: Resposta) => {
    const novas = { ...respostas, [id]: resposta };
    mudar({ respostas: novas, metodo });
    proximo(id, novas);
  };
  const tirar = (id: string) => {
    const { [id]: _, ...resto } = respostas;
    mudar({ respostas: resto, metodo });
  };

  const marcadas = candidatas.filter((c) => respostas[c.id] === 'SIM').map((c) => c.id);
  const cheio = marcadas.length >= TOTAL_PRIORIDADES;
  const vistos = fila.filter((c) => respostas[c.id]).length;
  const naFila = new Set(fila.map((c) => c.id));
  const tema = fila.find((c) => c.id === foco);
  const atual = tema && respostas[tema.id];
  const semVaga = cheio && atual !== 'SIM';
  const retiradas = dados.prioridades.filter((p) => p.resposta && !marcadas.includes(p.id));
  const doTipo = (tipo: Resposta) => candidatas.filter((c) => respostas[c.id] === tipo);

  const continuar = async () => {
    const gravou = await executar(() =>
      salvarImplantacao({
        prioridades: marcadas.map((id) => {
          const antes = dados.prioridades.find((p) => p.id === id);
          if (antes) return { id, metaId: antes.metaId, medicao: antes.medicao };
          const escolhido = candidatas.find((c) => c.id === id);
          // Aproveita a meta que a Pasta já tem para este indicador.
          const meta = carregarOkrs().find(
            (o) =>
              o.versao && o.indicadorEstrategicoId === id && o.pastaSigla === escolhido?.pastaSigla
          );
          return { id, metaId: meta?.id ?? null, medicao: escolhido?.medicao ?? null };
        }),
        // Um servidor ainda na versão anterior não conhece estes campos e recusaria a gravação.
        ...(dados.respostas && {
          metodo,
          respostas: Object.fromEntries(
            Object.entries(respostas).flatMap(([id, r]) => (r === 'SIM' ? [] : [[id, r] as const]))
          ),
        }),
      })
    );
    if (!gravou) return;
    apagarRascunho(ciclo);
    irPara(1);
  };

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start">
        <section
          ref={cartao}
          aria-label="Assunto em decisão"
          className={`${CARTAO} scroll-mt-20 p-5 sm:p-7 space-y-6`}
        >
          <div>
            <p className="text-sm font-semibold text-slate-700">
              {vistos} de {fila.length} assuntos vistos
            </p>
            <div className="mt-2 flex gap-1" aria-hidden="true">
              {fila.map((c) => (
                <span
                  key={c.id}
                  className={`h-1.5 flex-1 rounded-full ${
                    c.id === foco ? 'bg-orange-600' : respostas[c.id] ? 'bg-teal-700' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          {foco === 'metodo' && pesosNota && (
            <Metodo
              pesos={pesosNota}
              resposta={metodo}
              tituloRef={titulo}
              onResponder={(r) => {
                mudar({ respostas, metodo: r });
                proximo(null, respostas);
              }}
            />
          )}

          {tema && (
            <>
              <AssuntoEmFoco tema={tema} pesos={pesosNota} tituloRef={titulo} />
              <div className="space-y-3 border-t border-slate-200 pt-5">
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
                  <button
                    type="button"
                    aria-pressed={atual === 'SIM'}
                    disabled={semVaga || (tema.congelado && atual !== 'SIM')}
                    onClick={() => responder(tema.id, 'SIM')}
                    className={PRINCIPAL}
                  >
                    Concordo, é prioridade
                  </button>
                  <button
                    type="button"
                    aria-pressed={atual === 'NAO'}
                    onClick={() => responder(tema.id, 'NAO')}
                    className={SECUNDARIO}
                  >
                    Não agora
                  </button>
                  <button
                    type="button"
                    aria-pressed={atual === 'COLEGIADO'}
                    onClick={() => responder(tema.id, 'COLEGIADO')}
                    className={SECUNDARIO}
                  >
                    Discutir no colegiado
                  </button>
                </div>
                {atual && (
                  <p className="text-sm text-slate-700">
                    Sua resposta: <strong>{RESPOSTA[atual].rotulo.toLowerCase()}</strong>. Escolha outra
                    para mudar.
                  </p>
                )}
                {semVaga && (
                  <p className="text-sm text-amber-900">
                    As cinco vagas estão ocupadas. Para incluir este assunto, tire um da sua lista.
                  </p>
                )}
                <SugestaoDaIa key={tema.id} tema={tema} ciclo={ciclo} />
              </div>
            </>
          )}

          {foco === 'fim' && (
            <div className="space-y-4">
              <h2
                ref={titulo}
                tabIndex={-1}
                className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 outline-none"
              >
                Você já viu os {fila.length} assuntos principais
              </h2>
              <p className="text-base text-slate-700 leading-relaxed">
                Confira a sua lista e continue para as metas. Para rever um assunto, toque no símbolo
                dele.
              </p>
              {(['NAO', 'COLEGIADO'] as const).map(
                (tipo) =>
                  doTipo(tipo).length > 0 && (
                    <p key={tipo} className="text-sm text-slate-700 leading-relaxed">
                      <strong className="text-slate-900">{RESPOSTA[tipo].rotulo}:</strong>{' '}
                      {doTipo(tipo)
                        .map((c) => c.nome)
                        .join('; ')}
                      .
                    </p>
                  )
              )}
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section aria-label="Sua lista" className={`${CARTAO} p-5`}>
            <h2 className="text-base font-bold text-slate-900">Suas prioridades de {ciclo}</h2>
            <ol className="mt-3 space-y-2">
              {marcadas.map((id) => {
                const c = candidatas.find((x) => x.id === id) as CandidataPrioridade;
                return (
                  <li
                    key={id}
                    className="flex items-center gap-3 rounded-lg bg-teal-50 pl-3 text-sm font-semibold text-teal-950"
                  >
                    <SimboloDoTema nome={c.nome} pastaSigla={c.pastaSigla} className="w-5 h-5 shrink-0" />
                    <span className="flex-1 min-w-0 py-2 leading-snug">{c.nome}</span>
                    <button
                      type="button"
                      aria-label={`Tirar ${c.nome}`}
                      onClick={() => tirar(id)}
                      className="shrink-0 grid place-items-center w-11 h-11 rounded-lg hover:bg-teal-100"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
              {Array.from({ length: Math.max(0, TOTAL_PRIORIDADES - marcadas.length) }, (_, i) => (
                <li
                  key={`vaga-${i}`}
                  className="hidden lg:flex items-center min-h-11 rounded-lg border border-dashed border-slate-300 px-3 text-sm text-slate-500"
                >
                  Vaga livre
                </li>
              ))}
            </ol>
            {!cheio && (
              <p className="lg:hidden mt-2 text-sm text-slate-600">
                Ainda {marcadas.length === TOTAL_PRIORIDADES - 1 ? 'cabe 1' : `cabem ${TOTAL_PRIORIDADES - marcadas.length}`}.
              </p>
            )}
          </section>

          <nav aria-label="Assuntos" className={`${CARTAO} p-5`}>
            <h2 className="text-base font-bold text-slate-900">Todos os principais</h2>
            <ul className="mt-3 grid grid-cols-5 gap-2">
              {fila.map((c) => {
                const r = respostas[c.id];
                const Selo = r && RESPOSTA[r].Icone;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      title={c.nome}
                      aria-label={`${c.nome}: ${r ? RESPOSTA[r].rotulo.toLowerCase() : 'ainda por ver'}`}
                      aria-current={c.id === foco ? 'true' : undefined}
                      onClick={() => setFoco(c.id)}
                      className={`relative grid place-items-center w-full h-11 rounded-lg border ${
                        r ? RESPOSTA[r].cor : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      } ${c.id === foco ? 'ring-2 ring-orange-600' : ''}`}
                    >
                      <SimboloDoTema nome={c.nome} pastaSigla={c.pastaSigla} className="w-5 h-5" />
                      {Selo && (
                        <Selo
                          className="absolute -top-1.5 -right-1.5 w-4 h-4 p-0.5 rounded-full bg-white border border-current"
                          strokeWidth={3}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {pesosNota && (
              <button
                type="button"
                onClick={() => setFoco('metodo')}
                className="mt-3 min-h-11 text-sm font-semibold text-teal-800 hover:underline"
              >
                Rever o critério da ordem
              </button>
            )}
          </nav>
        </aside>
      </div>

      <ListaCompleta
        temas={candidatas.filter((c) => !naFila.has(c.id))}
        marcadas={marcadas}
        cheio={cheio}
        onMudar={(id) =>
          marcadas.includes(id) ? tirar(id) : mudar({ respostas: { ...respostas, [id]: 'SIM' }, metodo })
        }
      />

      {retiradas.length > 0 && (
        <p role="status" className="text-sm text-amber-900">
          Ao continuar, a resposta da Pasta sobre o que você tirou é apagada. A meta continua em
          Pastas e metas.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
        <span aria-live="polite" className="text-sm font-semibold text-slate-900">
          {marcadas.length === 0
            ? 'Escolha pelo menos uma prioridade'
            : marcadas.length === 1
              ? '1 prioridade escolhida'
              : `${marcadas.length} prioridades escolhidas`}
        </span>
        <button
          type="button"
          disabled={marcadas.length === 0 || ocupado || !podeEditar}
          onClick={() => void continuar()}
          className={PRINCIPAL}
        >
          {ocupado ? 'Salvando…' : 'Continuar para as metas'}
        </button>
      </div>
    </>
  );
};
