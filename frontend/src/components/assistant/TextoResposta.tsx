import React from 'react';

/** Converte o Markdown simples das respostas em texto formatado. */
function formatarTrechos(texto: string): React.ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*)/g).map((trecho, idx) =>
    trecho.startsWith('**') && trecho.endsWith('**') && trecho.length > 4 ? (
      <strong key={idx} className="font-semibold text-slate-900">
        {trecho.slice(2, -2)}
      </strong>
    ) : (
      trecho
    )
  );
}

export const TextoResposta: React.FC<{ texto: string }> = ({ texto }) => (
  <div className="space-y-1.5 text-xs text-slate-800 leading-relaxed">
    {texto
      .replace(/`([^`\n]+)`/g, '$1')
      .replace(/\bnull\b/g, 'sem dado')
      .replace(/recortePorBairro/g, 'recorte por bairro')
      .split('\n')
      .filter((linha) => linha.trim().length > 0)
      .map((linha, idx) => {
        const titulo = linha.match(/^\s*#{1,6}\s+(.*)$/);
        if (titulo) {
          return (
            <p key={idx} className="font-semibold text-slate-900">
              {titulo[1].replace(/\*\*/g, '')}
            </p>
          );
        }
        const item = linha.match(/^(\s*)[*-]\s+(.*)$/);
        if (item) {
          return (
            <p key={idx} className={item[1].length >= 2 ? 'pl-4' : undefined}>
              • {formatarTrechos(item[2])}
            </p>
          );
        }
        return <p key={idx}>{formatarTrechos(linha)}</p>;
      })}
  </div>
);
