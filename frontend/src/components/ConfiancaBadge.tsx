import React from 'react';
import { ApiConfiancaAmostral } from '../services/api';

interface ConfiancaBadgeProps {
  confianca: Pick<ApiConfiancaAmostral, 'nivel' | 'rotulo' | 'seguro_fepese' | 'nota_fepese'>;
  showFepeseTag?: boolean;
  compact?: boolean;
}

const STYLES: Record<
  ApiConfiancaAmostral['nivel'],
  { wrapper: string; dot: string }
> = {
  boa: {
    wrapper: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  parcial: {
    wrapper: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  baixa: {
    wrapper: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-600',
  },
};

export const ConfiancaBadge: React.FC<ConfiancaBadgeProps> = ({
  confianca,
  showFepeseTag = false,
  compact = false,
}) => {
  const style = STYLES[confianca.nivel];

  return (
    <span
      title={confianca.nota_fepese}
      className={`inline-flex items-center gap-1.5 border rounded-md font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      } ${style.wrapper}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
      <span>{confianca.rotulo}</span>
      {showFepeseTag && confianca.seguro_fepese && (
        <span className="text-emerald-700 font-semibold">· FEPESE</span>
      )}
    </span>
  );
};
