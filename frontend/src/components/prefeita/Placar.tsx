import React, { useState } from 'react';
import { Check, Circle, Diamond, Minus, Triangle, X, type LucideIcon } from 'lucide-react';
import { formatarDia, useCobrancas } from '../../data/cobrancasStore';
import type {
  Acompanhamento,
  CobrancaIA,
  Implantacao,
  LinhaResumo,
  PrioridadeImplantacao,
  SituacaoAcompanhamento,
} from '../../services/metasApi';
import { CartaoDecisao } from '../acompanhamento/CartaoDecisao';
import { metaAindaNaoVale, mediuOutroResultado, rotuloDaLinha } from '../../utils/prioridadesDaPrefeita';
import { tituloDecisao } from '../acompanhamento/textos';
import { comUnidade } from '../metas/CamposMeta';
import { OQueAIaFez } from './OQueAIaFez';
import { SimboloDoTema } from './SimboloDoTema';
import { BOTAO_PRINCIPAL, CARTAO, LINK, SIGLA, TITULO } from './estilos';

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

// A forma diz o mesmo que a cor, para quem não distingue as cores.
const FORMA: Record<Grupo, { Icone: LucideIcon; cor: string; rotulo: string }> = {
  BEM: { Icone: Circle, cor: 'text-teal-700', rotulo: 'No ritmo ou cumpridas' },
  ATENCAO: { Icone: Triangle, cor: 'text-orange-700', rotulo: 'Fora do ritmo, vencidas ou sem medição' },
  ESPERA: { Icone: Diamond, cor: 'text-slate-500', rotulo: 'Esperando medição ou confirmação' },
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

const Caminho: React.FC<{ linha: LinhaResumo }> = ({ linha }) => {
  const valor = (v: number | null) => (v === null ? 'sem dado' : comUnidade(v, linha.unidade));
  const { andouPct, esperadoPct } = linha;
  return (
    <div className="space-y-1.5">
      <p className="text-sm text-slate-900 tabular-nums">
        <strong>{linha.medido === null ? 'Sem medição do alvo' : valor(linha.medido)}</strong>
        {linha.medidoEm && <span className="text-slate-600"> em {formatarDia(linha.medidoEm)}</span>}
      </p>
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
              GRUPO[linha.situacao] === 'ATENCAO' ? 'bg-orange-600' : 'bg-teal-700'
            }`}
            style={{ width: `${andouPct}%` }}
          />
        )}
        {andouPct !== null && esperadoPct !== null && (
          <span
            className="absolute -inset-y-1 w-0.5 bg-slate-900"
            style={{ left: `min(${esperadoPct}%, calc(100% - 2px))` }}
          />
        )}
      </div>
      {mediuOutroResultado(linha) && (
        <p className="text-xs text-slate-600">A Pasta mediu outro resultado desta meta.</p>
      )}
      <p className="flex justify-between gap-2 text-xs text-slate-600 tabular-nums">
        <span>Partiu de {valor(linha.partida)}</span>
        <span className="text-right">
          Alvo {valor(linha.alvo)}
          {linha.prazo && ` até ${formatarDia(linha.prazo)}`}
        </span>
      </p>
    </div>
  );
};

/** Meta que a Pasta ainda não confirmou: mostra o que foi proposto, sem parecer que falta o dado. */
const Proposta: React.FC<{ prioridade: PrioridadeImplantacao | null }> = ({ prioridade }) => {
  const alvo = prioridade?.termos?.alvos.find((a) => a.para !== null);
  const prazo = prioridade?.termos?.prazo;
  return (
    <div className="space-y-0.5 text-sm text-slate-700">
      <p>A meta ainda não vale.</p>
      {alvo && alvo.para !== null && (
        <p className="tabular-nums">
          Proposta: {alvo.de !== null && `de ${comUnidade(alvo.de, alvo.unidade)} `}para{' '}
          {comUnidade(alvo.para, alvo.unidade)}
          {prazo && ` até ${formatarDia(prazo)}`}
        </p>
      )}
    </div>
  );
};

const PedidoDeAjuste: React.FC<{ nome: string; texto: string | null; onAbrir: () => void }> = ({
  nome,
  texto,
  onAbrir,
}) => (
  <div className="rounded-lg bg-teal-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <p className="text-sm text-teal-950">
      A Pasta pediu ajuste na meta{texto ? `: “${texto}”` : '.'}
    </p>
    <button
      type="button"
      aria-label={`Rever a meta de ${nome}`}
      onClick={onAbrir}
      className={`${BOTAO_PRINCIPAL} shrink-0`}
    >
      Rever a meta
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

const Decisao: React.FC<{ item: CobrancaIA; onSelectPasta?: (sigla: string) => void }> = ({
  item,
  onSelectPasta,
}) => {
  const [aberta, setAberta] = useState(false);
  const conversa = useCobrancas().cobrancas.find((c) => c.id === item.chave);
  const falou = conversa?.mensagens.some((m) => m.autor === 'PREFEITA') ?? false;
  if (aberta) return <CartaoDecisao item={item} onSelectPasta={onSelectPasta} />;
  return (
    <div className="rounded-lg bg-teal-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <p className="text-sm text-teal-950 first-letter:uppercase">{tituloDecisao(item, falou)}.</p>
      <button
        type="button"
        aria-label={`Decidir sobre ${item.nome}`}
        onClick={() => setAberta(true)}
        className={`${BOTAO_PRINCIPAL} shrink-0`}
      >
        Decidir
      </button>
    </div>
  );
};

const COLUNAS = 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_4rem_minmax(0,1fr)]';

const ROTULO_CELULAR = 'lg:hidden text-xs font-semibold text-slate-600 mb-1';

const Linha: React.FC<{
  linha: LinhaResumo;
  decisoes: CobrancaIA[];
  implantacao: Implantacao | null;
  onAbrir: () => void;
  onSelectPasta?: (sigla: string) => void;
}> = ({ linha, decisoes, implantacao, onAbrir, onSelectPasta }) => {
  const pendente = metaAindaNaoVale(linha, implantacao);
  const { Icone, cor } = FORMA[GRUPO[linha.situacao]];
  const ritmo = ritmoDaMeta(linha);
  return (
    <li className="py-5 space-y-4">
      <div className={`grid grid-cols-[minmax(0,1fr)_5rem] gap-x-5 gap-y-4 ${COLUNAS} lg:items-center`}>
        <div className="col-span-2 lg:col-span-1 flex items-start gap-3">
          <span className="shrink-0 grid place-items-center w-11 h-11 rounded-xl bg-teal-50 text-teal-800">
            <SimboloDoTema nome={linha.nome} pastaSigla={linha.pastaSigla} />
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold text-slate-900 leading-snug">
              {linha.nome} <span className={SIGLA}>{linha.pastaSigla}</span>
            </p>
            {linha.resultado && <p className="text-sm text-slate-600">{linha.resultado}</p>}
          </div>
        </div>
        <div className="col-span-2 lg:col-span-1">
          {linha.situacao === 'SEM_CONFIRMACAO' ? (
            <Proposta prioridade={pendente} />
          ) : (
            <Caminho linha={linha} />
          )}
        </div>
        <div>
          <p className={ROTULO_CELULAR}>Mês a mês</p>
          <Ano linha={linha} />
        </div>
        <div>
          <p className={ROTULO_CELULAR}>Ritmo</p>
          <p
            className={
              ritmo === null
                ? 'text-sm text-slate-600'
                : 'text-2xl font-bold text-slate-900 tabular-nums leading-none'
            }
          >
            {ritmo ?? 'Sem dado'}
          </p>
        </div>
        <p className="col-span-2 lg:col-span-1 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Icone className={`w-4 h-4 shrink-0 fill-current ${cor}`} aria-hidden="true" />
          {rotuloDaLinha(linha, implantacao)}
        </p>
      </div>
      {pendente?.situacao === 'AJUSTE' && (
        <PedidoDeAjuste nome={linha.nome} texto={pendente.resposta?.texto ?? null} onAbrir={onAbrir} />
      )}
      {decisoes.map((item) => (
        <Decisao key={item.chave} item={item} onSelectPasta={onSelectPasta} />
      ))}
    </li>
  );
};

const Total: React.FC<{ valor: number; rotulo: string; destaque?: boolean; icone?: React.ReactNode }> = ({
  valor,
  rotulo,
  destaque = false,
  icone,
}) => (
  <div
    className={`rounded-xl p-4 flex flex-col-reverse justify-end ${
      destaque ? 'bg-teal-900 text-white' : 'bg-white border border-slate-200 text-slate-900'
    }`}
  >
    <dt className={`mt-1 text-sm leading-snug ${destaque ? 'text-teal-50' : 'text-slate-700'}`}>{rotulo}</dt>
    <dd className="flex items-center gap-2 text-3xl font-bold tabular-nums">
      {icone}
      {valor}
    </dd>
  </div>
);

/** O acompanhamento do ano: as prioridades lado a lado, e o que espera decisão dentro de cada uma. */
export const Placar: React.FC<{
  acompanhamento: Acompanhamento;
  resumo: NonNullable<Acompanhamento['resumo']>;
  /** Traz o que mudou depois do resumo, como a resposta da Pasta. */
  implantacao: Implantacao | null;
  onAbrir: () => void;
  onSelectPasta?: (sigla: string) => void;
}> = ({ acompanhamento, resumo, implantacao, onAbrir, onSelectPasta }) => {
  const esperando = acompanhamento.itens.filter((i) => i.fase === 'PREFEITA');
  const daLinha = (linha: LinhaResumo) =>
    esperando.filter((i) => i.pastaSigla === linha.pastaSigla && i.nome === linha.nome);
  const comLinha = new Set(resumo.quadro.flatMap(daLinha));
  const semLinha = esperando.filter((i) => !comLinha.has(i));
  const pediuAjuste = (linha: LinhaResumo) => metaAindaNaoVale(linha, implantacao)?.situacao === 'AJUSTE';
  const esperaDecisao = (linha: LinhaResumo) => daLinha(linha).length > 0 || pediuAjuste(linha);
  const totalDecisoes = esperando.length + resumo.quadro.filter(pediuAjuste).length;
  // O que espera decisão vem antes; no resto, vale a ordem que ela escolheu.
  const linhas = [...resumo.quadro].sort(
    (a, b) => Number(esperaDecisao(b)) - Number(esperaDecisao(a))
  );
  const quantas = (grupo: Grupo) => resumo.quadro.filter((l) => GRUPO[l.situacao] === grupo).length;
  const temMeses = resumo.quadro.some((l) => l.meses?.length);
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Total
          destaque
          valor={totalDecisoes}
          rotulo={totalDecisoes === 1 ? 'decisão espera por você' : 'decisões esperam por você'}
        />
        {(['BEM', 'ATENCAO', 'ESPERA'] as const).map((grupo) => {
          const { Icone, cor, rotulo } = FORMA[grupo];
          return (
            <Total
              key={grupo}
              valor={quantas(grupo)}
              rotulo={rotulo}
              icone={<Icone className={`w-5 h-5 fill-current ${cor}`} aria-hidden="true" />}
            />
          );
        })}
      </dl>
      <section className={`${CARTAO} space-y-3`}>
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className={TITULO}>Suas prioridades de {acompanhamento.ciclo}</h2>
            <button type="button" onClick={onAbrir} className={LINK}>
              Rever as escolhas
            </button>
          </div>
          <p className="mt-0.5 text-sm text-slate-600">
            Resumo de {formatarDia(resumo.data)}. O próximo chega em{' '}
            {formatarDia(acompanhamento.proximoResumo)}, às 8h.
          </p>
        </div>
        <div className="border-t border-slate-200">
          <div
            aria-hidden="true"
            className={`hidden lg:grid gap-x-5 pt-3 text-xs font-semibold text-slate-600 ${COLUNAS}`}
          >
            <span>Assunto</span>
            <span>Caminho até o alvo</span>
            <span>Mês a mês</span>
            <span>Ritmo</span>
            <span>Situação</span>
          </div>
          <ul className="divide-y divide-slate-200">
            {linhas.map((linha) => (
              <Linha
                key={linha.id}
                linha={linha}
                decisoes={daLinha(linha)}
                implantacao={implantacao}
                onAbrir={onAbrir}
                onSelectPasta={onSelectPasta}
              />
            ))}
          </ul>
        </div>
        {semLinha.length > 0 && (
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Outras decisões</h3>
            {semLinha.map((item) => (
              <div key={item.chave} className="space-y-1.5">
                <p className="text-sm font-semibold text-slate-900">
                  {item.nome} <span className={SIGLA}>{item.pastaSigla}</span>
                </p>
                <Decisao item={item} onSelectPasta={onSelectPasta} />
              </div>
            ))}
          </div>
        )}
        <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-0.5 h-4 bg-slate-900" aria-hidden="true" />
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
        <OQueAIaFez acompanhamento={acompanhamento} />
      </section>
    </div>
  );
};
