import React, { useState } from 'react';
import { Check, CircleCheck, Lock, Minus, X, type LucideIcon } from 'lucide-react';
import { formatarDia, useCobrancas } from '../../data/cobrancasStore';
import type {
  Acompanhamento,
  CobrancaIA,
  Implantacao,
  LinhaResumo,
  PrioridadeImplantacao,
  SituacaoAcompanhamento,
} from '../../services/metasApi';
import { decisoesDaPrefeita, metaAindaNaoVale, mediuOutroResultado, rotuloDaLinha } from '../../utils/prioridadesDaPrefeita';
import { EtiquetaOrigem } from '../dados/EtiquetaOrigem';
import { SemDado } from '../dados/SemDado';
import { FormularioCobranca } from '../cobrancas/FormularioCobranca';
import { CARTAO } from '../implantacao/comum';
import { comUnidade } from '../metas/CamposMeta';
import { CartaoDecisao } from './CartaoDecisao';
import { OQueAIaFez } from './OQueAIaFez';
import { tituloDecisao } from './textos';

type Grupo = 'BEM' | 'ATENCAO' | 'ESPERA';

const GRUPO: Record<SituacaoAcompanhamento, Grupo> = {
  NO_RITMO: 'BEM',
  ALCANCADA: 'BEM',
  FORA_DO_RITMO: 'ATENCAO',
  SEM_MEDICAO: 'ATENCAO',
  VENCIDA: 'ATENCAO',
  AGUARDA_MEDICAO: 'ESPERA',
  SEM_NUMERO: 'ESPERA',
  SEM_CONFIRMACAO: 'ESPERA',
  CONGELADA: 'ESPERA',
};

// O texto diz a situação; a cor só reforça.
const COR_GRUPO: Record<Grupo, string> = {
  BEM: 'bg-emerald-100 text-emerald-800',
  ATENCAO: 'bg-orange-100 text-orange-800',
  ESPERA: 'bg-slate-200 text-slate-700',
};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const MES: Record<'MEDIU' | 'ABAIXO' | 'FALTOU', { rotulo: string; cor: string; Icone: LucideIcon }> = {
  MEDIU: { rotulo: 'medido', cor: 'bg-teal-700 text-white', Icone: Check },
  ABAIXO: { rotulo: 'abaixo do combinado', cor: 'bg-orange-600 text-white', Icone: Minus },
  FALTOU: { rotulo: 'sem medição', cor: 'bg-white text-orange-700 border border-orange-600', Icone: X },
};

const QuadradoMes: React.FC<{ situacao: keyof typeof MES }> = ({ situacao }) => {
  const { cor, Icone } = MES[situacao];
  return (
    <span className={`grid place-items-center w-full aspect-square max-w-4 rounded-sm ${cor}`}>
      <Icone className="w-2.5 h-2.5" strokeWidth={3.5} aria-hidden="true" />
    </span>
  );
};

/** Quanto do caminho até o alvo já foi andado, e onde devia estar na data da medição. */
const Caminho: React.FC<{ linha: LinhaResumo }> = ({ linha }) => {
  const { andouPct, esperadoPct } = linha;
  return (
    <div
      role="img"
      aria-label={
        andouPct === null
          ? 'Caminho até o alvo: sem dado'
          : `Andou ${andouPct}% do caminho até o alvo${esperadoPct === null ? '' : `; o combinado para a data era ${esperadoPct}%`}`
      }
      className={`relative h-3 rounded-sm ${
        andouPct === null ? 'border border-dashed border-slate-300' : 'bg-slate-200'
      }`}
    >
      {andouPct !== null && (
        <span
          className={`absolute inset-y-0 left-0 rounded-sm ${
            GRUPO[linha.situacao] === 'ATENCAO' ? 'bg-orange-600' : 'bg-petroleo'
          }`}
          style={{ width: `${andouPct}%` }}
        />
      )}
      {andouPct !== null && esperadoPct !== null && (
        <span
          className="absolute -inset-y-1 w-0.5 bg-marinho"
          style={{ left: `min(${esperadoPct}%, calc(100% - 2px))` }}
        />
      )}
    </div>
  );
};

