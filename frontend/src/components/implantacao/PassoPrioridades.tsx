import React, { useState } from 'react';
import { X } from 'lucide-react';
import { salvarImplantacao } from '../../data/implantacaoStore';
import { carregarOkrs } from '../../data/okrsLocalStore';
import {
  apagarRascunho,
  guardarRascunho,
  lerRascunho,
  type Rascunho,
} from '../../data/rascunhoPrioridades';
import type { CandidataPrioridade, Implantacao } from '../../services/metasApi';
import { TOTAL_PRIORIDADES, cincoPiores } from '../../utils/assuntosDaPrefeita';
import { SimboloDoTema } from '../prefeita/SimboloDoTema';
import { RESPOSTA, type Resposta } from './Assunto';
import { CincoPiores } from './CincoPiores';
import { ComoCalculamos } from './ComoCalculamos';
import { ListaDeAssuntos } from './ListaDeAssuntos';
import { CARTAO, PRINCIPAL, type PassoProps } from './comum';

const doServidor = (dados: Implantacao): Rascunho => ({
  respostas: {
    ...dados.respostas,
    ...Object.fromEntries(dados.prioridades.map((p) => [p.id, 'SIM' as const])),
  },
  metodo: dados.metodo ?? null,
});

/** Os cinco piores em destaque e, abaixo, todos os outros. Nada vem marcado, e a IA só opina se ela pedir. */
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
  const mudar = (novo: Rascunho) => {
    setRascunho(novo);
    guardarRascunho(ciclo, versao, novo);
  };
  const responder = (id: string, resposta: Resposta | null) => {
    const { [id]: _, ...resto } = respostas;
    mudar({ respostas: resposta ? { ...resto, [id]: resposta } : resto, metodo });
  };

  const piores = cincoPiores(candidatas);
  const outros = candidatas.filter((c) => !piores.includes(c));
  const marcadas = candidatas.filter((c) => respostas[c.id] === 'SIM').map((c) => c.id);
  const cheio = marcadas.length >= TOTAL_PRIORIDADES;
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

  const botaoContinuar = (
    <button
      type="button"
      disabled={marcadas.length === 0 || ocupado || !podeEditar}
      onClick={() => void continuar()}
      className={`${PRINCIPAL} w-full`}
    >
      {ocupado ? 'Salvando…' : 'Continuar para as metas'}
    </button>
  );

  return (
    <>
      <CincoPiores temas={piores} ciclo={ciclo} respostas={respostas} cheio={cheio} onResponder={responder} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem] items-start">
      <aside
        aria-label="Sua lista"
        className={`${CARTAO} p-5 space-y-4 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-38`}
      >
        <h2 className="text-base font-bold text-slate-900">Suas prioridades de {ciclo}</h2>
        {marcadas.length > 0 && (
          <ol className="space-y-2">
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
                    onClick={() => responder(id, null)}
                    className="shrink-0 grid place-items-center w-11 h-11 rounded-lg hover:bg-teal-100"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        <p aria-live="polite" className="text-sm text-slate-700">
          {marcadas.length === 0
            ? `Escolha até ${TOTAL_PRIORIDADES}. Nada vem marcado.`
            : cheio
              ? 'Lista cheia. Para incluir outro assunto, tire um.'
              : `${marcadas.length} de ${TOTAL_PRIORIDADES} escolhidas.`}
        </p>
        {(['COLEGIADO', 'NAO'] as const).map(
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
        {retiradas.length > 0 && (
          <p role="status" className="text-sm text-amber-900">
            Ao continuar, a resposta da Pasta sobre o que você tirou é apagada. A meta continua em
            Pastas e metas.
          </p>
        )}
        {botaoContinuar}
      </aside>

      <div className="space-y-5 min-w-0 lg:col-start-1 lg:row-start-1">
        <ComoCalculamos
          pesos={pesosNota}
          resposta={metodo}
          onResponder={(r) => mudar({ respostas, metodo: r })}
        />
        <ListaDeAssuntos
          temas={outros}
          ciclo={ciclo}
          respostas={respostas}
          cheio={cheio}
          onResponder={responder}
        />
        <div className="lg:hidden">{botaoContinuar}</div>
      </div>
      </div>
    </>
  );
};
