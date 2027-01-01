import React, { useState } from 'react';
import {
  useArrecadacao,
  type AliquotasIss,
  type FiltrosArrecadacao,
  type SituacaoAliquota,
} from '../../services/arrecadacaoApi';
import { Protecao } from '../Protecao';
import { ReducoesIssSecao } from './ReducoesIss';
import { DuasCidadesSecao } from './DuasCidades';
import { CARTAO, RodapeFontes, SemResposta, Selecao, dataBr, percentual } from './comuns';

// Assessoria e consultoria em geral, o mesmo serviço que a API usa quando nenhum é informado.
const SERVICO_INICIAL = '17.01';
// A lei federal do ISS fixa mínimo de 2% e máximo de 5%.
const ALIQUOTAS = [2, 2.5, 3, 3.5, 4, 4.5, 5].map((a) => ({ id: a, nome: percentual(a) }));
const CONJUNTOS: { id: 'todas' | 'sem_repetidas'; nome: string }[] = [
  { id: 'todas', nome: 'Todas com cadastro' },
  { id: 'sem_repetidas', nome: 'Sem as que repetem a mesma alíquota' },
];
const SITUACOES: { id: SituacaoAliquota; nome: string }[] = [
  { id: 'acima', nome: 'Acima da cidade do meio' },
  { id: 'abaixo', nome: 'Abaixo da cidade do meio' },
  { id: 'igual', nome: 'Na cidade do meio' },
];

const inteiro = (n: number) => n.toLocaleString('pt-BR');

