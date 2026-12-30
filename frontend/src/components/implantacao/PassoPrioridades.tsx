import React, { useState } from 'react';
import { CircleCheck, X } from 'lucide-react';
import { salvarImplantacao } from '../../data/implantacaoStore';
import { carregarOkrs } from '../../data/okrsLocalStore';
import {
  apagarRascunho,
  guardarRascunho,
  lerRascunho,
  type Rascunho,
} from '../../data/rascunhoPrioridades';
import type { Implantacao } from '../../services/metasApi';
import { TOTAL_PRIORIDADES, cincoPiores } from '../../utils/assuntosDaPrefeita';
import { RESPOSTA, type Resposta } from './Assunto';
import { ComoCalculamos } from './ComoCalculamos';
import { ListaDeAssuntos } from './ListaDeAssuntos';
import { LinhaEscolhida, RevisarPrioridades } from './RevisarPrioridades';
import { SegundaOpiniao } from './SegundaOpiniao';
import { CARTAO, SALVAR, type PassoProps } from './comum';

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
  const [revisando, setRevisando] = useState(false);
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
  const marcadas = candidatas.filter((c) => respostas[c.id] === 'SIM');
  const cheio = marcadas.length >= TOTAL_PRIORIDADES;
  const retiradas = dados.prioridades.filter((p) => p.resposta && !marcadas.some((c) => c.id === p.id));
  const doTipo = (tipo: Resposta) => candidatas.filter((c) => respostas[c.id] === tipo);

  const semMudanca = dados.prioridades.length > 0 && lerRascunho(ciclo, versao) === null;

  const continuar = async () => {
    const gravou = await executar(() =>
      salvarImplantacao({
        prioridades: marcadas.map((escolhido) => {
          const { id } = escolhido;
          const antes = dados.prioridades.find((p) => p.id === id);
          if (antes) return { id, metaId: antes.metaId, medicao: antes.medicao };
          // Aproveita a meta que a Pasta já tem para este indicador.
          const meta = carregarOkrs().find(
            (o) =>
              o.versao && o.indicadorEstrategicoId === id && o.pastaSigla === escolhido.pastaSigla
          );
          return { id, metaId: meta?.id ?? null, medicao: escolhido.medicao };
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
    setRevisando(false);
    if (!gravou) return;
    apagarRascunho(ciclo);
    irPara(1);
  };

  const avisoRetiradas = retiradas.length > 0 && (
    <p role="status" className="mb-3 text-sm text-amber-900">
      Ao salvar, a resposta da Pasta sobre o que você tirou é apagada. A meta continua em Pastas e metas.
    </p>
  );
  const botaoSalvar = (
    <button
      type="button"
      data-so-abre=""
      disabled={marcadas.length === 0 || ocupado || !podeEditar}
      onClick={() => setRevisando(true)}
      className={`${SALVAR} w-full`}
    >
      Salvar prioridades e continuar
    </button>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
      <aside
        aria-label="Sua lista"
        className="max-lg:contents lg:sticky lg:space-y-4 lg:top-40 lg:col-start-2 lg:row-start-1"
      >
        <div className={`${CARTAO} p-5`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-marinho">Suas prioridades</h2>
            <span aria-live="polite" className="shrink-0 text-sm font-bold text-petroleo">
              {marcadas.length} de {TOTAL_PRIORIDADES}
            </span>
          </div>
          {marcadas.length > 0 ? (
            <ol className="mt-3 space-y-2 text-sm">
              {marcadas.map((c, i) => (
                <LinhaEscolhida key={c.id} tema={c} ordem={i + 1}>
                  <button
                    type="button"
                    aria-label={`Tirar ${c.nome}`}
                    onClick={() => responder(c.id, null)}
                    className="-m-2 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-amber-900 hover:bg-amber-100"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </LinhaEscolhida>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-slate-600">Marque ao menos um assunto. Nada vem marcado.</p>
          )}
          {cheio && (
            <p role="status" className="mt-3 text-sm text-slate-600">
              Lista cheia. Para incluir outro assunto, tire um.
            </p>
          )}
          {(['COLEGIADO', 'NAO'] as const).map(
            (tipo) =>
              doTipo(tipo).length > 0 && (
                <p key={tipo} className="mt-3 text-sm leading-relaxed text-slate-600">
                  <strong className="text-marinho">{RESPOSTA[tipo].rotulo}:</strong>{' '}
                  {doTipo(tipo)
                    .map((c) => c.nome)
                    .join('; ')}
                  .
                </p>
              )
          )}
          <div className="mt-4">
            {avisoRetiradas}
            {botaoSalvar}
          </div>
          <p className="mt-2 text-center text-xs text-slate-600">
            Você revisa antes de salvar e pode mudar depois.
          </p>
        </div>
        {/* No celular, a opinião da IA fica depois dos fatos. */}
        <div className="max-lg:order-last">
          <SegundaOpiniao candidatas={candidatas} />
        </div>
      </aside>

      <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
        {semMudanca && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm">
            <CircleCheck className="h-5 w-5 shrink-0 text-petroleo" aria-hidden="true" />
            <p className="min-w-0 flex-1">
              <b>Prioridades salvas.</b> Próximo passo: definir as metas. Você pode mudar as prioridades quando
              quiser.
            </p>
            <button
              type="button"
              onClick={() => irPara(1)}
              className="rounded font-bold text-petroleo hover:underline focus-visible:outline-2 focus-visible:outline-petroleo"
            >
              Ir para as metas
            </button>
          </div>
        )}
        <ComoCalculamos
          pesos={pesosNota}
          resposta={metodo}
          onResponder={(r) => mudar({ respostas, metodo: r })}
        />
        <ListaDeAssuntos
          piores={piores}
          outros={outros}
          ciclo={ciclo}
          respostas={respostas}
          cheio={cheio}
          onResponder={responder}
        />
        <div className="lg:hidden">{botaoSalvar}</div>
      </div>
      {revisando && (
        <RevisarPrioridades
          temas={marcadas}
          ocupado={ocupado}
          aviso={avisoRetiradas}
          onVoltar={() => setRevisando(false)}
          onConfirmar={() => void continuar()}
        />
      )}
    </div>
  );
};
