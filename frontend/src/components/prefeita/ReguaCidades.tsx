import React from 'react';

/** Um risco por cidade do mesmo porte, da melhor para a pior. Laranja é Joinville, verde é a do meio. */
export const ReguaCidades: React.FC<{ posicao: number; total: number; grande?: boolean }> = ({
  posicao,
  total,
  grande = false,
}) => {
  const meio = Math.ceil(total / 2);
  return (
    <div>
      <div
        role="img"
        aria-label={`${posicao}ª entre ${total} cidades do mesmo porte`}
        className={`flex items-center ${grande ? 'gap-0.5 sm:gap-1 h-11' : 'gap-px h-6'}`}
      >
        {Array.from({ length: total }, (_, i) => i + 1).map((lugar) => (
          <span
            key={lugar}
            className={`flex-1 rounded-sm ${
              lugar === posicao
                ? 'h-full bg-orange-600'
                : lugar === meio
                  ? 'h-2/3 bg-teal-700'
                  : 'h-2/5 bg-slate-200'
            }`}
          />
        ))}
      </div>
      {grande && (
        <div className="mt-1 flex justify-between text-xs sm:text-sm text-slate-600">
          <span>Melhor</span>
          <span>Cidade do meio</span>
          <span>Pior</span>
        </div>
      )}
    </div>
  );
};
