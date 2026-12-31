import React, { useState } from 'react';
import {
  useArrecadacao,
  type FiltrosArrecadacao,
  type ImovelDeExemplo,
  type IptuMesmoImovel,
} from '../../services/arrecadacaoApi';
import { TITULO } from '../prefeita/estilos';
import { AlertasJuridicos } from './AlertaJuridico';
import { CARTAO, RodapeFontes, Selecao, SemResposta, moeda, percentual } from './comuns';

// Casa de 100 m², o mesmo imóvel que a API usa quando nenhum é informado.
const IMOVEL_INICIAL = 'C03';
const CABECALHO = 'border-b border-slate-200 text-xs text-slate-600 text-right';

const reais = (valor: number) => `R$ ${valor.toLocaleString('pt-BR')}`;

/** Todos os imóveis de exemplo, com a cidade ao lado da cidade do meio. */
const TodosOsImoveis: React.FC<{
  imoveis: ImovelDeExemplo[];
  cidade: string;
  escolhido: string;
  onEscolher: (id: string) => void;
}> = ({ imoveis, cidade, escolhido, onEscolher }) => (
  <div className="mt-3 overflow-x-auto coluna-fixa">
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className={CABECALHO}>
          <th className="py-2 pr-3 text-left font-medium">Imóvel de exemplo</th>
          <th className="py-2 px-2 font-medium">Valor no cadastro</th>
          <th className="py-2 px-2 font-medium">{cidade}</th>
          <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
          <th className="py-2 pl-2 font-medium">Com dado</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200 text-right text-slate-700">
        {imoveis.map((i) => (
          <tr key={i.id} className={i.id === escolhido ? 'bg-teal-50' : ''}>
            <th className="py-2 pr-3 text-left font-normal text-slate-900">
              <button
                type="button"
                aria-pressed={i.id === escolhido}
                onClick={() => onEscolher(i.id)}
                className="text-left text-teal-800 underline"
              >
                {i.nome}
              </button>
            </th>
            <td className="py-2 px-2 whitespace-nowrap">{reais(i.valor_cadastro)}</td>
            <td className="py-2 px-2 font-semibold text-slate-900 whitespace-nowrap">
              {moeda(i.imposto)}
            </td>
            <td className="py-2 px-2 whitespace-nowrap">{moeda(i.mediana)}</td>
            <td className="py-2 pl-2 whitespace-nowrap">
              {i.n} de {i.N}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const IptuMesmoImovelSecao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const [imovel, setImovel] = useState(IMOVEL_INICIAL);
  const { dados, carregando } = useArrecadacao<IptuMesmoImovel>('iptu-mesmo-imovel', {
    ...filtros,
    perfil: imovel,
  });
  if (!dados) return <SemResposta carregando={carregando} />;

  const { cidade, escolhido, perfis } = dados;
  const atual = perfis.find((p) => p.id === escolhido.id);
  if (!atual) return null;
  const maior = Math.max(1, ...escolhido.linhas.map((l) => l.imposto));

  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className={TITULO}>Quanto a regra de cada cidade cobraria do mesmo imóvel</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700 leading-relaxed">
          {dados.avisos.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <div className="mt-4 sm:max-w-md">
          <Selecao
            rotulo="Imóvel de exemplo"
            valor={imovel}
            opcoes={perfis.map((p) => ({ id: p.id, nome: `${p.nome}, ${reais(p.valor_cadastro)}` }))}
            onMudar={setImovel}
          />
        </div>
      </section>

      <AlertasJuridicos alertas={dados.alertas} />

      <section className={CARTAO}>
        <h2 className={TITULO}>{atual.nome}</h2>
        <p className="mt-1 text-sm text-slate-700">
          {cidade.nome}: <strong>{moeda(atual.imposto)}</strong> por ano, pela regra de {dados.ano}.
          Cidade do meio entre as outras: <strong>{moeda(atual.mediana)}</strong>, com {atual.n} de{' '}
          {atual.N} cidades.
        </p>
        <div className="mt-3 overflow-x-auto coluna-fixa">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className={CABECALHO}>
                <th className="py-2 pr-3 text-left font-medium">Joinville e as outras, em ordem alfabética</th>
                <th className="py-2 px-2 text-left font-medium">Imposto simulado</th>
                <th className="py-2 px-2 font-medium">Parte do valor</th>
                <th className="py-2 pl-2 font-medium">
                  IPTU recebido por habitante em {dados.ano}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-right text-slate-700">
              {escolhido.linhas.map((l) => {
                const propria = l.codigo_ibge === cidade.codigo_ibge;
                return (
                  <tr key={l.codigo_ibge} className={propria ? 'font-semibold text-slate-900' : ''}>
                    <th className="py-2 pr-3 text-left font-[inherit]">
                      {l.nome} ({l.uf})
                      {l.url && (
                        <a
                          href={l.url}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-1.5 text-xs font-normal text-teal-800 underline"
                        >
                          lei<span className="sr-only"> de {l.nome}</span>
                        </a>
                      )}
                    </th>
                    <td className="py-2 px-2 text-left">
                      <span className="flex items-center gap-2 whitespace-nowrap">
                        <span className="block w-24 shrink-0" aria-hidden="true">
                          <span
                            className={`block h-3 rounded-r ${propria ? 'bg-teal-700' : 'bg-slate-400'}`}
                            style={{ width: `${(l.imposto / maior) * 100}%` }}
                          />
                        </span>
                        {moeda(l.imposto)}
                      </span>
                    </td>
                    <td className="py-2 px-2">{percentual(l.aliquota_media)}</td>
                    <td className="py-2 pl-2 whitespace-nowrap">{moeda(l.iptu_por_habitante)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {dados.para_estudar.length > 0 && (
          <p className="mt-4 text-sm text-slate-700 leading-relaxed">
            <strong className="text-slate-900">Cidades para estudar:</strong>{' '}
            {dados.para_estudar.join(', ')}. Recebem mais IPTU por habitante, e a regra delas não
            cobra mais deste imóvel. Pode ser cadastro, cobrança, mais imóveis ou imóveis mais caros:
            a conta não diz qual.
          </p>
        )}
        {escolhido.ausentes.length > 0 && (
          <details className="mt-4 text-sm text-slate-700">
            <summary className="cursor-pointer font-medium">
              Cidades sem valor para este imóvel ({escolhido.ausentes.length})
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              {escolhido.ausentes.map((a) => (
                <li key={a.cidade}>
                  {a.cidade}: {a.motivo}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className={CARTAO}>
        <h2 className={TITULO}>{cidade.nome} nos {perfis.length} imóveis de exemplo</h2>
        <TodosOsImoveis
          imoveis={perfis}
          cidade={cidade.nome}
          escolhido={escolhido.id}
          onEscolher={setImovel}
        />
        <p className="mt-3 text-xs text-slate-600 leading-relaxed">
          Terrenos ficam fora: cada cidade tem as próprias zonas, que não se equivalem. Um valor maior
          ou menor não é, por si, bom nem ruim, e não é recomendação de mudar a lei.
        </p>
      </section>

      <section className={CARTAO}>
        <h2 className={TITULO}>O que falta para comparar em condições iguais</h2>
        <ul className="mt-3 divide-y divide-slate-200">
          {dados.formas.map((f) => (
            <li key={f.id} className="py-3 text-sm text-slate-700">
              <h3 className="font-bold text-slate-900">
                {f.nome}:{' '}
                <span className="font-semibold text-slate-600">
                  {f.falta.length === 0 ? 'mostrado acima, como simulação' : 'ainda não dá para calcular'}
                </span>
              </h3>
              <p className="mt-0.5">{f.pergunta}</p>
              {f.falta.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-slate-600">
                  {f.falta.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <RodapeFontes fontes={dados.fontes}>
        O link de cada cidade abre a lei ou a tabela usada na pesquisa. Falta a conferência jurídica.
      </RodapeFontes>
    </div>
  );
};
