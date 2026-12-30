import React from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { leituraDoTema, nivelDoAtraso } from '../../utils/criteriosDoTema';
import { IMPACTO } from '../../utils/impactoNoCidadao';
import { posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { formatarNota } from './dadosDoTema';

const PONTOS = { Alto: 3, Alta: 3, Médio: 2, Média: 2, Baixo: 1, Baixa: 1 } as const;

const Criterio: React.FC<{ nome: string; nivel: string | null; pontos: number; children: React.ReactNode }> = ({
  nome,
  nivel,
  pontos,
  children,
}) => (
  <li className="min-w-0">
    <p className="font-semibold text-marinho">
      <span className="mr-1.5 inline-flex gap-0.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-2 w-2 rounded-full ${n <= pontos ? 'bg-petroleo' : 'bg-slate-300'}`} />
        ))}
      </span>
      <span>
        {nome}: {nivel ? nivel.toLowerCase() : 'sem dado'}
      </span>
    </p>
    <p className="text-slate-600">{children}</p>
  </li>
);

/** Atraso, impacto e autonomia lado a lado, e o que os três juntos sugerem fazer. */
export const TresCriterios: React.FC<{ tema: CandidataPrioridade }> = ({ tema }) => {
  const { nota, autonomia } = tema;
  const { posicao, total } = posicaoDoTema(tema);
  const atraso = nivelDoAtraso(tema);
  const impacto = nota?.classe ? IMPACTO[nota.classe] : null;
  const leitura = leituraDoTema(tema);
  return (
    <div className="space-y-2 text-xs leading-relaxed">
      <ul aria-label="Os três critérios" className="grid gap-x-4 gap-y-2 @xl:grid-cols-3">
        <Criterio nome="Atraso" nivel={atraso} pontos={atraso ? PONTOS[atraso] : 0}>
          {posicao !== null && total !== null ? `${posicao}ª de ${total} cidades do porte.` : 'Sem comparação.'}
        </Criterio>
        <Criterio nome="Impacto para o cidadão" nivel={impacto?.rotulo ?? null} pontos={impacto?.nivel ?? 0}>
          {nota?.justificativaClasse ?? 'Ainda sem classificação.'}
          {nota?.confiancaClasse === 'Baixa' && ' Classificação pouco segura.'}
        </Criterio>
        <Criterio
          nome="Autonomia da Prefeitura"
          nivel={autonomia?.nivel ?? null}
          pontos={autonomia ? PONTOS[autonomia.nivel] : 0}
        >
          {autonomia?.motivo ?? 'Ainda sem classificação.'}
          {autonomia?.confianca === 'Baixa' && ' Classificação pouco segura.'}
        </Criterio>
      </ul>
      {(leitura || nota?.valor != null) && (
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
          {nota?.valor != null && (
            <strong className="text-marinho">Nota {formatarNota(nota.valor)} de 100. </strong>
          )}
          {leitura}
        </p>
      )}
    </div>
  );
};
