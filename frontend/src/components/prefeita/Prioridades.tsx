import React, { useState } from 'react';
import { decidirCobranca, useAcompanhamento } from '../../data/acompanhamentoStore';
import { formatarDia } from '../../data/cobrancasStore';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  anoImplantacao,
  useImplantacao,
} from '../../data/implantacaoStore';
import { mensagemDeErro } from '../../data/okrsLocalStore';
import type { Acompanhamento, CandidataPrioridade, LinhaResumo } from '../../services/metasApi';
import { FEITO, SITUACAO } from '../acompanhamento/textos';
import { ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';
import { comUnidade } from '../metas/CamposMeta';
import { CARTAO, LINK, SIGLA, TITULO } from './estilos';

const SELO = 'inline-block px-2.5 py-1 text-xs font-semibold rounded-md border text-center';

const Cabecalho: React.FC<{ titulo: string; subtitulo?: string; acao: string; aoClicar: () => void }> = ({
  titulo,
  subtitulo,
  acao,
  aoClicar,
}) => (
  <div>
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className={TITULO}>{titulo}</h2>
      <button type="button" onClick={aoClicar} className={LINK}>
        {acao}
      </button>
    </div>
    {subtitulo && <p className="mt-0.5 text-sm text-slate-600">{subtitulo}</p>}
  </div>
);

/** O número da cidade e o da cidade do meio, quando os dois são da mesma medida. */
function fraseDoTema({ indicador, nota }: CandidataPrioridade): string | null {
  if (indicador) {
    const numero = comUnidade(indicador.valor, indicador.unidade);
    const mediana = indicador.comparacao?.mediana;
    if (mediana != null) {
      return `${numero}, em ${indicador.ano}. Na cidade do meio, ${comUnidade(
        mediana,
        indicador.unidade === '%' ? '%' : null
      )}.`;
    }
    const posicaoDe = !indicador.comparacao && nota?.posicao != null ? nota.medidaMostrada : null;
    return `${numero}, em ${indicador.ano} (${indicador.nome.toLowerCase()}).${
      posicaoDe ? ` A posição é de outra medida: ${posicaoDe.toLowerCase()}.` : ''
    }`;
  }
  if (nota?.medido == null) return null;
  return `${comUnidade(nota.medido, nota.unidade)}${nota.ano ? `, em ${nota.ano}` : ''}.`;
}

const Sugerida: React.FC<{ tema: CandidataPrioridade }> = ({ tema }) => {
  const comparacao = tema.indicador?.comparacao;
  const posicao = comparacao?.posicao ?? tema.nota?.posicao ?? null;
  const total = comparacao?.total ?? tema.nota?.totalCidades ?? null;
  const frase = fraseDoTema(tema);
  return (
    <li className="py-3.5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-base font-semibold text-slate-900 leading-snug">
          {tema.nome} <span className={SIGLA}>{tema.pastaSigla}</span>
        </p>
        {frase && <p className="mt-0.5 text-sm text-slate-600 leading-relaxed">{frase}</p>}
      </div>
      <p className="shrink-0 w-16 text-center text-sm text-slate-600 tabular-nums">
        {posicao !== null && total !== null ? (
          <>
            <span className="block text-2xl font-bold text-slate-900">{posicao}º</span>
            de {total}
          </>
        ) : (
          'Sem posição'
        )}
      </p>
    </li>
  );
};

const Valor: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div className="tabular-nums">
    <dt className="text-xs text-slate-600">{rotulo}</dt>
    <dd className="text-sm font-semibold text-slate-900">{children}</dd>
  </div>
);

const Linha: React.FC<{ linha: LinhaResumo }> = ({ linha }) => {
  const valor = (v: number | null) => (v === null ? 'Sem dado' : comUnidade(v, linha.unidade));
  return (
    <li className="py-4 grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)_10rem] lg:items-center">
      <div>
        <p className="text-base font-semibold text-slate-900 leading-snug">
          {linha.nome} <span className={SIGLA}>{linha.pastaSigla}</span>
        </p>
        {linha.resultado && <p className="text-sm text-slate-600">{linha.resultado}</p>}
      </div>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Valor rotulo="Começou em">{valor(linha.partida)}</Valor>
        <Valor rotulo={linha.medidoEm ? `Agora, em ${formatarDia(linha.medidoEm)}` : 'Agora'}>
          {linha.medido === null ? 'Sem medição' : valor(linha.medido)}
        </Valor>
        <Valor rotulo="Alvo">{valor(linha.alvo)}</Valor>
        <Valor rotulo="Prazo">{linha.prazo ? formatarDia(linha.prazo) : 'Sem prazo'}</Valor>
      </dl>
      <div>
        <span className={`${SELO} ${SITUACAO[linha.situacao].cor}`}>
          {SITUACAO[linha.situacao].rotulo}
        </span>
        {linha.situacao === 'FORA_DO_RITMO' && (
          <p className="mt-1 text-xs text-slate-600">
            Andou {linha.andouPct}% do caminho em {linha.esperadoPct}% do prazo
          </p>
        )}
      </div>
    </li>
  );
};

