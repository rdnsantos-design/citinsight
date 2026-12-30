import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { mensagemDeErro, proporOkrComIA } from '../../data/okrsLocalStore';
import {
  listarIndicadoresPropostaApi,
  type IndicadorParaProposta,
  type PropostaOkr,
} from '../../services/metasApi';
import { dadoCongelado } from '../../data/dadosDesatualizados';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { SeloRascunho } from '../dados/SeloRascunho';
import { comUnidade } from './CamposMeta';

const SituacaoIndicador: React.FC<{ indicador: IndicadorParaProposta }> = ({ indicador }) => {
  const { comparacao, unidade } = indicador;
  return (
    <div className="space-y-1 text-sm text-slate-700">
      <p>
        Joinville hoje: <strong>{comUnidade(indicador.valor, unidade)}</strong> ({indicador.ano})
      </p>
      {comparacao ? (
        <p>
          {comparacao.posicao}º lugar entre {comparacao.grupo}. A cidade do meio tem{' '}
          {comUnidade(comparacao.mediana, unidade)}. Melhores:{' '}
          {comparacao.melhores
            .map((m) => `${m.cidade}, ${comUnidade(m.valor, unidade)}`)
            .join('; ')}
          .
        </p>
      ) : (
        <p>{indicador.sem_comparacao ?? 'Sem a mesma medida para outras cidades.'}</p>
      )}
      {indicador.referencias.map((r) => (
        <p key={r.texto}>
          {r.texto}
          {r.valor === null ? '.' : `: ${comUnidade(r.valor, unidade)}.`}
        </p>
      ))}
      <p className="text-xs text-slate-500">
        Fonte: {indicador.fonte}. {indicador.observacao}
      </p>
    </div>
  );
};

/** Escolhe um indicador medido da Pasta e pede à IA um rascunho de OKR com plano de ação. */
export const PropostaIA: React.FC<{
  pastaSigla: string;
  ciclo: string;
  indicadorInicial?: string | null;
  proposta: PropostaOkr | null;
  onProposta: (proposta: PropostaOkr) => void;
  /** A pessoa trocou o indicador na lista. */
  onIndicador?: (indicador: IndicadorParaProposta | null) => void;
}> = ({ pastaSigla, ciclo, indicadorInicial, proposta, onProposta, onIndicador }) => {
  const [indicadores, setIndicadores] = useState<IndicadorParaProposta[]>([]);
  const [indicadorId, setIndicadorId] = useState('');
  const [pedindo, setPedindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    listarIndicadoresPropostaApi(pastaSigla)
      .then((lista) => {
        if (!ativo) return;
        setIndicadores(lista);
        setIndicadorId(
          lista.find((item) => item.id === indicadorInicial)?.id ?? lista[0]?.id ?? ''
        );
      })
      .catch(() => undefined); // Sem a lista, o formulário manual continua disponível.
    return () => {
      ativo = false;
    };
  }, [pastaSigla, indicadorInicial]);

  const indicador = indicadores.find((item) => item.id === indicadorId);
  if (!indicador) return null;

  const pedir = async () => {
    setPedindo(true);
    setErro(null);
    try {
      onProposta(await proporOkrComIA(pastaSigla, indicador.id, ciclo));
    } catch (falha) {
      setErro(mensagemDeErro(falha));
    } finally {
      setPedindo(false);
    }
  };

  return (
    <section
      aria-label="Proposta com IA"
      className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 space-y-2.5"
    >
      <label className="block space-y-1">
        <span className="text-sm font-semibold text-teal-950">Partir de um indicador da Pasta</span>
        <select
          value={indicadorId}
          onChange={(e) => {
            setIndicadorId(e.target.value);
            onIndicador?.(indicadores.find((item) => item.id === e.target.value) ?? null);
          }}
          disabled={pedindo}
          className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
        >
          {indicadores.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nome}
            </option>
          ))}
        </select>
      </label>
      <SituacaoIndicador indicador={indicador} />
      <div className="flex flex-wrap gap-1.5 empty:hidden">
        <SeloDesatualizado chave={indicador.id} />
        <AcoesCongeladas chave={indicador.id} />
      </div>
      <button
        type="button"
        onClick={() => void pedir()}
        disabled={pedindo || dadoCongelado(indicador.id) !== null}
        className="inline-flex min-h-11 items-center gap-2 px-4 text-sm font-bold text-petroleo bg-white border-2 border-petroleo hover:bg-teal-50 disabled:opacity-60 rounded-xl"
      >
        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
        {pedindo ? 'A IA está escrevendo…' : proposta ? 'Pedir outra proposta' : 'Pedir uma meta à IA'}
      </button>
      {erro && (
        <p role="alert" className="text-sm text-rose-800">
          {erro}
        </p>
      )}
      {proposta && (
        <div role="status" className="space-y-1.5 border-t border-teal-200 pt-2.5 text-sm text-slate-700">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-teal-950">
            <SeloRascunho forte />
            Escrito pela IA. Confira e ajuste abaixo; nada foi gravado.
          </p>
          {proposta.resultados.map((r, idx) => (
            <p key={r.descricao}>
              <strong>
                {r.valor_alvo === null ? `Resultado ${idx + 1}, sem alvo:` : `Por que o alvo do resultado ${idx + 1}:`}
              </strong>{' '}
              {r.base_do_alvo}
            </p>
          ))}
          {proposta.numeros_a_conferir.length > 0 && (
            <p className="text-amber-900">
              <strong>Números sem fonte no material, a conferir:</strong>{' '}
              {proposta.numeros_a_conferir.join('; ')}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