/** O mesmo serviço nas cidades do estado e do país, em número de cidades por alíquota. */
const EstadoEPais: React.FC<{ dados: AliquotasIss }> = ({ dados }) => {
  const propria = dados.servicos.find((s) => s.codigo === dados.escolhido.codigo)?.aliquota ?? null;
  return (
    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-200 pt-5">
      {dados.regioes.map((r) => {
        // As alíquotas com casas quebradas são raras: aparecem juntas, para a lista ficar legível.
        const comuns = r.por_aliquota.filter(
          (p) => p.cidades / r.n >= 0.01 || p.aliquota === propria
        );
        const outras = r.n - comuns.reduce((soma, p) => soma + p.cidades, 0);
        const maior = Math.max(1, ...comuns.map((p) => p.cidades));
        return (
          <div key={r.sigla}>
            <h3 className="text-sm font-semibold text-slate-900">{r.nome}</h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Cidade do meio: <strong>{percentual(r.mediana)}</strong>, com {inteiro(r.n)} cidades.
            </p>
            <ul className="mt-3 space-y-1.5">
              {comuns.map((p) => (
                <li
                  key={p.aliquota}
                  className="grid grid-cols-[3rem_1fr] items-center gap-x-3 text-xs"
                >
                  <span className="font-semibold tabular-nums text-slate-900">
                    {percentual(p.aliquota)}
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`h-3 rounded-r ${
                        p.aliquota === propria ? 'bg-teal-700' : 'bg-slate-400'
                      }`}
                      style={{ width: `${(p.cidades / maior) * 65}%` }}
                      aria-hidden="true"
                    />
                    <span className="text-slate-600 whitespace-nowrap">
                      {inteiro(p.cidades)}
                      {p.aliquota === propria && `, como ${dados.cidade.nome}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {outras > 0 && (
              <p className="mt-1.5 text-xs text-slate-500">
                Outras alíquotas: {inteiro(outras)} {outras === 1 ? 'cidade' : 'cidades'}.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

const Historico: React.FC<{ dados: AliquotasIss }> = ({ dados }) => {
  const { historico, cidade } = dados;
  if (!historico) return null;
  const total = historico.mudancas.reduce((soma, m) => soma + m.servicos.length, 0);
  return (
    <section className={CARTAO}>
      <h2 className="text-base font-semibold text-slate-900">
        O que mudou nas alíquotas de {cidade.nome} desde 2017
      </h2>
      <p className="mt-1 text-sm text-slate-700">
        {total} dos {dados.servicos.length} serviços tiveram redução.
        {historico.base.aumentos === 0 && ' Nenhum teve aumento.'}
      </p>
      <ol className="mt-4 space-y-4">
        {historico.mudancas.map((m) => (
          <li key={m.desde} className="border-l-2 border-teal-700/30 pl-4">
            <p className="text-xs font-medium text-slate-500">Desde {dataBr(m.desde)}</p>
            <h3 className="text-sm font-semibold text-slate-900">{m.titulo}</h3>
            <details className="mt-1 text-sm text-slate-700">
              <summary className="cursor-pointer">
                {m.servicos.length} serviços:{' '}
                {[...new Set(m.servicos.map((s) => `de ${percentual(s.antes)} para ${percentual(s.depois)}`))].join(
                  ' e '
                )}
              </summary>
              <ul className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                {m.servicos.map((s) => (
                  <li key={s.codigo}>
                    {s.codigo} {s.nome}: de {percentual(s.antes)} para {percentual(s.depois)}
                  </li>
                ))}
              </ul>
            </details>
            {m.observacao && (
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {m.observacao}{' '}
                {m.observacao_url && (
                  <a href={m.observacao_url} target="_blank" rel="noreferrer" className="underline">
                    Ver a notícia
                  </a>
                )}
              </p>
            )}
            <a
              href={m.url}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs text-teal-800 underline"
            >
              {m.ato ?? 'Cadastro nacional da NFS-e'}
            </a>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-slate-500">
        Ponto de partida:{' '}
        <a href={historico.base.url} target="_blank" rel="noreferrer" className="underline">
          {historico.base.ato}
        </a>
        . A lista de 2017 foi comparada com o cadastro de {dataBr(dados.data_do_cadastro)}. Uma
        mudança que tenha sido desfeita nesse intervalo não aparece.
      </p>
    </section>
  );
};

const ContaDeEquilibrio: React.FC = () => {
  const [de, setDe] = useState(5);
  const [para, setPara] = useState(2);
  const variacao = (de / para - 1) * 100;
  const numero = Math.abs(variacao).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return (
    <section className={CARTAO}>
      <h2 className="text-base font-semibold text-slate-900">Conta de equilíbrio</h2>
      <p className="mt-0.5 text-xs text-slate-500">
        Simulação: só aritmética, sem previsão do que as empresas fariam.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-4 sm:max-w-md">
        <Selecao rotulo="Alíquota de" valor={de} opcoes={ALIQUOTAS} onMudar={setDe} />
        <Selecao rotulo="Para" valor={para} opcoes={ALIQUOTAS} onMudar={setPara} />
      </div>
      <p className="mt-3 text-sm text-slate-700" aria-live="polite">
        {variacao === 0 && 'Sem mudança de alíquota.'}
        {variacao > 0 && (
          <>
            Para o ISS do serviço não cair, o valor total dos serviços tributados precisa crescer{' '}
            <strong>{numero}%</strong>.
          </>
        )}
        {variacao < 0 && (
          <>
            O ISS do serviço fica igual mesmo que o valor total dos serviços tributados caia{' '}
            <strong>{numero}%</strong>.
          </>
        )}
      </p>
    </section>
  );
};

export const AliquotasIssArrecadacao: React.FC<{ filtros: FiltrosArrecadacao }> = ({ filtros }) => {
  const [servico, setServico] = useState(SERVICO_INICIAL);
  const [conjunto, setConjunto] = useState(CONJUNTOS[0].id);
  const [situacao, setSituacao] = useState<SituacaoAliquota>('abaixo');
  const { dados, carregando } = useArrecadacao<AliquotasIss>('aliquotas', {
    ...filtros,
    servico,
    incluir_repetidas: String(conjunto === 'todas'),
  });
  if (!dados) return <SemResposta carregando={carregando} />;

  const { cidade, escolhido, resumo, servicos } = dados;
  const atual = servicos.find((s) => s.codigo === escolhido.codigo);
  const maior = Math.max(1, ...escolhido.por_aliquota.map((p) => p.cidades.length));
  const semCadastro = servicos.every((s) => s.aliquota === null);
  const daSituacao = servicos.filter((s) => s.situacao === situacao);

  return (
    <div className={`space-y-6 transition-opacity ${carregando ? 'opacity-50' : ''}`}>
      <section className={CARTAO}>
        <h2 className="text-base font-semibold text-slate-900">Alíquota de ISS por serviço</h2>
        <p className="mt-1 text-sm text-slate-700">
          É o percentual que cada cidade informou ao cadastro nacional da nota fiscal de serviços, em
          vigor em {dataBr(dados.data_do_cadastro)}. O cadastro não prova o que está na lei nem mostra
          isenções e regimes especiais, como o Simples. A lei federal fixa mínimo de 2% e máximo de
          5%, com poucas exceções.
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Selecao
            rotulo="Serviço"
            valor={servico}
            opcoes={servicos.map((s) => ({ id: s.codigo, nome: `${s.codigo} ${s.nome}` }))}
            onMudar={setServico}
          />
          <Selecao
            rotulo="Cidades na comparação"
            valor={conjunto}
            opcoes={CONJUNTOS}
            onMudar={setConjunto}
          />
        </div>
      </section>

      {atual && (
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">{atual.nome}</h2>
          <p className="mt-1 text-sm text-slate-700">
            {cidade.nome}: <strong>{percentual(atual.aliquota)}</strong>. Cidade do meio entre as outras cidades do grupo:{' '}
            <strong>{percentual(atual.mediana)}</strong>, com {atual.n} de {dados.N} cidades.
          </p>
          <ul className="mt-4 space-y-3">
            {escolhido.por_aliquota.map((p) => (
              <li key={p.aliquota} className="grid grid-cols-[3rem_1fr] gap-x-3 text-sm">
                <span className="font-semibold tabular-nums text-slate-900">
                  {percentual(p.aliquota)}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-3 rounded-r ${
                        p.aliquota === atual.aliquota ? 'bg-teal-700' : 'bg-slate-400'
                      }`}
                      style={{ width: `${(p.cidades.length / maior) * 70}%` }}
                      aria-hidden="true"
                    />
                    <span className="text-xs text-slate-600 whitespace-nowrap">
                      {p.cidades.length} {p.cidades.length === 1 ? 'cidade' : 'cidades'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {p.cidades.join(', ')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {escolhido.ausentes.length > 0 && (
            <details className="mt-4 text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-700">
                Cidades fora desta comparação ({escolhido.ausentes.length})
              </summary>
              <ul className="mt-2 space-y-1">
                {escolhido.ausentes.map((a) => (
                  <li key={a.cidade}>
                    {a.cidade}: {a.motivo.charAt(0).toLowerCase() + a.motivo.slice(1)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <EstadoEPais dados={dados} />
        </section>
      )}

      {semCadastro ? (
        <p className={`${CARTAO} text-sm text-slate-700`}>
          {cidade.nome} não tem alíquotas em vigor no cadastro nacional. Por isso não há comparação
          com as outras cidades.
        </p>
      ) : (
        <section className={CARTAO}>
          <h2 className="text-base font-semibold text-slate-900">
            {cidade.nome} nos {servicos.length} serviços da lista
          </h2>
          <div className="mt-3 overflow-x-auto coluna-fixa">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                  <th className="py-2 pr-3 text-left font-medium">Cidades na comparação</th>
                  <th className="py-2 px-2 font-medium">Abaixo</th>
                  <th className="py-2 px-2 font-medium">Na cidade do meio</th>
                  <th className="py-2 pl-2 font-medium">Acima</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                {CONJUNTOS.map((c) => (
                  <tr key={c.id} className={c.id === conjunto ? 'font-semibold text-slate-900' : ''}>
                    <th className="py-2 pr-3 text-left font-[inherit]">
                      {c.nome} ({resumo[c.id].cidades})
                    </th>
                    <td className="py-2 px-2">{resumo[c.id].abaixo}</td>
                    <td className="py-2 px-2">{resumo[c.id].igual}</td>
                    <td className="py-2 pl-2">{resumo[c.id].acima}</td>
                  </tr>
                ))}
                {dados.regioes.map((r) => (
                  <tr key={r.sigla}>
                    <th className="py-2 pr-3 text-left font-[inherit]">
                      {r.nome} ({inteiro(r.cidades)}
                      {conjunto === 'sem_repetidas' && ', sem as que repetem'})
                    </th>
                    <td className="py-2 px-2">{r.resumo.abaixo}</td>
                    <td className="py-2 px-2">{r.resumo.igual}</td>
                    <td className="py-2 pl-2">{r.resumo.acima}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-600 leading-relaxed">
            No Brasil, {inteiro(dados.regioes.find((r) => r.sigla === 'BR')?.repetidas ?? 0)} cidades
            repetem a mesma alíquota em quase todos os serviços, a maioria 5%. Escolha
            &ldquo;{CONJUNTOS[1].nome}&rdquo;, no alto da tela, para ver a comparação sem elas.
          </p>
          {dados.cidades_repetidas.length > 0 && (
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              O resultado depende das cidades que informaram a mesma alíquota em quase todos os
              serviços: {dados.cidades_repetidas.join(', ')}. Pode ser a lei da cidade ou um
              preenchimento padrão. Por isso as duas leituras aparecem juntas.
            </p>
          )}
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
                {s.nome} ({resumo[conjunto][s.id]})
              </button>
            ))}
          </div>
          <div className="mt-3 max-h-96 overflow-auto coluna-fixa">
            {daSituacao.length === 0 ? (
              <p className="text-sm text-slate-700">Nenhum serviço nesta situação.</p>
            ) : (
              <table className="w-full text-sm tabular-nums">
                <thead className="sticky top-0 bg-white">
                  <tr className="border-b border-slate-200 text-xs text-slate-500 text-right">
                    <th className="py-2 pr-3 text-left font-medium">Serviço</th>
                    <th className="py-2 px-2 font-medium">{cidade.nome}</th>
                    <th className="py-2 px-2 font-medium">Cidade do meio entre as outras</th>
                    <th className="py-2 pl-2 font-medium">Com dado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-right text-slate-700">
                  {daSituacao.map((s) => (
                    <tr key={s.codigo}>
                      <th className="py-2 pr-3 text-left font-normal text-slate-900">
                        <button
                          type="button"
                          onClick={() => setServico(s.codigo)}
                          className="text-left hover:underline"
                        >
                          {s.codigo} {s.nome}
                        </button>
                      </th>
                      <td className="py-2 px-2 font-semibold text-slate-900">
                        {percentual(s.aliquota)}
                      </td>
                      <td className="py-2 px-2">{percentual(s.mediana)}</td>
                      <td className="py-2 pl-2 whitespace-nowrap">
                        {s.n} de {dados.N}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-600 leading-relaxed">
            Cada serviço conta uma vez, seja grande ou pequeno: o cadastro não diz quanto cada um
            movimenta. Alíquota menor ou maior não é, por si, boa nem ruim, e não explica sozinha a
            diferença de receita.
          </p>
        </section>
      )}

      {!semCadastro && (
        <Protecao parte="a comparação com uma cidade escolhida">
          <DuasCidadesSecao filtros={filtros} />
        </Protecao>
      )}

      <Historico dados={dados} />
      <Protecao parte="o antes e depois das reduções do ISS">
        <ReducoesIssSecao filtros={filtros} />
      </Protecao>
      <ContaDeEquilibrio />
      <RodapeFontes fontes={dados.fontes}>
        Mostra só o ISS: não há cadastro nacional parecido para os outros impostos.
      </RodapeFontes>
    </div>
  );
};
