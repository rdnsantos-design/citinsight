import React, { useEffect, useState } from 'react';
import { AlertTriangle, Copy, History, Trash2 } from 'lucide-react';
import {
  OKRS_UPDATED_EVENT,
  carregarOkrs,
  mensagemDeErro,
  type AcaoPlano,
  type KeyResultSalvo,
  type OkrSalvoPasta,
} from '../../data/okrsLocalStore';
import { listarEvolucaoApi, type PontoEvolucao } from '../../services/metasApi';
import {
  comUnidade,
  descreverAlvo,
  escreverNumeroPtBr,
  formatarPrazo,
  lerNumeroPtBr,
  prazoVencido,
} from './CamposMeta';
import { BotaoCobrar } from '../cobrancas/BotaoCobrar';

const CLASSE_BOTAO =
  'inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg';

export const ROTULO_STATUS: Record<OkrSalvoPasta['status'], string> = {
  PLANEJADO: 'Planejado',
  EM_ANDAMENTO: 'Em andamento',
  CONCLUIDO: 'Concluído',
};

/** Com alvo ou unidade, o resultado recebe valor e data. Só o que é texto livre tem avanço à mão. */
export function krTemMedicao(kr: KeyResultSalvo): boolean {
  if (typeof kr.valorInicial === 'number' && kr.valorInicial === kr.valorAlvo) return false;
  return typeof kr.valorAlvo === 'number' || Boolean(kr.unidadeAlvo);
}

/** Avanço de 0 a 100. null sem alvo ou sem ponto de partida. */
function calcularAvanco(medido: number, partida: number, alvo: number | null | undefined): number | null {
  if (typeof alvo !== 'number' || alvo === partida) return null;
  const avanco = ((medido - partida) / (alvo - partida)) * 100;
  return Math.max(0, Math.min(100, Math.round(avanco * 10) / 10));
}

function hojeIso(): string {
  const hoje = new Date();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');
  return `${hoje.getFullYear()}-${mes}-${String(hoje.getDate()).padStart(2, '0')}`;
}

function ultimoDiaDoMes(mes: string): string {
  const [ano, numero] = mes.split('-').map(Number);
  return `${mes}-${new Date(ano, numero, 0).getDate()}`;
}

