import React, { useState } from 'react';
import {
  useArrecadacao,
  type AliquotasDuasCidades,
  type FiltrosArrecadacao,
  type SituacaoDaOutra,
} from '../../services/arrecadacaoApi';
import { CARTAO, SemResposta, Selecao, moeda, percentual } from './comuns';

const SITUACOES: { id: SituacaoDaOutra; nome: string }[] = [
  { id: 'menor', nome: 'Alíquota menor' },
  { id: 'igual', nome: 'Igual' },
  { id: 'maior', nome: 'Alíquota maior' },
];

const Resultado: React.FC<{
  cidade: string;
  c: NonNullable<AliquotasDuasCidades['comparacao']>;
}> = ({ cidade, c }) => {
  const [situacao, setSituacao] = useState<SituacaoDaOutra>('menor');
  const lista = c.servicos.filter((s) => s.situacao === situacao);
  const iss = c.iss_por_habitante;
  return (
    <>
      <p className="mt-4 text-sm text-slate-700">
        {c.nome} tem alíquota menor que {cidade} em <strong>{c.resumo.menor}</strong> serviços, igual
        em <strong>{c.resumo.igual}</strong> e maior em <strong>{c.resumo.maior}</strong>. A conta usa{' '}
        {c.n} de {c.N} serviços: os outros têm mais de uma alíquota, ou nenhuma, em uma das duas
        cidades.
      </p>
      <p className="mt-2 text-sm text-slate-700">
        ISS por habitante em {iss.ano}: {cidade}, <strong>{moeda(iss.cidade)}</strong>; {c.nome},{' '}
        <strong>{moeda(iss.outra)}</strong>.
      </p>
      <p className="mt-2 text-xs text-slate-600 leading-relaxed">
        A alíquota não explica sozinha a diferença de receita. O tipo de empresa de cada cidade e a
        forma de cobrar também contam, e o cadastro não mostra nenhum dos dois.
        {c.repete &&
          ` ${c.nome} informou a mesma alíquota em quase todos os serviços. Pode ser a lei ou um preenchimento padrão.`}
      </p>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {SITUACOES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={situacao === s.id}
            onClick={() => setSituacao(s.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
              situacao === s.id
                ? 'bg-teal-50 border-teal-300 text-teal-900'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            {s.nome} ({c.resumo[s.id]})
          </button>
        ))}
      </div>
      {lista.length === 0 ? (
        <p className="mt-3 text-sm text-slate-700">Nenhum serviço nesta situação.</p>
      ) : (
        <div className="mt-3 max-h-96 overflow-auto coluna-fixa">
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                <th className="py-2 pr-3 text-left font-medium">Serviço</th>
                <th className="py-2 px-2 font-medium">{cidade}</th>
                <th className="py-2 pl-2 font-medium">{c.nome}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-right text-slate-700">
              {lista.map((s) => (
                <tr key={s.codigo}>
                  <th className="py-2 pr-3 text-left font-normal text-slate-900">
                    {s.codigo} {s.nome}
                  </th>
                  <td className="py-2 px-2">{percentual(s.aliquota)}</td>
                  <td className="py-2 pl-2 font-semibold text-slate-900">{percentual(s.outra)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};

export const DuasCidadesSecao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const [escolhida, setEscolhida] = useState('');
  const lista = useArrecadacao<AliquotasDuasCidades>('aliquotas/duas-cidades', filtros);
  // Ao trocar o grupo, a cidade escolhida pode não estar mais nele.
  const outra = lista.dados?.opcoes.some((o) => o.codigo === escolhida) ? escolhida : '';
  const { dados, carregando } = useArrecadacao<AliquotasDuasCidades>('aliquotas/duas-cidades', {
    ...filtros,
    ...(outra && { outra }),
  });
  if (!lista.dados) return <SemResposta carregando={lista.carregando} />;
  const cidade = lista.dados.cidade.nome;
  return (
    <section className={CARTAO}>
      <h2 className="text-base font-semibold text-slate-900">{cidade} e outra cidade</h2>
      <p className="mt-1 text-sm text-slate-700">
        Escolha uma cidade do grupo para ver as alíquotas das duas, serviço por serviço. Serve para
        escolher quem estudar, e não diz qual alíquota é melhor.
      </p>
      <div className="mt-4 sm:max-w-sm">
        <Selecao
          rotulo="Comparar com"
          valor={outra}
          opcoes={[
            { id: '', nome: 'Escolha uma cidade' },
            ...lista.dados.opcoes.map((o) => ({ id: o.codigo, nome: o.nome })),
          ]}
          onMudar={setEscolhida}
        />
      </div>
      {outra &&
        (dados?.comparacao?.codigo === outra ? (
          <Resultado key={outra} cidade={cidade} c={dados.comparacao} />
        ) : (
          <div className="mt-4">
            <SemResposta carregando={carregando} />
          </div>
        ))}
    </section>
  );
};
