import React from 'react';
import { LIDO_EM } from '../../data/caminhoDoIndice';
import { formatarDia } from '../../data/cobrancasStore';

/** Fica no pé das duas telas: o que ainda é leitura nossa. */
export const LigacoesAConfirmar: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="max-w-3xl space-y-1.5 text-sm text-slate-600">
    <p>
      <strong className="text-slate-900">O que ainda precisa ser confirmado.</strong> {children}
    </p>
    <p>
      O IGMA fica fora destes números, porque ainda não foi agrupado por assunto. Situação na FEPESE lida em{' '}
      {formatarDia(LIDO_EM)}.
    </p>
  </div>
);
