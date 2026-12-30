import React, { useRef, useState } from 'react';
import { CircleAlert, Info, LoaderCircle, Pencil, WandSparkles } from 'lucide-react';
import { formatarDia } from '../../data/cobrancasStore';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  avancarImplantacao,
  mudarPrioridade,
  sincronizarImplantacao,
} from '../../data/implantacaoStore';
import { carregarOkrs, mensagemDeErro } from '../../data/okrsLocalStore';
import { pedirProposta, propostaPedida } from '../../data/propostasPedidas';
import type { CandidataPrioridade, PrioridadeImplantacao, PropostaOkr } from '../../services/metasApi';
import { numerosDoTema } from '../../utils/prioridadesDaPrefeita';
import { CLASSE_CAMPO } from '../cobrancas/FormularioCobranca';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { NumeroRotulado } from '../dados/NumeroRotulado';
import { SeloRascunho } from '../dados/SeloRascunho';
import { comUnidade } from '../metas/CamposMeta';
import { FormularioMeta } from '../metas/FormularioMeta';
import { TermosMetaResumo } from './TermosMetaResumo';
import { CARTAO, PRINCIPAL, SALVAR, SECUNDARIO, type PassoProps } from './comum';
import { numeroDoTema } from './dadosDoTema';

const FOCO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo';
const ESCREVER = `inline-flex items-center justify-center gap-2 rounded-xl border-2 border-marinho px-5 py-3 font-bold text-marinho hover:bg-slate-50 ${FOCO}`;
const ESCREVER_CHEIO = `inline-flex items-center justify-center gap-2 rounded-xl bg-marinho px-5 py-3 font-bold text-white hover:opacity-90 ${FOCO}`;

const mesDoPrazo = (prazo: string) =>
  new Date(`${prazo}T12:00:00`)
    .toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
    .replace('.', '')
    .replace(' de ', '/');

/** Hoje, a cidade do meio e o prazo, lado a lado. */
const Fatos: React.FC<{ tema: CandidataPrioridade; prazo: string }> = ({ tema, prazo }) => {
  const numeros = numerosDoTema(tema);
  const ano = numeros?.ano ?? 'ano não informado';
  const caixa = 'rounded-xl bg-fundo p-4 space-y-1';
  const numero = 'text-2xl font-extrabold text-marinho';
  return (
    <div className="my-5 grid gap-3 grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
      <div className={caixa}>
        <NumeroRotulado
          rotulo={numeros ? `Hoje em Joinville · ${ano}` : 'Hoje em Joinville'}
          valor={numeros?.valor ?? null}
          unidade={numeros?.unidade ?? null}
          motivo="Ainda não há número de Joinville"
          className={numero}
        />
        {numeros && <EtiquetaOrigem origem="publicos" />}
      </div>
      <div className={caixa}>
        <NumeroRotulado
          rotulo={numeros?.meio != null ? `Cidade do meio · ${ano}` : 'Cidade do meio'}
          valor={numeros?.meio ?? null}
          unidade={numeros?.unidade === '%' ? '%' : null}
          motivo="Sem número para comparar"
          className={numero}
        />
        {numeros?.meio != null && <EtiquetaOrigem origem="publicos" />}
      </div>
      <div className={caixa}>
        <p className="text-xs text-slate-600">Prazo da meta</p>
        <p className={numero}>{mesDoPrazo(prazo)}</p>
        <EtiquetaOrigem origem="confirmar" />
      </div>
    </div>
  );
};

/** O que a IA escreveu. Nada foi gravado: a meta passa pelo formulário antes. */
const RascunhoDaIa: React.FC<{ proposta: PropostaOkr }> = ({ proposta }) => (
  <div className="space-y-4">
    <p className="text-xl font-bold text-marinho">{proposta.objetivo}</p>
    <ul className="space-y-3 text-sm text-slate-700">
      {proposta.resultados.map((r) => (
        <li key={r.descricao}>
          <strong className="text-marinho">{r.descricao}</strong>
          <span className="block font-semibold tabular-nums">
            {r.valor_alvo === null
              ? 'Sem alvo em número'
              : `${r.valor_inicial === null ? 'Para' : `De ${comUnidade(r.valor_inicial, r.unidade)} para`} ${comUnidade(r.valor_alvo, r.unidade)}`}
          </span>
          <span className="block text-slate-600">{r.base_do_alvo}</span>
        </li>
      ))}
    </ul>
    {proposta.acoes.length > 0 && (
      <div>
        <h3 className="mb-2 text-base font-bold text-marinho">Ações sugeridas</h3>
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
          {proposta.acoes.map((a) => (
            <li key={a.acao}>{a.acao}</li>
          ))}
        </ul>
      </div>
    )}
    {proposta.numeros_a_conferir.length > 0 && (
      <p className="text-sm text-amber-900">
        <strong>Números sem fonte no material, a conferir:</strong> {proposta.numeros_a_conferir.join('; ')}
      </p>
    )}
    <p className="text-xs text-slate-600">
      O alvo pode mudar de um pedido para outro. Discuta com a Pasta antes de confirmar.
    </p>
  </div>
);

