import React from 'react';
import { SemDado, faltaDado } from './SemDado';

const TAMANHO = {
  normal: 'text-base font-semibold',
  destaque: 'text-2xl font-bold',
} as const;

const escrever = (valor: number | string) =>
  typeof valor === 'number' ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : valor;

/**
 * Número com o ano de referência ao lado. `ano` é obrigatório para ninguém esquecer dele: sem ano
 * conhecido, passar `null`, e a tela diz que falta. Sem o número, aparece "Sem dado" com o motivo.
 */
export const NumeroComAno: React.FC<{
  valor: number | string | null | undefined;
  ano: number | string | null | undefined;
  /** Ex.: "%". "R$" vai antes do número. */
  unidade?: string;
  motivo?: string | null;
  tamanho?: keyof typeof TAMANHO;
  /** Cor do número, quando a tela tem um critério para ela. */
  className?: string;
}> = ({ valor, ano, unidade, motivo, tamanho = 'normal', className = 'text-slate-900' }) => {
  if (valor === null || valor === undefined || faltaDado(valor)) return <SemDado motivo={motivo} />;
  const numero = escrever(valor);
  const texto = !unidade
    ? numero
    : unidade === 'R$'
      ? `R$ ${numero}`
      : `${numero}${unidade === '%' ? '' : ' '}${unidade}`;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span className={`tabular-nums ${TAMANHO[tamanho]} ${className}`}>{texto}</span>{' '}
      <span className="text-xs font-normal text-slate-600">
        {faltaDado(ano) ? '(ano não informado)' : `(${ano})`}
      </span>
    </span>
  );
};
