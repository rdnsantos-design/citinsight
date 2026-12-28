import React, { useState } from 'react';
import { formatarDia } from '../../data/cobrancasStore';
import { gravar, mensagemDeErro } from '../../data/okrsLocalStore';
import {
  ACHADO_REGISTRADO_EVENT,
  type CasoArrecadacao,
  type ConclusaoAchado,
} from '../../services/arrecadacaoApi';
import { registrarAchadoApi } from '../../services/metasApi';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../metas/AcessoMetas';

const CONCLUSOES: Record<ConclusaoAchado, { nome: string; explica: string }> = {
  continua: {
    nome: 'Ainda não dá para concluir',
    explica: 'O caso continua aberto, com o que vocês já sabem.',
  },
  causa_confirmada: {
    nome: 'Achamos a causa',
    explica: 'Alguém conferiu em Joinville, e há como provar.',
  },
  descartado: {
    nome: 'Não é um problema',
    explica: 'A diferença tem outra explicação. O caso sai da frente e pode voltar.',
  },
};

const CAMPO =
  'mt-1 w-full px-3 py-2 text-sm font-normal text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700';

/** Gerado ao abrir: enviar de novo depois de uma queda de conexão não duplica. */
const novoId = () => `ach-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const Formulario: React.FC<{ caso: CasoArrecadacao; onFechar: () => void }> = ({
  caso,
  onFechar,
}) => {
  const { podeEditar } = useEstadoMetas();
  const [id] = useState(novoId);
  const [conclusao, setConclusao] = useState<ConclusaoAchado>('continua');
  const [campos, setCampos] = useState({
    texto: '',
    fonte: '',
    conferidoPor: '',
    mecanismo: '',
    proximoPasso: '',
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const campo = (nome: keyof typeof campos) => ({
    value: campos[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setCampos((antes) => ({ ...antes, [nome]: e.target.value })),
    className: CAMPO,
  });
  const confirmada = conclusao === 'causa_confirmada';

  const enviar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      await gravar((codigo) =>
        registrarAchadoApi(
          caso.id,
          id,
          {
            conclusao,
            texto: campos.texto.trim(),
            fonte: campos.fonte.trim(),
            // Só vai o que está na tela para a conclusão escolhida.
            conferidoPor: campos.conferidoPor.trim() || null,
            mecanismo: (confirmada && campos.mecanismo.trim()) || null,
            proximoPasso: (conclusao !== 'descartado' && campos.proximoPasso.trim()) || null,
          },
          codigo
        )
      );
      window.dispatchEvent(new Event(ACHADO_REGISTRADO_EVENT));
      onFechar();
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      setEnviando(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void enviar(e)}
      className="mt-3 space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-slate-900"
    >
      <label className="block">
        O que vocês descobriram?
        <textarea required rows={3} maxLength={2000} {...campo('texto')} />
        <span className="mt-1 block text-xs font-normal text-slate-600">
          Não escreva nome de contribuinte nem de servidor.
        </span>
      </label>
      <label className="block">
        De onde veio a informação?
        <input
          required
          maxLength={500}
          placeholder="Documento, sistema ou amostra, com a data"
          {...campo('fonte')}
        />
      </label>
      <fieldset>
        <legend>E o caso, como fica?</legend>
        <div className="mt-1.5 space-y-2">
          {(Object.keys(CONCLUSOES) as ConclusaoAchado[]).map((opcao) => (
            <label key={opcao} className="flex items-start gap-2.5 font-normal">
              <input
                type="radio"
                name={`conclusao-${caso.id}`}
                checked={conclusao === opcao}
                onChange={() => setConclusao(opcao)}
                className="mt-1 accent-teal-700"
              />
              <span>
                <strong className="font-medium">{CONCLUSOES[opcao].nome}.</strong>{' '}
                <span className="text-slate-600">{CONCLUSOES[opcao].explica}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block">
        Quem conferiu?{conclusao === 'continua' && ' (opcional)'}
        <input
          required={conclusao !== 'continua'}
          maxLength={200}
          placeholder="Cargo ou área"
          {...campo('conferidoPor')}
        />
      </label>
      {confirmada && (
        <label className="block">
          Como essa causa faz a cidade arrecadar menos?
          <textarea required rows={2} maxLength={1000} {...campo('mecanismo')} />
        </label>
      )}
      {conclusao !== 'descartado' && (
        <label className="block">
          Próximo passo{!confirmada && ' (opcional)'}
          <textarea required={confirmada} rows={2} maxLength={1000} {...campo('proximoPasso')} />
          {!confirmada && (
            <span className="mt-1 block text-xs font-normal text-slate-600">
              Em branco, continua o que já está no caso.
            </span>
          )}
        </label>
      )}
      {!podeEditar && <AcessoMetas />}
      <ErroAoSalvarMeta mensagem={erro} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={enviando || !podeEditar}
          className="px-3.5 py-2 font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {enviando ? 'Gravando...' : 'Gravar no caso'}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
        <span className="text-xs font-normal text-slate-600">
          O registro não se apaga. Para corrigir, registre de novo.
        </span>
      </div>
    </form>
  );
};

/** O caminho de volta: o que a equipe achou muda o caso, a tela da prefeita e a resposta da IA. */
export const AchadosDoCaso: React.FC<{ caso: CasoArrecadacao; ocultos: boolean }> = ({
  caso,
  ocultos,
}) => {
  const [aberto, setAberto] = useState(false);
  const { achados } = caso;
  // Servidor publicado anterior a esta tela.
  if (!achados) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-slate-900">O que a equipe descobriu</h4>
      {achados.length === 0 && (
        <p className="mt-1 text-sm text-slate-600">
          {ocultos
            ? 'Há registros da equipe em Arrecadação. Para ler, informe o código em Metas e Projetos.'
            : 'Nada registrado ainda.'}
        </p>
      )}
      <ol className="mt-2 space-y-3">
        {achados.map((a) => (
          <li key={a.id} className="border-l-2 border-teal-600 pl-3 text-sm leading-relaxed">
            <p className="text-xs text-slate-600">
              {formatarDia(a.registrado_em)} · {CONCLUSOES[a.conclusao].nome}
            </p>
            <p className="mt-0.5 text-slate-900 whitespace-pre-line">{a.texto}</p>
            {a.mecanismo && (
              <p className="mt-0.5 text-slate-700">Como reduz a arrecadação: {a.mecanismo}</p>
            )}
            <p className="mt-0.5 text-xs text-slate-600">
              Fonte: {a.fonte}
              {a.conferido_por && `. Conferido por: ${a.conferido_por}`}
            </p>
          </li>
        ))}
      </ol>
      {aberto ? (
        <Formulario caso={caso} onFechar={() => setAberto(false)} />
      ) : (
        !ocultos && (
          <button
            type="button"
            onClick={() => setAberto(true)}
            className="mt-3 px-3.5 py-2 text-sm font-semibold rounded-lg border border-teal-700 bg-white text-teal-800 hover:bg-teal-50"
          >
            {caso.situacao === 'descartado' ? 'Reabrir com informação nova' : 'Registrar o que descobrimos'}
          </button>
        )
      )}
    </div>
  );
};
