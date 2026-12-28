import React from 'react';
import { CalendarClock, UserRound } from 'lucide-react';
import type { KeyResultSalvo, OkrSalvoPasta } from '../../data/okrsLocalStore';
import { dadoCongelado } from '../../data/dadosDesatualizados';

const CLASSE_CAMPO =
  'w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600';
const CLASSE_CAMPO_KR =
  'w-full px-3 py-1.5 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-teal-600';

/** Número no formato brasileiro: 30, 1.800 ou 88,5. */
const PADRAO_NUMERO = '-?([0-9]{1,3}([.][0-9]{3})+|[0-9]+)(,[0-9]+)?';

/** O formulário só aceita textos no PADRAO_NUMERO. Vazio vira null, nunca zero. */
export function lerNumeroPtBr(texto: string): number | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  const valor = Number(limpo.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(valor) ? valor : null;
}

export function escreverNumeroPtBr(valor: number | null | undefined): string {
  return valor === null || valor === undefined
    ? ''
    : valor.toLocaleString('pt-BR', { maximumFractionDigits: 6 });
}

export function formatarPrazo(prazo: string): string {
  return prazo.split('-').reverse().join('/');
}

export function prazoVencido(okr: OkrSalvoPasta): boolean {
  // Meta de dado desatualizado está congelada: o prazo não corre como cobrança.
  if (dadoCongelado(okr.indicadorEstrategicoId)) return false;
  if (!okr.prazo || okr.status === 'CONCLUIDO') return false;
  const hoje = new Date();
  const mes = String(hoje.getMonth() + 1).padStart(2, '0');
  const dia = String(hoje.getDate()).padStart(2, '0');
  return okr.prazo < `${hoje.getFullYear()}-${mes}-${dia}`;
}

export function comUnidade(valor: number, unidade: string | null | undefined): string {
  const separador = unidade && unidade !== '%' ? ' ' : '';
  return `${escreverNumeroPtBr(valor)}${separador}${unidade ?? ''}`;
}

export function descreverAlvo(kr: KeyResultSalvo): string | null {
  if (kr.valorAlvo !== null && kr.valorAlvo !== undefined) {
    return comUnidade(kr.valorAlvo, kr.unidadeAlvo);
  }
  return kr.metaTexto || null;
}

export const CamposResponsavelPrazo: React.FC<{
  responsavel: string;
  prazo: string;
  onResponsavel: (valor: string) => void;
  onPrazo: (valor: string) => void;
}> = ({ responsavel, prazo, onResponsavel, onPrazo }) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
    <label className="sm:col-span-2 block space-y-1">
      <span className="text-xs font-semibold text-slate-700">Responsável (opcional)</span>
      <input
        type="text"
        maxLength={160}
        value={responsavel}
        onChange={(e) => onResponsavel(e.target.value)}
        placeholder="Nome ou cargo de quem responde pela meta"
        className={CLASSE_CAMPO}
      />
    </label>
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-slate-700">Prazo (opcional)</span>
      <input
        type="date"
        min="2020-01-01"
        max="2099-12-31"
        value={prazo}
        onChange={(e) => onPrazo(e.target.value)}
        className={CLASSE_CAMPO}
      />
    </label>
  </div>
);

export const CamposAlvo: React.FC<{
  rotulo: string;
  inicial: string;
  valor: string;
  unidade: string;
  onInicial: (valor: string) => void;
  onValor: (valor: string) => void;
  onUnidade: (valor: string) => void;
}> = ({ rotulo, inicial, valor, unidade, onInicial, onValor, onUnidade }) => (
  <div className="grid grid-cols-3 gap-2">
    <input
      type="text"
      inputMode="decimal"
      maxLength={20}
      pattern={PADRAO_NUMERO}
      title="Valor de hoje. Com ele e o alvo, o avanço é calculado a cada medição"
      aria-label={`Valor atual do ${rotulo}`}
      value={inicial}
      onChange={(e) => onInicial(e.target.value)}
      placeholder="Valor hoje"
      className={CLASSE_CAMPO_KR}
    />
    <input
      type="text"
      inputMode="decimal"
      maxLength={20}
      pattern={PADRAO_NUMERO}
      title="Use só números, com vírgula para decimais. Ex.: 30, 1.800 ou 88,5"
      aria-label={`Valor-alvo do ${rotulo}`}
      value={valor}
      onChange={(e) => onValor(e.target.value)}
      placeholder="Valor-alvo"
      className={CLASSE_CAMPO_KR}
    />
    <input
      type="text"
      maxLength={40}
      aria-label={`Unidade do valor-alvo do ${rotulo}`}
      value={unidade}
      onChange={(e) => onUnidade(e.target.value)}
      placeholder="Unidade: %, dias, vagas"
      className={CLASSE_CAMPO_KR}
    />
  </div>
);

export const ResponsavelPrazo: React.FC<{ okr: OkrSalvoPasta }> = ({ okr }) => (
  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
    <span className="inline-flex items-center gap-1">
      <UserRound className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
      Responsável:{' '}
      <span className="font-medium text-slate-800">{okr.responsavel || 'não informado'}</span>
    </span>
    <span className="inline-flex items-center gap-1">
      <CalendarClock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
      Prazo:{' '}
      <span className="font-medium text-slate-800 tabular-nums">
        {okr.prazo ? formatarPrazo(okr.prazo) : 'não informado'}
      </span>
      {prazoVencido(okr) && (
        <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded border border-rose-200 bg-rose-50 text-rose-800">
          Vencido
        </span>
      )}
    </span>
  </p>
);