const BOTAO_DECIDIR =
  'inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-marinho px-4 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho';

const FaixaDecisao: React.FC<{
  titulo: string;
  pastaSigla: string;
  texto?: string | null;
  acao: { rotulo: string; descricao: string; aoClicar: () => void };
  simulacao: boolean;
}> = ({ titulo, pastaSigla, texto, acao, simulacao }) => (
  <div className="flex flex-wrap items-center gap-4 rounded-xl border-l-4 border-orange-500 bg-orange-50 p-4">
    <div className="min-w-56 flex-1">
      <p className="font-bold text-marinho">{titulo}</p>
      <p className="text-sm text-slate-600">
        Pasta {pastaSigla}
        {texto && ` · “${texto}”`}
      </p>
    </div>
    <button
      type="button"
      aria-label={acao.descricao}
      disabled={simulacao}
      onClick={acao.aoClicar}
      className={BOTAO_DECIDIR}
    >
      {acao.rotulo}
    </button>
  </div>
);

const Ano: React.FC<{ linha: LinhaResumo }> = ({ linha }) => {
  if (!linha.meses?.length) {
    return <p className="text-sm text-slate-600">Sem medição mês a mês</p>;
  }
  const porMes = new Map(linha.meses.map((m) => [Number(m.mes.slice(5)), m.situacao]));
  const lidos = [...porMes].map(([n, s]) => `${MESES[n - 1]}: ${MES[s].rotulo}`).join(', ');
  return (
    <div role="img" aria-label={`Mês a mês. ${lidos}`} className="grid grid-cols-12 gap-1 max-w-60">
      {MESES.map((mes, i) => {
        const situacao = porMes.get(i + 1);
        return (
          <span key={mes} title={`${mes}: ${situacao ? MES[situacao].rotulo : 'ainda não venceu'}`}>
            {situacao ? (
              <QuadradoMes situacao={situacao} />
            ) : (
              <span className="block w-full aspect-square max-w-4 rounded-sm bg-slate-100" />
            )}
            <span aria-hidden="true" className="block max-w-4 text-center text-[10px] text-slate-600">
              {mes[0].toUpperCase()}
            </span>
          </span>
        );
      })}
    </div>
  );
};

/** Quanto andou dividido pelo que devia ter andado. Sem medição, ou com ela atrasada, não há índice. */
export const ritmoDaMeta = ({ andouPct, esperadoPct, situacao }: LinhaResumo): string | null =>
  andouPct === null || !esperadoPct || situacao === 'SEM_MEDICAO'
    ? null
    : (andouPct / esperadoPct).toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });

const Decisao: React.FC<{
  item: CobrancaIA;
  simulacao: boolean;
  onSelectPasta?: (sigla: string) => void;
}> = ({ item, simulacao, onSelectPasta }) => {
  const [aberta, setAberta] = useState(false);
  const conversa = useCobrancas().cobrancas.find((c) => c.id === item.chave);
  const falou = conversa?.mensagens.some((m) => m.autor === 'PREFEITA') ?? false;
  if (aberta) return <CartaoDecisao item={item} onSelectPasta={onSelectPasta} />;
  return (
    <FaixaDecisao
      titulo={`${item.nome}: ${tituloDecisao(item, falou)}`}
      pastaSigla={item.pastaSigla}
      acao={{ rotulo: 'Decidir', descricao: `Decidir sobre ${item.nome}`, aoClicar: () => setAberta(true) }}
      simulacao={simulacao}
    />
  );
};

