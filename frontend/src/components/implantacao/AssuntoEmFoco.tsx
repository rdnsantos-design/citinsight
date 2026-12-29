import React from 'react';
import type { CandidataPrioridade } from '../../services/metasApi';
import { fraseDoTema, posicaoDoTema } from '../../utils/prioridadesDaPrefeita';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { ReguaCidades } from '../prefeita/ReguaCidades';
import { SimboloDoTema } from '../prefeita/SimboloDoTema';
import { DetalheAvisos, MotivosDaNota, formatarNota } from './TemaDaLista';

/** Uma parte da nota em cinco quadradinhos, com o número escrito ao lado. */
export const Medidor: React.FC<{ rotulo: string; valor: number | null; peso?: number }> = ({
  rotulo,
  valor,
  peso,
}) => (
  <div>
    <dt className="text-sm text-slate-600">
      {rotulo}
      {peso !== undefined && <span className="block text-xs">vale {peso}% da nota</span>}
    </dt>
    <dd className="mt-1.5 flex items-center gap-2">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`w-4 h-4 rounded-sm ${
              valor !== null && i < Math.round(valor / 20) ? 'bg-teal-700' : 'bg-slate-200'
            }`}
          />
        ))}
      </span>
      <span className="text-sm font-semibold text-slate-900 tabular-nums">
        {valor === null ? 'Sem dado' : `${Math.round(valor)} de 100`}
      </span>
    </dd>
  </div>
);

/** Os fatos de um assunto, sem opinião: onde Joinville está e por que ele aparece. */
export const AssuntoEmFoco: React.FC<{
  tema: CandidataPrioridade;
  pesos: Record<'distancia' | 'importancia' | 'peso', number> | null;
  tituloRef: React.RefObject<HTMLHeadingElement | null>;
}> = ({ tema, pesos, tituloRef }) => {
  const { nota } = tema;
  const { posicao, total } = posicaoDoTema(tema);
  const frase = fraseDoTema(tema);
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4">
        <span className="shrink-0 grid place-items-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-teal-50 text-teal-800">
          <SimboloDoTema nome={tema.nome} pastaSigla={tema.pastaSigla} className="w-8 h-8" />
        </span>
        <div className="min-w-0">
          <h2
            ref={tituloRef}
            tabIndex={-1}
            className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 outline-none"
          >
            {tema.nome}
          </h2>
          <p className="mt-1 text-sm text-slate-600">Pasta {tema.pastaSigla}</p>
          <span className="flex flex-wrap gap-1.5">
            <SeloDesatualizado chave={tema.id} />
            <AcoesCongeladas chave={tema.id} />
          </span>
        </div>
      </div>

      {posicao !== null && total !== null && (
        <div className="space-y-2">
          <p className="text-base text-slate-700">
            Joinville é a{' '}
            <strong className="text-2xl font-bold text-orange-700 tabular-nums">{posicao}ª</strong> de {total}{' '}
            cidades do mesmo porte
          </p>
          <ReguaCidades posicao={posicao} total={total} grande />
        </div>
      )}
      <p className="text-base text-slate-800 leading-relaxed">{frase ?? 'Ainda não há número de Joinville.'}</p>
      {(tema.avisos?.queda || tema.avisos?.metaNaoCumprida) && (
        <div className="text-sm leading-relaxed">
          <DetalheAvisos tema={tema} />
        </div>
      )}

      {nota && (
        <>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Medidor rotulo="Distância das outras cidades" valor={nota.distancia} peso={pesos?.distancia} />
            <Medidor rotulo="Importância para o cidadão" valor={nota.importancia} peso={pesos?.importancia} />
            <Medidor rotulo="Peso nos índices" valor={nota.peso} peso={pesos?.peso} />
          </dl>
          <details className="text-sm text-slate-700 leading-relaxed">
            <summary className="min-h-11 flex items-center font-semibold text-teal-800 cursor-pointer">
              {nota.valor === null ? 'De onde vêm esses números' : `Por que a nota é ${formatarNota(nota.valor)}`}
            </summary>
            <MotivosDaNota nota={nota} nome={tema.nome} />
            {tema.motivo && <p className="mt-1">{tema.motivo}</p>}
            {nota.observacao && <p className="mt-1">{nota.observacao}</p>}
            <p className="mt-1 text-slate-600">Fonte: {tema.fonte}</p>
          </details>
        </>
      )}
    </div>
  );
};