const OQueAIaFez: React.FC<{ acompanhamento: Acompanhamento }> = ({ acompanhamento }) => {
  const { podeEditar } = useEstadoMetas();
  const [erro, setErro] = useState<string | null>(null);
  const feitos = acompanhamento.resumo?.feitos ?? [];
  const colegiado = acompanhamento.itens.filter((i) => i.fase === 'COLEGIADO');
  return (
    <>
      {colegiado.length > 0 && (
        <div className="border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">Para o colegiado</h3>
          <ul className="mt-1 space-y-1.5 text-sm text-slate-800">
            {colegiado.map((i) => (
              <li key={i.chave} className="flex flex-wrap items-center gap-3">
                <span>
                  <strong>{i.pastaSigla}</strong>, {i.assunto}
                </span>
                {podeEditar && (
                  <button
                    type="button"
                    onClick={() => {
                      setErro(null);
                      decidirCobranca(i.chave, 'VOLTAR').catch((falha) =>
                        setErro(mensagemDeErro(falha))
                      );
                    }}
                    className={LINK}
                  >
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
          <ErroAoSalvarMeta mensagem={erro} />
        </div>
      )}
      <details className="border-t border-slate-200 pt-4">
        <summary className="text-sm font-semibold text-teal-700 cursor-pointer">
          O que a IA fez desde o resumo anterior
        </summary>
        {feitos.length === 0 ? (
          <p className="mt-2 text-sm text-slate-700">Nada precisou de cobrança.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-slate-800">
            {feitos.map((f) => (
              <li key={`${f.chave}-${f.acao}-${f.em}`}>
                {formatarDia(f.em)}, <strong>{f.pastaSigla}</strong>, {f.nome}: {FEITO[f.acao]}.
              </li>
            ))}
          </ul>
        )}
      </details>
    </>
  );
};

/** Uma lista só: as sugeridas, as escolhidas ou, com o acompanhamento, as escolhidas e seu andamento. */
export const Prioridades: React.FC<{ onAbrir: () => void }> = ({ onAbrir }) => {
  const { implantacao, leitura } = useImplantacao();
  const acompanhamento = useAcompanhamento();
  const ano = anoImplantacao();

  if (acompanhamento?.resumo) {
    return (
      <section className={`${CARTAO} space-y-2`}>
        <Cabecalho
          titulo={`Suas prioridades de ${acompanhamento.ciclo}`}
          acao="Rever as escolhas"
          aoClicar={onAbrir}
        />
        <ul className="divide-y divide-slate-200 border-t border-slate-200">
          {acompanhamento.resumo.quadro.map((linha) => (
            <Linha key={linha.id} linha={linha} />
          ))}
        </ul>
        <OQueAIaFez acompanhamento={acompanhamento} />
      </section>
    );
  }

  if (!implantacao) {
    return (
      <section className={CARTAO}>
        <h2 className={TITULO}>Prioridades de {ano}</h2>
        <p role="status" className="mt-1 text-sm text-slate-600">
          {leitura === 'carregando'
            ? 'Buscando as prioridades. Isso pode levar até um minuto.'
            : 'O servidor não respondeu. Atualize a página em um minuto.'}
        </p>
      </section>
    );
  }

  const { prioridades, candidatas } = implantacao;
  if (prioridades.length > 0) {
    return (
      <section className={`${CARTAO} space-y-3`}>
        <Cabecalho titulo={`Suas prioridades de ${ano}`} acao="Rever as escolhas" aoClicar={onAbrir} />
        <ul className="divide-y divide-slate-200 border-t border-slate-200">
          {prioridades.map((p) => {
            const tema = candidatas.find((c) => c.id === p.id);
            return (
              <li key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-semibold text-slate-900">
                  {tema?.nome ?? p.id} <span className={SIGLA}>{tema?.pastaSigla}</span>
                </span>
                <span className={`${SELO} ${COR_SITUACAO[p.situacao]}`}>{ROTULO_SITUACAO[p.situacao]}</span>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  const sugeridas = candidatas.filter((c) => c.sugerida);
  return (
    <section className={`${CARTAO} space-y-3`}>
      <Cabecalho
        titulo="Prioridades sugeridas"
        subtitulo="Posição entre as cidades de 500 mil a 1 milhão de habitantes"
        acao="Ver todos os assuntos"
        aoClicar={onAbrir}
      />
      <ul className="divide-y divide-slate-200 border-t border-slate-200">
        {sugeridas.map((tema) => (
          <Sugerida key={tema.id} tema={tema} />
        ))}
      </ul>
    </section>
  );
};
