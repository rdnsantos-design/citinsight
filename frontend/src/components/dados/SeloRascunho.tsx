import React from 'react';

/** Texto da IA que ninguém aprovou ainda. Violeta é só da IA. `forte` é a meta escrita por ela. */
export const SeloRascunho: React.FC<{ forte?: boolean }> = ({ forte = false }) => (
  <span
    className={`inline-block font-bold ${
      forte
        ? 'rounded-md bg-violet-600 px-3 py-1 text-sm text-white'
        : 'rounded bg-violet-100 px-2 py-0.5 text-xs text-violet-800'
    }`}
  >
    Rascunho
  </span>
);
