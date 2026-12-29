import React from 'react';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type PrincipalETotal,
  type Tributo,
} from '../../services/arrecadacaoApi';
import {
  CARTAO,
  RodapeFontes,
  SemResposta,
  Selecao,
  TRIBUTOS,
  moeda,
  percentual,
  posicaoTexto,
} from './comuns';

const PARTES: { id: keyof PrincipalETotal['medidas']; nome: string; explica: string }[] = [
  { id: 'total', nome: 'Total recebido', explica: 'Tudo o que entrou no ano' },
  { id: 'principal', nome: 'Só o imposto', explica: 'Sem multa, juros e dívida ativa' },
  { id: 'multas_e_juros', nome: 'Multas e juros', explica: 'Cobrados por atraso' },
  { id: 'divida_ativa', nome: 'Dívida ativa', explica: 'De anos anteriores, com seus acréscimos' },
];

export const PrincipalArrecadacao: React.FC<{
  filtros: FiltrosArrecadacao;
  tributo: Tributo;
  onMudarTributo: (tributo: Tributo) => void;
}> = ({ filtros, tributo, onMudarTributo }) => {
  const { dados, carregando } = useArrecadacao<PrincipalETotal>('principal', {
    ...filtros,
    tributo,
  });
  return (
    <div className="space-y-6">
      <section className={`${CARTAO} grid grid-cols-1 sm:grid-cols-2 gap-4`}>
        <Selecao rotulo="Tributo" valor={tributo} opcoes={TRIBUTOS} onMudar={onMudarTributo} />
      </section>
      {dados ? (
        <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
          <Quadro dados={dados} />
          <RodapeFontes fontes={dados.fontes} />
        </div>
      ) : (
        <SemResposta carregando={carregando} />
      )}
    </div>
  );
};

const Quadro: React.FC<{ dados: PrincipalETotal }> = ({ dados }) => (
  <>
    <section className={CARTAO}>
      <h2 className="text-base font-semibold text-slate-900">
        {dados.nome} por habitante em {dados.ano}: imposto do ano e total
      </h2>
      <p className="mt-1 text-xs text-slate-600 leading-relaxed">
        O total também traz multas, juros e dívida de anos anteriores. Separar mostra quanto veio do
        próprio imposto. As quatro linhas usam as mesmas cidades: {dados.medidas.total.n} de{' '}
        {dados.medidas.total.N}. A cidade do meio não considera {dados.cidade.nome}.
      </p>
      <div className="mt-3 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-2 text-left font-medium">Parte</th>
              <th className="py-2 px-2 font-medium">{dados.cidade.nome}</th>
              <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
              <th className="py-2 pl-2 font-medium">Posição</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {PARTES.map((p) => {
              const m = dados.medidas[p.id];
              return (
                <tr key={p.id}>
                  <th className="py-2.5 pr-2 text-left font-semibold text-slate-900">
                    {p.nome}
                    <span className="block text-xs font-normal text-slate-500">{p.explica}</span>
                  </th>
                  <td className="py-2.5 px-2 font-semibold text-slate-900">{moeda(m.valor)}</td>
                  <td className="py-2.5 px-2">{moeda(m.mediana)}</td>
                  <td className="py-2.5 pl-2">{posicaoTexto(m)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-600 leading-relaxed">
        A posição 1 é o maior valor. Dívida ativa alta pode ser cobrança que funciona ou imposto que
        deixou de ser pago no prazo: o número sozinho não diz qual.
      </p>
    </section>

    <section className={CARTAO}>
      <h2 className="text-base font-semibold text-slate-900">Cidade a cidade</h2>
      <div className="mt-3 overflow-x-auto coluna-fixa">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
              <th className="py-2 pr-2 text-left font-medium">Cidade</th>
              <th className="py-2 px-2 font-medium">Total</th>
              <th className="py-2 px-2 font-medium">Só o imposto</th>
              <th className="py-2 pl-2 font-medium">Parte do total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-right text-slate-700">
            {dados.linhas.map((l) => (
              <tr
                key={l.codigo_ibge}
                className={
                  l.codigo_ibge === dados.cidade.codigo_ibge
                    ? 'bg-teal-50 font-semibold text-teal-900'
                    : ''
                }
              >
                <th
                  className={`py-1.5 pr-2 text-left ${
                    l.codigo_ibge === dados.cidade.codigo_ibge ? 'font-semibold' : 'font-normal'
                  }`}
                >
                  {l.nome} ({l.uf})
                </th>
                <td className="py-1.5 px-2">{moeda(l.total)}</td>
                <td className="py-1.5 px-2">{moeda(l.principal)}</td>
                <td className="py-1.5 pl-2">{percentual(l.parte_principal_pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dados.sem_dado.map((s) => (
        <p key={s.cidade} className="mt-2 text-xs text-slate-600">
          {s.cidade}: sem comparação. {s.motivo}
        </p>
      ))}
    </section>
  </>
);