const Etiqueta: React.FC<{ situacao: PrioridadeImplantacao['situacao'] }> = ({ situacao }) => (
  <span className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${COR_SITUACAO[situacao]}`}>
    {ROTULO_SITUACAO[situacao]}
  </span>
);

/** Um assunto da lista: o que já se sabe e se a IA pode ajudar. */
const ItemDaLista: React.FC<{
  prioridade: PrioridadeImplantacao;
  tema: CandidataPrioridade;
  aberto: boolean;
  onAbrir: () => void;
}> = ({ prioridade, tema, aberto, onAbrir }) => {
  const numero = numeroDoTema(tema);
  return (
    <li>
      <button
        type="button"
        aria-current={aberto ? 'true' : undefined}
        onClick={onAbrir}
        className={`w-full rounded-xl border-2 bg-white p-4 text-left ${FOCO} ${
          aberto ? 'border-petroleo' : 'border-transparent hover:border-slate-300'
        }`}
      >
        <span className="block text-base font-bold text-marinho">{tema.nome}</span>
        <span className="mb-1.5 block text-xs text-slate-600">
          Pasta {tema.pastaSigla} · {numero ? `${numero.valor} (${numero.ano})` : 'Sem dado'}
        </span>
        <Etiqueta situacao={prioridade.situacao} />
        {!prioridade.termos && !tema.congelado && (
          <span
            className={`mt-2 flex items-start gap-1 text-xs ${tema.indicador ? 'font-semibold text-petroleo' : 'text-slate-600'}`}
          >
            {tema.indicador ? (
              <>
                <WandSparkles className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />A IA pode fazer um rascunho
              </>
            ) : (
              <>
                <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />A meta é escrita à mão: falta a ficha
                deste assunto
              </>
            )}
          </span>
        )}
      </button>
    </li>
  );
};

const PainelMeta: React.FC<
  Pick<PassoProps, 'ocupado' | 'podeEditar' | 'executar'> & {
    prioridade: PrioridadeImplantacao;
    tema: CandidataPrioridade;
    ciclo: string;
  }
> = ({ prioridade, tema, ciclo, ocupado, podeEditar, executar }) => {
  const [formulario, setFormulario] = useState<'RASCUNHO' | 'MANUAL' | null>(null);
  const [medicao, setMedicao] = useState(prioridade.medicao ?? '');
  const [proposta, setProposta] = useState(() => propostaPedida(tema.id, ciclo));
  const [pedindo, setPedindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { indicador } = tema;
  const { termos, termosEnviados, situacao, resposta } = prioridade;
  const meta = carregarOkrs().find((o) => o.id === prioridade.metaId);
  const semMeta = !meta && !termos;
  const livre = podeEditar && !tema.congelado;

  const pedir = async () => {
    setPedindo(true);
    setErro(null);
    try {
      setProposta(await pedirProposta(tema.pastaSigla, tema.id, ciclo));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setPedindo(false);
    }
  };

  const guardarMedicao = () => {
    const nova = medicao.trim() || null;
    if (nova !== prioridade.medicao) {
      void executar(() => mudarPrioridade(prioridade.id, { medicao: nova }));
    }
  };

  const escrever = (cheio = false) => (
    <button type="button" onClick={() => setFormulario('MANUAL')} className={cheio ? ESCREVER_CHEIO : ESCREVER}>
      <Pencil className="h-4 w-4" aria-hidden="true" />
      Escrever a meta
    </button>
  );

  return (
    <section aria-label={`Meta de ${tema.nome}`} className={`${CARTAO} min-w-0 p-5 sm:p-7`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-600">Pasta {tema.pastaSigla}</p>
          <h2 className="text-2xl font-extrabold text-marinho">{tema.nome}</h2>
        </div>
        <Etiqueta situacao={situacao} />
      </div>

      {semMeta && proposta && (
        <p className="mt-4 flex flex-wrap items-center gap-2">
          <SeloRascunho forte />
          <EtiquetaOrigem origem="hipotese" />
          <EtiquetaOrigem origem="confirmar" />
        </p>
      )}

      <Fatos tema={tema} prazo={termos?.prazo ?? `${ciclo}-12-31`} />

      {termos && <TermosMetaResumo termos={termos} />}
      {prioridade.falta.length > 0 && termos && (
        <p className="mt-3 text-sm font-semibold text-amber-900">Falta: {prioridade.falta.join(', ')}.</p>
      )}
      {situacao === 'MUDOU' && termosEnviados && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="mb-2 text-sm font-semibold text-amber-900">
            O que a Pasta recebeu{prioridade.enviadaEm ? ` em ${formatarDia(prioridade.enviadaEm)}` : ''}:
          </p>
          <TermosMetaResumo termos={termosEnviados} mostrarMedicao />
        </div>
      )}
      {situacao === 'AJUSTE' && resposta?.texto && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          A Pasta escreveu: <strong>{resposta.texto}</strong>
        </p>
      )}
      {tema.congelado && (
        <span className="flex flex-wrap gap-1.5">
          <SeloDesatualizado chave={tema.id} />
          <AcoesCongeladas chave={tema.id} />
        </span>
      )}

      {livre && !semMeta && (
        <button type="button" onClick={() => setFormulario('MANUAL')} className={`${SECUNDARIO} mt-4`}>
          Ajustar a meta
        </button>
      )}

      {livre && semMeta && !indicador && (
        <>
          <p className="mb-4 rounded-xl bg-slate-100 p-4 text-sm">
            A IA ainda não cria meta para este assunto, porque falta a ficha dele na biblioteca da Pasta. A meta é
            escrita à mão.
          </p>
          {escrever()}
        </>
      )}

      {livre && semMeta && indicador && pedindo && (
        <div className="mx-auto max-w-md py-10 text-center">
          <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-petroleo" aria-hidden="true" />
          <p role="status" className="mt-4 font-bold">
            A IA está escrevendo o rascunho…
          </p>
          <p className="mb-5 mt-1 text-sm text-slate-600">Se o servidor estiver parado, pode levar até um minuto.</p>
          {escrever()}
        </div>
      )}

      {livre && semMeta && indicador && !pedindo && erro && (
        <div role="alert" className="rounded-xl border-2 border-orange-300 bg-orange-50 p-5">
          <p className="flex items-center gap-2 font-bold">
            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />A IA não respondeu
          </p>
          <p className="my-2 text-sm">{erro} Nada se perdeu. Você pode escrever a meta agora.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {escrever(true)}
            <button
              type="button"
              onClick={() => void pedir()}
              className={`rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold ${FOCO}`}
            >
              Tentar de novo
            </button>
          </div>
        </div>
      )}

      {livre && semMeta && indicador && !pedindo && !erro && (
        <>
          {proposta && <RascunhoDaIa proposta={proposta} />}
          <div className={`flex flex-wrap gap-3 ${proposta ? 'mt-6' : ''}`}>
            {proposta ? (
              <button type="button" onClick={() => setFormulario('RASCUNHO')} className={SALVAR}>
                Revisar e criar a meta
              </button>
            ) : (
              <button type="button" onClick={() => void pedir()} className={`${SALVAR} gap-2`}>
                <WandSparkles className="h-4 w-4" aria-hidden="true" />
                Pedir rascunho à IA
              </button>
            )}
            {escrever()}
          </div>
        </>
      )}

      <label className="mt-6 block space-y-1.5 border-t border-slate-200 pt-5">
        <span className="text-sm font-semibold text-marinho">Como será medido</span>
        <textarea
          rows={3}
          maxLength={1000}
          value={medicao}
          disabled={!podeEditar || ocupado}
          onChange={(e) => setMedicao(e.target.value)}
          onBlur={guardarMedicao}
          placeholder="Quem mede, de quanto em quanto tempo e por qual critério"
          className={`${CLASSE_CAMPO} !p-3 !text-sm`}
        />
        <span className="block text-xs text-slate-600">
          Uma única forma de medir, para o número não mudar de critério no meio do ano.
        </span>
      </label>

      {formulario && (
        <FormularioMeta
          pastaSigla={tema.pastaSigla}
          pastaFixa
          okr={meta}
          contexto={
            meta
              ? undefined
              : {
                  origem: 'CONSULTOR_PASTA',
                  indicadorId: tema.id,
                  indicadorNome: indicador?.nome ?? tema.nome,
                  indicadorPropostaId: indicador ? tema.id : null,
                  // A prioridade é do ano inteiro, e a IA calcula o alvo para este período.
                  ciclo,
                  // Sem prazo, a meta não pode ser enviada à Pasta.
                  prazo: `${ciclo}-12-31`,
                  proposta: formulario === 'RASCUNHO' ? proposta : undefined,
                }
          }
          onFechar={() => setFormulario(null)}
          onSalvo={(metaId) => {
            if (meta) void sincronizarImplantacao();
            else void executar(() => mudarPrioridade(prioridade.id, { metaId }));
          }}
        />
      )}
    </section>
  );
};

/** Abre no que espera por ela: o pedido da Pasta e, depois, o que ainda não tem meta. */
const primeiraAberta = (prioridades: PrioridadeImplantacao[]): string | undefined =>
  (
    prioridades.find((p) => p.situacao === 'AJUSTE') ??
    prioridades.find((p) => p.situacao === 'INCOMPLETA') ??
    prioridades[0]
  )?.id;

/** Passo 2: as prioridades à esquerda e a meta da escolhida à direita. */
export const PassoMetas: React.FC<PassoProps> = ({ dados, ocupado, podeEditar, executar, irPara }) => {
  const [abertaId, setAbertaId] = useState(() => primeiraAberta(dados.prioridades));
  const painelRef = useRef<HTMLDivElement>(null);
  const itens = dados.prioridades.flatMap((prioridade) => {
    const tema = dados.candidatas.find((c) => c.id === prioridade.id);
    return tema ? [{ prioridade, tema }] : [];
  });
  const aberto = itens.find((i) => i.tema.id === abertaId) ?? itens[0];
  const aEnviar = dados.prioridades.filter((p) => ['PRONTA', 'MUDOU'].includes(p.situacao)).length;
  const abrir = (id: string) => {
    setAbertaId(id);
    // No celular o painel fica embaixo da lista: sem isto, o toque parece não fazer nada.
    if (window.matchMedia?.('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => painelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)]">
        <ul aria-label="Prioridades escolhidas" className="space-y-3">
          {itens.map(({ prioridade, tema }) => (
            <ItemDaLista
              key={tema.id}
              prioridade={prioridade}
              tema={tema}
              aberto={tema.id === aberto?.tema.id}
              onAbrir={() => abrir(tema.id)}
            />
          ))}
        </ul>
        <div ref={painelRef} className="min-w-0 scroll-mt-32">
          {/* Todos ficam montados: trocar de assunto não perde o rascunho que a IA já escreveu. */}
          {itens.map(({ prioridade, tema }) => (
            <div key={tema.id} hidden={tema.id !== aberto?.tema.id}>
              <PainelMeta
                prioridade={prioridade}
                tema={tema}
                ciclo={dados.ciclo}
                ocupado={ocupado}
                podeEditar={podeEditar}
                executar={executar}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-slate-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button type="button" onClick={() => irPara(0)} className={SECUNDARIO}>
            Voltar
          </button>
          <div className="flex flex-wrap gap-3">
            {aEnviar > 0 && (
              <button
                type="button"
                data-grava=""
                disabled={ocupado || !podeEditar}
                onClick={() => void executar(() => avancarImplantacao('enviar'))}
                className={PRINCIPAL}
              >
                {ocupado
                  ? 'Enviando…'
                  : aEnviar === 1
                    ? 'Enviar 1 meta à Pasta'
                    : `Enviar ${aEnviar} metas às Pastas`}
              </button>
            )}
            <button type="button" onClick={() => irPara(2)} className={aEnviar > 0 ? SECUNDARIO : PRINCIPAL}>
              Continuar para as regras
            </button>
          </div>
        </div>
        {aEnviar > 0 && (
          <p className="mt-3 text-sm text-slate-600 sm:text-right">
            A mensagem fica dentro do sistema. Nenhum e-mail é enviado.
          </p>
        )}
      </div>
    </>
  );
};