const PedirMedicao: React.FC<{ linha: LinhaResumo; metaId: string | null; jaPedido: boolean; simulacao: boolean }> = ({
  linha,
  metaId,
  jaPedido,
  simulacao,
}) => {
  const [aberto, setAberto] = useState(false);
  const { cobrancas, leitura } = useCobrancas();
  const pedido =
    jaPedido ||
    (!simulacao &&
      cobrancas.some(
        (c) =>
          c.situacao !== 'ENCERRADA' &&
          c.pastaSigla === linha.pastaSigla &&
          ((metaId !== null && c.metaId === metaId) || c.assunto === linha.nome)
      ));
  return (
    <>
      <button
        type="button"
        aria-label={`${pedido ? 'Pedido no sistema' : 'Pedir medição'}: ${linha.nome}`}
        disabled={pedido || simulacao || leitura !== 'atualizada'}
        onClick={() => setAberto(true)}
        className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-bold text-marinho hover:bg-slate-50 disabled:bg-slate-100 disabled:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petroleo"
      >
        {simulacao && !pedido && <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
        {pedido ? 'Pedido no sistema' : 'Pedir medição'}
      </button>
      {aberto && (
        <FormularioCobranca
          contexto={{
            pastaSigla: linha.pastaSigla,
            assunto: linha.nome,
            metaId,
            texto: `Qual é a medição mais recente de “${linha.resultado ?? linha.nome}”, com a data e a fonte?`,
          }}
          onFechar={() => setAberto(false)}
        />
      )}
    </>
  );
};

const ROTULO = 'text-xs text-slate-600';

/** A meta que já vale vem do resumo. A que ainda não vale mostra o que foi proposto. */
function numerosDaLinha(linha: LinhaResumo, prioridade: PrioridadeImplantacao | null) {
  const proposta = prioridade?.termos?.alvos.find((a) => a.para !== null);
  return linha.situacao === 'SEM_CONFIRMACAO'
    ? {
        partida: proposta?.de ?? null,
        alvo: proposta?.para ?? null,
        unidade: proposta?.unidade ?? linha.unidade,
        prazo: proposta ? (prioridade?.termos?.prazo ?? null) : null,
      }
    : { partida: linha.partida, alvo: linha.alvo, unidade: linha.unidade, prazo: linha.prazo };
}

const Numero: React.FC<{ rotulo: string; valor: number | null; unidade: string | null; apoio?: string | null }> = ({
  rotulo,
  valor,
  unidade,
  apoio,
}) => (
  <div className="min-w-0">
    <p className={ROTULO}>{rotulo}</p>
    {valor === null ? (
      <SemDado motivo={apoio} />
    ) : (
      <>
        <p className="font-bold text-marinho tabular-nums">{comUnidade(valor, unidade)}</p>
        {apoio && <p className="text-xs text-slate-600">{apoio}</p>}
      </>
    )}
  </div>
);

const Meta: React.FC<{
  linha: LinhaResumo;
  implantacao: Implantacao | null;
  comecou: boolean;
  jaPedido: boolean;
  simulacao: boolean;
}> = ({ linha, implantacao, comecou, jaPedido, simulacao }) => {
  const pendente = metaAindaNaoVale(linha, implantacao);
  const vale = linha.situacao !== 'SEM_CONFIRMACAO';
  const { partida, alvo, unidade, prazo } = numerosDaLinha(linha, pendente);
  const ritmo = ritmoDaMeta(linha);
  return (
    <li className={`${CARTAO} space-y-4 p-5`}>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-[minmax(0,1fr)_8rem_9rem_9rem_11rem] xl:items-center">
        <div className="col-span-2 min-w-0 xl:col-span-1">
          <h3 className="font-bold text-marinho">{linha.nome}</h3>
          <p className="mb-1.5 text-xs text-slate-600">
            Pasta {linha.pastaSigla}
            {linha.resultado && linha.resultado !== linha.nome && ` · ${linha.resultado}`}
          </p>
          {vale ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-petroleo">
              <Check className="h-3 w-3" aria-hidden="true" />
              confirmada pela Pasta
            </span>
          ) : (
            <EtiquetaOrigem origem="confirmar" />
          )}
        </div>
        <Numero rotulo="Ponto de partida" valor={partida} unidade={unidade} />
        <Numero
          rotulo={vale ? 'Alvo confirmado' : 'Alvo proposto'}
          valor={alvo}
          unidade={unidade}
          apoio={prazo && `até ${formatarDia(prazo)}`}
        />
        <div className="min-w-0">
          <Numero
            rotulo="Última medição"
            valor={linha.medido}
            unidade={linha.unidade}
            apoio={
              linha.medidoEm
                ? `em ${formatarDia(linha.medidoEm)}`
                : mediuOutroResultado(linha)
                  ? 'A Pasta mediu outro resultado desta meta.'
                  : null
            }
          />
          {simulacao && linha.medido !== null && (
            <p className="text-xs font-semibold text-violet-700">simulada</p>
          )}
        </div>
        <div className="col-span-2 sm:col-span-1">
          <span
            className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${COR_GRUPO[pendente?.situacao === 'AJUSTE' ? 'ATENCAO' : GRUPO[linha.situacao]]}`}
          >
            {vale && !comecou ? 'Ainda não começou' : rotuloDaLinha(linha, implantacao)}
          </span>
          {vale && linha.situacao !== 'CONGELADA' && (
            <PedirMedicao
              linha={linha}
              metaId={implantacao?.prioridades.find((p) => p.id === linha.id)?.metaId ?? null}
              jaPedido={jaPedido}
              simulacao={simulacao}
            />
          )}
        </div>
      </div>
      {vale && comecou && (
        <div className="grid gap-x-8 gap-y-4 border-t border-slate-200 pt-4 sm:grid-cols-[minmax(0,1fr)_15rem_5rem]">
          <div className="space-y-2">
            <p className={ROTULO}>Caminho até o alvo</p>
            <Caminho linha={linha} />
          </div>
          <div>
            <p className={`${ROTULO} mb-1`}>Mês a mês</p>
            <Ano linha={linha} />
          </div>
          <div>
            <p className={ROTULO}>Ritmo</p>
            {ritmo === null ? (
              <p className="text-sm text-slate-600">Sem dado</p>
            ) : (
              <p className="text-xl font-bold text-marinho tabular-nums">{ritmo}</p>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

/** Antes do primeiro resumo, as metas saem da implantação, com o que já foi combinado e sem medição. */
export const quadroAntesDoResumo = ({ prioridades, candidatas }: Implantacao): LinhaResumo[] =>
  prioridades.flatMap((p) => {
    const tema = candidatas.find((c) => c.id === p.id);
    if (!tema) return [];
    const alvo = p.termos?.alvos.find((a) => a.para !== null);
    return [
      {
        id: p.id,
        nome: tema.nome,
        pastaSigla: tema.pastaSigla,
        situacao: p.situacao === 'CONFIRMADA' ? 'AGUARDA_MEDICAO' : 'SEM_CONFIRMACAO',
        resultado: alvo?.descricao ?? null,
        unidade: alvo?.unidade ?? null,
        partida: alvo?.de ?? null,
        medido: null,
        medidoEm: null,
        alvo: alvo?.para ?? null,
        prazo: p.termos?.prazo ?? null,
        andouPct: null,
        esperadoPct: null,
      },
    ];
  });

/** O que espera a prefeita, no alto; embaixo, cada meta com partida, alvo e medição. */
export const PainelAcompanhamento: React.FC<{
  acompanhamento: Acompanhamento | null;
  /** Traz o que mudou depois do resumo, como a resposta da Pasta. */
  implantacao: Implantacao | null;
  /** Exemplo com números inventados: nenhum botão grava nem abre formulário. */
  simulacao?: boolean;
  onAbrirMetas: () => void;
  onSelectPasta?: (sigla: string) => void;
}> = ({ acompanhamento, implantacao, simulacao = false, onAbrirMetas, onSelectPasta }) => {
  const resumo = acompanhamento?.resumo ?? null;
  const quadro = resumo?.quadro ?? (implantacao ? quadroAntesDoResumo(implantacao) : []);
  const { cobrancas, ajustes } = decisoesDaPrefeita(acompanhamento, implantacao);
  const temMeses = quadro.some((l) => l.meses?.length);
  const comPedido = (linha: LinhaResumo) =>
    acompanhamento?.itens.some(
      (i) => i.fase !== 'ENCERRADA' && i.pastaSigla === linha.pastaSigla && i.nome === linha.nome
    ) ?? false;
  const nenhuma = cobrancas.length + ajustes.length === 0;
  return (
    <div className="space-y-6">
      <section className={`${CARTAO} space-y-3 p-5`}>
        <h2 className="text-lg font-bold text-marinho">Precisa da sua decisão</h2>
        {nenhuma && (
          <p className="flex items-start gap-2 text-sm text-slate-600">
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Nada para decidir agora.
              {acompanhamento &&
                ` O próximo resumo chega em ${formatarDia(acompanhamento.proximoResumo)}, às 8h.`}
            </span>
          </p>
        )}
        {ajustes.map(({ id, nome, pastaSigla, texto }) => (
          <FaixaDecisao
            key={id}
            titulo={`${nome}: a Pasta pediu ajuste na meta`}
            pastaSigla={pastaSigla}
            texto={texto}
            acao={{ rotulo: 'Rever a meta', descricao: `Rever a meta de ${nome}`, aoClicar: onAbrirMetas }}
            simulacao={simulacao}
          />
        ))}
        {cobrancas.map((item) => (
          <Decisao key={item.chave} item={item} simulacao={simulacao} onSelectPasta={onSelectPasta} />
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-lg font-bold text-marinho">Metas em acompanhamento</h2>
          {resumo && acompanhamento && (
            <p className="text-sm text-slate-600">
              Resumo de {formatarDia(resumo.data)}. O próximo chega em{' '}
              {formatarDia(acompanhamento.proximoResumo)}, às 8h.
            </p>
          )}
        </div>
        {quadro.length === 0 ? (
          <div className={`${CARTAO} flex flex-wrap items-center justify-between gap-4 p-5`}>
            <p className="text-sm text-slate-600">
              Ainda não há meta para acompanhar. O primeiro passo é escolher as prioridades do ano.
            </p>
            <button type="button" onClick={onAbrirMetas} className={BOTAO_DECIDIR}>
              Escolher as prioridades
            </button>
          </div>
        ) : (
          <ul aria-label="Metas em acompanhamento" className="space-y-3">
            {quadro.map((linha) => (
              <Meta
                key={linha.id}
                linha={linha}
                implantacao={implantacao}
                comecou={resumo !== null}
                jaPedido={comPedido(linha)}
                simulacao={simulacao}
              />
            ))}
          </ul>
        )}
        {resumo && quadro.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-4 w-0.5 bg-marinho" aria-hidden="true" />
              Onde devia estar na data da medição
            </span>
            {temMeses &&
              (['MEDIU', 'ABAIXO', 'FALTOU'] as const).map((s) => (
                <span key={s} className="flex items-center gap-1.5 first-letter:uppercase">
                  <span className="w-4">
                    <QuadradoMes situacao={s} />
                  </span>
                  {MES[s].rotulo}
                </span>
              ))}
            <span>Ritmo 1,0 é o combinado. Abaixo disso, está atrasada.</span>
          </div>
        )}
      </section>
      {resumo && acompanhamento && !simulacao && (
        <section className={`${CARTAO} space-y-4 p-5`}>
          <OQueAIaFez acompanhamento={acompanhamento} />
        </section>
      )}
    </div>
  );
};
