import React from 'react';
import {
  OBSERVADOS,
  QUESTOES,
  TESTES_DE_CONCENTRACAO,
  contarObservados,
  participacao,
  type Questao,
} from '../../data/servicosObservados';
import { ligacaoDe, temComparacao } from '../../data/cartaServicos';
import { formatarValorComparativo } from '../../data/comparativoIndicadores';
import { LinkInterno } from '../../navegacao/LinkInterno';
import { SemDado } from '../dados/SemDado';
import { BOTAO, CARTAO, TITULO } from '../prefeita/estilos';

const TOTAL = OBSERVADOS.length;
const nucleo = contarObservados((o) => o.grupo === 'NUCLEO');
const aprofundados = contarObservados((o) => o.grupo === 'APROFUNDADO');
const selecionados = contarObservados((o) => o.grupo === 'SELECIONADO');
const comparados = contarObservados((o) => {
  const ligacao = ligacaoDe(o.id);
  return o.grupo === 'NUCLEO' && ligacao !== undefined && temComparacao(ligacao);
});
const comBaseFepese = contarObservados((o) => o.fepese === 'BASE_RELACIONADA_DISPONIVEL');

const RESPOSTAS = (Object.entries(QUESTOES) as [Questao, string][]).map(([questao, nome]) => ({
  questao,
  nome,
  total: contarObservados((o) => o.responde.includes(questao)),
}));

/** O que já se lê nos serviços em observação, e se a escolha deles se sustenta. */
export const PainelObservados: React.FC = () => (
  <>
    <section className={`${CARTAO} space-y-4`} aria-labelledby="em-observacao">
      <div>
        <h2 id="em-observacao" className={TITULO}>
          Os {TOTAL} serviços em observação
        </h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-600">
          {nucleo} do núcleo, {aprofundados} aprofundados e {selecionados} só escolhidos, ainda sem
          número. Quantos têm ao menos um número próprio para cada pergunta, sempre em parte:
        </p>
      </div>
      <ul className="max-w-2xl space-y-3">
        {RESPOSTAS.map(({ questao, nome, total }) => (
          <li key={questao} className="text-sm text-slate-900">
            <span className="flex justify-between gap-3">
              <span>{nome}</span>
              <strong className="tabular-nums">
                {total} de {TOTAL}
              </strong>
            </span>
            <span className="mt-1 block h-2 rounded-full bg-slate-100" aria-hidden="true">
              <span
                className="block h-2 rounded-full bg-teal-700"
                style={{ width: `${(total / TOTAL) * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="max-w-3xl text-sm text-slate-600">
        Reclamações e totais da rede inteira não contam aqui, porque não medem o serviço. A FEPESE diz
        ter uma base sobre o assunto de {comBaseFepese} dos {nucleo} do núcleo. Ainda não vimos os
        números.
      </p>
      <p className="max-w-3xl text-sm text-slate-900">
        <strong>
          {comparados} dos {nucleo} do núcleo têm comparação com outras cidades
        </strong>
        , sempre do assunto, e não da qualidade do atendimento. Os outros {nucleo - comparados} seguem sem
        dado.
      </p>
      <LinkInterno para={{ secao: 'cidadao', aba: 'catalogo', grupo: 'todos' }} className={BOTAO}>
        Ver os {TOTAL} no catálogo
      </LinkInterno>
    </section>

    <section className={CARTAO} aria-labelledby="escolha-dos-94">
      <h2 id="escolha-dos-94" className={TITULO}>
        A escolha dos {TOTAL} está certa?
      </h2>
      <p className="mt-0.5 max-w-3xl text-sm text-slate-600">
        A ideia é que poucos serviços concentrem quase tudo o que importa ao morador. É uma hipótese,
        ainda não testada. São quatro contas diferentes, e uma não responde pela outra.
      </p>
      <ul className="mt-3 divide-y divide-slate-200">
        {TESTES_DE_CONCENTRACAO.map(({ pergunta, precisa, parte, total }) => {
          const resultado = participacao(parte, total);
          return (
            <li key={pergunta} className="grid gap-1.5 py-3.5 text-sm sm:grid-cols-[1fr_auto] sm:gap-6">
              <div>
                <h3 className="font-semibold text-slate-900">{pergunta}</h3>
                <p className="text-slate-700">Precisa de: {precisa}</p>
              </div>
              {resultado === null ? (
                <SemDado className="sm:items-end" />
              ) : (
                <strong>{formatarValorComparativo(resultado, '%')}</strong>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  </>
);
