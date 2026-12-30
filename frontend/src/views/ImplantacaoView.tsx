import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  avancarImplantacao,
  salvarImplantacao,
  sincronizarImplantacao,
  useImplantacao,
} from '../data/implantacaoStore';
import { mensagemDeErro } from '../data/okrsLocalStore';
import { formatarDia } from '../data/cobrancasStore';
import type {
  CasoConsulta,
  ResumoPrefeita,
} from '../services/metasApi';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../components/metas/AcessoMetas';
import { PassoMetas } from '../components/implantacao/PassoMetas';
import { PassoPrioridades } from '../components/implantacao/PassoPrioridades';
import { CARTAO, PRINCIPAL, SECUNDARIO, type PassoProps } from '../components/implantacao/comum';

const PASSOS = ['O que importa', 'Metas', 'Regras de cobrança'] as const;

const CASOS: ReadonlyArray<{ id: CasoConsulta; titulo: string; motivo: string }> = [
  {
    id: 'JUSTICA',
    titulo: 'Justiça, Ministério Público ou Tribunal de Contas',
    motivo: 'O que for escrito pode virar documento de processo.',
  },
  {
    id: 'IMPRENSA',
    titulo: 'Assunto que está na imprensa',
    motivo: 'A cobrança pode ser lida como posição pública.',
  },
  {
    id: 'PESSOA',
    titulo: 'Cobrança sobre uma pessoa',
    motivo: 'A IA cobra metas e Pastas, e não avalia servidores.',
  },
  {
    id: 'TERCEIRA_COBRANCA',
    titulo: 'Terceira cobrança sobre o mesmo assunto',
    motivo: 'Quando duas não resolveram, a conversa é entre pessoas.',
  },
  {
    id: 'ENTRE_PASTAS',
    titulo: 'Problema entre duas Pastas',
    motivo: 'Só você pode dizer de quem é a responsabilidade.',
  },
  {
    id: 'PRIMEIRA_COBRANCA',
    titulo: 'Primeira cobrança de cada Pasta',
    motivo: 'Opcional: serve para conferir o tom no começo.',
  },
];

const QUANDO_AGE: ReadonlyArray<[string, string, string]> = [
  [
    'A medição do mês não veio',
    'Cobra no dia seguinte, com 3 dias úteis para responder',
    'Depois de duas cobranças sem resposta',
  ],
  [
    'A meta está fora do ritmo',
    'Pergunta a causa e o plano, com 5 dias úteis para responder',
    'No resumo, com a resposta',
  ],
  [
    'O prazo venceu',
    'Cobra no mesmo dia, com 5 dias úteis para responder',
    'No resumo, com a resposta',
  ],
  [
    'A resposta veio sem número ou prova',
    'Pede um complemento, uma vez, e mostra à Pasta o que faltou',
    'Se o complemento também não resolver',
  ],
];