export const MedicaoKr: React.FC<{
  kr: KeyResultSalvo;
  rotulo: string;
  desativado: boolean;
  /** Mês cobrado (AAAA-MM): a data já vem no último dia dele, e não em hoje. */
  mesCobrado?: string;
  onGravar: (
    progresso: number | null,
    medicao: { valorInicial: number; valorAtual: number; medidoEm: string }
  ) => Promise<void>;
}> = ({ kr, rotulo, desativado, mesCobrado, onGravar }) => {
  const dataInicial = mesCobrado ? ultimoDiaDoMes(mesCobrado) : (kr.medidoEm ?? hojeIso());
  const [valor, setValor] = useState(escreverNumeroPtBr(kr.valorAtual));
  const [data, setData] = useState(dataInicial);
  useEffect(() => setValor(escreverNumeroPtBr(kr.valorAtual)), [kr.valorAtual]);
  useEffect(() => setData(dataInicial), [dataInicial]);

  if (!krTemMedicao(kr)) return null;
  const lido = lerNumeroPtBr(valor);
  const mudou = lido !== null && (lido !== kr.valorAtual || data !== kr.medidoEm);
  const primeira = typeof kr.valorInicial !== 'number';
  const jaNoAlvo = primeira && lido !== null && lido === kr.valorAlvo;

  const gravar = () => {
    if (lido === null || !data) return;
    // Sem ponto de partida, a primeira medição passa a ser ele.
    const valorInicial = kr.valorInicial ?? lido;
    // A falha aparece no aviso da página.
    onGravar(calcularAvanco(lido, valorInicial, kr.valorAlvo), {
      valorInicial,
      valorAtual: lido,
      medidoEm: data,
    }).catch(() => undefined);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
      <span>
        {typeof kr.valorAtual === 'number' && kr.medidoEm
          ? `Última medição: ${comUnidade(kr.valorAtual, kr.unidadeAlvo)} em ${formatarPrazo(kr.medidoEm)}`
          : 'Ainda sem medição neste ciclo'}
      </span>
      {!desativado && (
        <>
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Valor medido do ${rotulo}`}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Valor medido"
            className="w-28 px-2 py-1 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
          />
          <input
            type="date"
            aria-label={`Data da medição do ${rotulo}`}
            title="Data a que o número se refere, e não a de hoje"
            value={data}
            max={hojeIso()}
            onChange={(e) => setData(e.target.value)}
            className="px-2 py-1 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-600"
          />
          <button type="button" onClick={gravar} disabled={!mudou || !data || jaNoAlvo} className={CLASSE_BOTAO}>
            Registrar medição
          </button>
          {primeira && (
            <p className={`w-full text-[11px] ${jaNoAlvo ? 'text-amber-900' : 'text-slate-600'}`}>
              {jaNoAlvo
                ? 'Este valor já é o alvo. Combine um alvo novo antes de registrar.'
                : lido === null || typeof kr.valorAlvo !== 'number'
                  ? 'A primeira medição vira o ponto de partida.'
                  : `Esta medição vira o ponto de partida: a meta será ${
                      kr.valorAlvo > lido ? 'subir' : 'baixar'
                    } de ${comUnidade(lido, kr.unidadeAlvo)} para ${comUnidade(kr.valorAlvo, kr.unidadeAlvo)}. Se não for isso, ajuste o alvo antes.`}
            </p>
          )}
        </>
      )}
    </div>
  );
};

/** Texto simples, para colar na descrição de um projeto no Congress ou em outro sistema. */
function textoDoPlano(okr: OkrSalvoPasta): string {
  return [
    `Objetivo (${okr.pastaSigla}, ciclo ${okr.cicloReferencia}): ${okr.objetivo}`,
    '',
    'Resultados esperados:',
    ...okr.krs.map((kr) => `- ${kr.descricao}${descreverAlvo(kr) ? ` (alvo: ${descreverAlvo(kr)})` : ''}`),
    '',
    'Ações propostas:',
    ...(okr.planoAcao ?? []).flatMap((item, idx) => [
      `${idx + 1}. ${item.acao}`,
      ...item.fontes.map((f) => `   Fonte: ${f.titulo} (${f.url})`),
    ]),
  ].join('\n');
}

export const PlanoDeAcao: React.FC<{ okr: OkrSalvoPasta }> = ({ okr }) => {
  const [aviso, setAviso] = useState<string | null>(null);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(textoDoPlano(okr));
      setAviso('Copiado. Cole na descrição do projeto.');
    } catch {
      setAviso('O navegador não deixou copiar.');
    }
  };
  return (
    <section aria-label="Plano de ação" className="border-t border-slate-200 pt-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-slate-900">Plano de ação proposto</h4>
        <div className="flex items-center gap-2">
          {aviso && (
            <span role="status" className="text-[11px] text-slate-600">
              {aviso}
            </span>
          )}
          <button type="button" onClick={() => void copiar()} className={CLASSE_BOTAO}>
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            Copiar para o Congress
          </button>
        </div>
      </div>
      <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-800">
        {(okr.planoAcao ?? []).map((item, idx) => (
          <li key={idx}>
            {item.acao}
            <Fontes fontes={item.fontes} />
          </li>
        ))}
      </ol>
    </section>
  );
};

const Fontes: React.FC<{ fontes: AcaoPlano['fontes'] }> = ({ fontes }) => (
  <span className="block text-[11px] text-slate-500">
    {fontes.map((f, idx) => (
      <React.Fragment key={f.url + f.titulo}>
        {idx > 0 && ' · '}
        <a
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-teal-800"
        >
          {f.titulo}
        </a>
        {f.situacao === 'aguardando_revisao' && ' (aguarda revisão humana)'}
      </React.Fragment>
    ))}
  </span>
);

export const EditorPlano: React.FC<{
  plano: AcaoPlano[];
  onMudar: (plano: AcaoPlano[]) => void;
}> = ({ plano, onMudar }) => (
  <fieldset className="space-y-2.5">
    <legend className="text-xs font-semibold text-slate-700">Plano de ação</legend>
    <p className="text-[11px] text-slate-500">
      Tarefas, cronograma e responsáveis por etapa ficam no Congress.
    </p>
    {plano.map((item, idx) => (
      <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5">
        <div className="flex items-start gap-2">
          <textarea
            rows={3}
            aria-label={`Ação ${idx + 1}`}
            value={item.acao}
            onChange={(e) =>
              onMudar(plano.map((a, i) => (i === idx ? { ...a, acao: e.target.value } : a)))
            }
            className="flex-1 px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
          />
          <button
            type="button"
            aria-label={`Remover ação ${idx + 1}`}
            onClick={() => onMudar(plano.filter((_, i) => i !== idx))}
            className="p-2 text-slate-400 hover:text-rose-700"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <Fontes fontes={item.fontes} />
      </div>
    ))}
  </fieldset>
);

function descreverPonto(ponto: PontoEvolucao): string {
  return ponto.krs
    .map((kr, idx) => {
      const avanco = kr.progressoPct === null ? '—' : `${escreverNumeroPtBr(kr.progressoPct)}%`;
      return kr.valorAtual === null
        ? `Resultado ${idx + 1}: ${avanco}`
        : `Resultado ${idx + 1}: ${comUnidade(kr.valorAtual, kr.unidadeAlvo)} medidos em ${
            kr.medidoEm ? formatarPrazo(kr.medidoEm) : 'data não informada'
          } (avanço de ${avanco})`;
    })
    .join(' · ');
}

export const EvolucaoMeta: React.FC<{ okr: OkrSalvoPasta }> = ({ okr }) => {
  const [aberta, setAberta] = useState(false);
  const [pontos, setPontos] = useState<PontoEvolucao[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberta) return;
    let ativo = true;
    setErro(null);
    listarEvolucaoApi(okr.id)
      .then((lista) => ativo && setPontos(lista))
      .catch((falha) => ativo && setErro(mensagemDeErro(falha)));
    return () => {
      ativo = false;
    };
  }, [aberta, okr.id, okr.versao]);

  if (!okr.versao) return null;
  return (
    <section aria-label="Evolução" className="border-t border-slate-200 pt-3 space-y-2">
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta((v) => !v)}
        className={CLASSE_BOTAO}
      >
        <History className="w-3.5 h-3.5" aria-hidden="true" />
        {aberta ? 'Fechar evolução' : 'Ver evolução'}
      </button>
      {aberta && erro && <p className="text-xs text-rose-800">{erro}</p>}
      {aberta && !erro && pontos === null && <p className="text-xs text-slate-600">Buscando…</p>}
      {aberta && !erro && pontos?.length === 0 && (
        <p className="text-xs text-slate-600">
          O registro começa na próxima mudança de status ou medição.
        </p>
      )}
      {aberta && !erro && pontos && pontos.length > 0 && (
        <ol className="space-y-1.5 text-xs text-slate-700">
          {[...pontos].reverse().map((ponto) => (
            <li key={ponto.registradoEm}>
              <span className="font-semibold text-slate-900">
                {new Date(ponto.registradoEm).toLocaleDateString('pt-BR')} ·{' '}
                {ROTULO_STATUS[ponto.status]}
              </span>{' '}
              {descreverPonto(ponto)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

/** Metas com prazo vencido e não concluídas, para a prefeita cobrar. Some quando não há nenhuma. */
export const MetasVencidas: React.FC<{ onSelectPasta?: (sigla: string) => void }> = ({
  onSelectPasta,
}) => {
  const [okrs, setOkrs] = useState(carregarOkrs);
  useEffect(() => {
    const atualizar = () => setOkrs(carregarOkrs());
    window.addEventListener(OKRS_UPDATED_EVENT, atualizar);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, atualizar);
  }, []);
  const vencidas = okrs
    .filter(prazoVencido)
    .sort((a, b) => (a.prazo ?? '').localeCompare(b.prazo ?? ''));
  if (vencidas.length === 0) return null;
  return (
    <section className="bg-white border border-rose-200 rounded-xl p-5 space-y-3">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
        <AlertTriangle className="w-4 h-4 text-rose-700" aria-hidden="true" />
        Metas com prazo vencido ({vencidas.length})
      </h2>
      <ul className="space-y-2 text-sm text-slate-700">
        {vencidas.map((okr) => (
          <li key={okr.id}>
            <button
              type="button"
              onClick={() => onSelectPasta?.(okr.pastaSigla)}
              className="font-mono text-xs font-bold text-teal-800 hover:underline"
            >
              {okr.pastaSigla}
            </button>{' '}
            {okr.objetivo}
            <span className="block text-xs text-slate-500">
              Prazo: {okr.prazo && formatarPrazo(okr.prazo)} · Responsável:{' '}
              {okr.responsavel || 'não informado'}
            </span>
            <BotaoCobrar
              contexto={{ pastaSigla: okr.pastaSigla, assunto: okr.objetivo, metaId: okr.id }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
};