const PassoRegras: React.FC<PassoProps> = ({ dados, ocupado, podeEditar, executar, irPara }) => {
  const [casos, setCasos] = useState<CasoConsulta[]>(dados.consultarAntes);
  const [resumo, setResumo] = useState<ResumoPrefeita>(dados.resumo);
  const [salvas, setSalvas] = useState(false);
  const confirmadas = dados.prioridades.filter((p) => p.situacao === 'CONFIRMADA').length;
  const pendentes = dados.prioridades.length - confirmadas;

  const concluir = async () => {
    const mudou = resumo !== dados.resumo || [...casos].sort().join() !== [...dados.consultarAntes].sort().join();
    const gravou = await executar(async () => {
      if (mudou || dados.versao === null) await salvarImplantacao({ consultarAntes: casos, resumo });
      if (!dados.ativadaEm && confirmadas > 0) await avancarImplantacao('ativar');
    });
    setSalvas(gravou);
  };

  return (
    <>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Quando a IA age sozinha</h2>
        <div className={`${CARTAO} overflow-x-auto`}>
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-5 py-3 font-semibold">O que aconteceu</th>
                <th scope="col" className="px-5 py-3 font-semibold">O que a IA faz</th>
                <th scope="col" className="px-5 py-3 font-semibold">Quando chega a mim</th>
              </tr>
            </thead>
            <tbody>
              {QUANDO_AGE.map(([evento, acao, chega]) => (
                <tr key={evento} className="border-t border-slate-200 align-top">
                  <th scope="row" className="px-5 py-3.5 font-semibold text-slate-900">{evento}</th>
                  <td className="px-5 py-3.5 text-slate-700">{acao}</td>
                  <td className="px-5 py-3.5 text-slate-700">{chega}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <fieldset className={`${CARTAO} lg:col-span-3 px-5 pb-3`}>
          <legend className="float-left w-full pt-5 text-lg font-semibold text-slate-900">
            Antes de enviar, a IA fala comigo
          </legend>
          <p className="clear-both pb-3 text-sm text-slate-600">
            A IA deixa a cobrança pronta e espera o meu sim.
          </p>
          {CASOS.map((caso) => (
            <label
              key={caso.id}
              className="flex gap-3 py-3 border-t border-slate-200 text-sm cursor-pointer"
            >
              <input
                type="checkbox"
                checked={casos.includes(caso.id)}
                disabled={!podeEditar}
                onChange={() => {
                  setSalvas(false);
                  setCasos((antes) =>
                    antes.includes(caso.id)
                      ? antes.filter((x) => x !== caso.id)
                      : [...antes, caso.id]
                  );
                }}
                className="mt-0.5 w-5 h-5 shrink-0 accent-teal-700"
              />
              <span>
                <span className="block font-semibold text-slate-900">{caso.titulo}</span>
                <span className="block text-slate-600">{caso.motivo}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="lg:col-span-2 space-y-4">
          <section className={`${CARTAO} p-5 space-y-3`}>
            <h2 className="text-lg font-semibold text-slate-900">Como a Pasta recebe</h2>
            <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-4 space-y-2 text-sm text-slate-800">
              <p className="font-semibold text-teal-900">IA do CitInsight, em nome da prefeita</p>
              <p>A medição do mês não chegou. Pode enviar em até 3 dias úteis?</p>
              <p className="text-xs text-slate-600">
                Mensagem escrita e enviada por inteligência artificial, pelas regras que a prefeita
                aprovou.
              </p>
            </div>
            <p className="text-sm text-slate-600">
              Este aviso vai em toda cobrança e não pode ser desligado.
            </p>
          </section>
          <section className={`${CARTAO} p-5 space-y-3`}>
            <h2 className="text-lg font-semibold text-slate-900">Meu resumo</h2>
            <label className="block space-y-1.5 text-sm font-semibold text-slate-900">
              Quando
              <select
                value={resumo}
                disabled={!podeEditar}
                onChange={(e) => {
                  setSalvas(false);
                  setResumo(e.target.value as ResumoPrefeita);
                }}
                className="block w-full min-h-11 px-3 font-normal bg-white border border-slate-300 rounded-lg"
              >
                <option value="SEGUNDA">Toda segunda, às 8h</option>
                <option value="DIAS_UTEIS">Todo dia útil, às 8h</option>
              </select>
            </label>
          </section>
        </div>
      </div>

      <p className="text-sm text-slate-700">
        <strong>A IA nunca decide:</strong> mudar alvo, prazo ou forma de medir, nem encerrar uma
        meta que não foi cumprida.
      </p>
      <p className="text-sm text-slate-700">
        A IA envia só em dia útil. A meta sai do ritmo quando o avanço fica mais de 10 pontos atrás do
        prazo que já passou. Se você escrever em uma cobrança, a IA para de enviar nela e só confere as
        respostas.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
        <button type="button" onClick={() => irPara(1)} className={SECUNDARIO}>
          Voltar
        </button>
        <div className="flex flex-wrap items-center gap-4">
          <span role="status" className="text-sm text-slate-700">
            {dados.ativadaEm
              ? `${salvas ? 'Salvo. ' : ''}Acompanhamento ativo desde ${formatarDia(dados.ativadaEm)}.`
              : confirmadas === 0
                ? `${salvas ? 'Regras salvas. ' : ''}Para ativar, falta uma Pasta confirmar a meta.`
                : pendentes > 0
                  ? `${confirmadas} de ${dados.prioridades.length} metas confirmadas. As outras seguem pendentes.`
                  : 'Todas as metas foram confirmadas.'}
          </span>
          <button
            type="button"
            disabled={ocupado || !podeEditar}
            onClick={() => void concluir()}
            className={PRINCIPAL}
          >
            {ocupado
              ? 'Salvando…'
              : dados.ativadaEm || confirmadas === 0
                ? 'Salvar as regras'
                : 'Ativar o acompanhamento'}
          </button>
        </div>
      </div>
    </>
  );
};

const TEXTOS = [
  {
    parte: 'Seleção de Prioridades',
    titulo: 'Escolha até 5 prioridades',
    apoio: 'Primeiro os fatos. A IA só sugere quando você pedir, e a escolha é sua.',
  },
  {
    parte: 'Metas',
    titulo: 'Definição de Metas',
    apoio:
      'Uma meta diz de onde partimos, aonde queremos chegar e até quando. A Pasta confirma antes de ela valer.',
  },
  {
    parte: 'Regras de cobrança',
    titulo: 'Como a IA deve cobrar por você?',
    apoio: 'A IA cobra em seu nome e sempre se identifica.',
  },
];

/** Implantação do ano, em três passos. A prefeita passa por aqui uma vez e pode rever quando quiser. */
export const ImplantacaoView: React.FC<{ onVoltar: () => void }> = ({ onVoltar }) => {
  const { implantacao, leitura } = useImplantacao();
  const { podeEditar } = useEstadoMetas();
  const [passo, setPasso] = useState(0);
  const [aberta, setAberta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [passo]);

  const executar = async (acao: () => Promise<void>): Promise<boolean> => {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
      return true;
    } catch (falha) {
      setErro(mensagemDeErro(falha));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const voltar = (
    <button
      type="button"
      onClick={onVoltar}
      className="inline-flex items-center gap-2 min-h-11 text-sm font-semibold text-teal-800 hover:underline"
    >
      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
      Visão da Prefeita
    </button>
  );

  if (!implantacao) {
    return (
      <div className="space-y-4">
        {voltar}
        <h1 className="text-3xl font-extrabold text-marinho">Prioridades do ano</h1>
        <p role="status" className="text-sm text-slate-700">
          {leitura === 'indisponivel'
            ? 'Não foi possível ler a implantação. '
            : 'Lendo a implantação…'}
          {leitura === 'indisponivel' && (
            <button
              type="button"
              onClick={() => void sincronizarImplantacao()}
              className="font-semibold text-teal-800 hover:underline"
            >
              Tentar de novo
            </button>
          )}
        </p>
        {!podeEditar && <AcessoMetas />}
      </div>
    );
  }

  // Com pedido de ajuste da Pasta, o que falta fazer está nas metas. Só na abertura, para não mudar o passo depois.
  if (!aberta) {
    setAberta(true);
    if (implantacao.prioridades.some((p) => p.situacao === 'AJUSTE')) setPasso(1);
  }

  const irPara = (novo: number) => {
    setErro(null);
    setPasso(novo);
  };
  const props: PassoProps = { dados: implantacao, ocupado, podeEditar, executar, irPara };

  return (
    <div className="space-y-6">
      {voltar}
      <nav aria-label="Passos da implantação" className="flex flex-wrap gap-x-7 gap-y-1">
        {PASSOS.map((nome, idx) => (
          <button
            key={nome}
            type="button"
            aria-current={idx === passo ? 'step' : undefined}
            // Sem prioridades gravadas, ainda não há metas nem o que ativar.
            disabled={idx > 0 && implantacao.prioridades.length === 0}
            onClick={() => irPara(idx)}
            className={`inline-flex items-center gap-2.5 min-h-11 text-sm rounded disabled:cursor-not-allowed ${
              idx === passo ? 'font-semibold text-slate-900' : 'text-slate-600 enabled:hover:text-teal-800'
            }`}
          >
            <span
              className={`flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold ${
                idx <= passo ? 'bg-teal-700 text-white' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {idx + 1}
            </span>
            {nome}
          </button>
        ))}
      </nav>
      <header className="max-w-3xl">
        <p className="text-sm font-bold text-petroleo">
          {TEXTOS[passo].parte} · {implantacao.ciclo}
        </p>
        <h1 className="text-3xl font-extrabold text-marinho">{TEXTOS[passo].titulo}</h1>
        <p className="mt-1 text-base text-slate-600">{TEXTOS[passo].apoio}</p>
      </header>
      {!podeEditar && <AcessoMetas />}
      {passo === 0 && <PassoPrioridades {...props} />}
      {passo === 1 && <PassoMetas {...props} />}
      {passo === 2 && <PassoRegras {...props} />}
      <ErroAoSalvarMeta mensagem={erro} />
    </div>
  );
};
