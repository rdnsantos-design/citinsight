import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  COR_SITUACAO,
  ROTULO_SITUACAO,
  avancarImplantacao,
  mudarPrioridade,
  salvarImplantacao,
  sincronizarImplantacao,
  useImplantacao,
} from '../data/implantacaoStore';
import { carregarOkrs, mensagemDeErro } from '../data/okrsLocalStore';
import { formatarDia } from '../data/cobrancasStore';
import type {
  CandidataPrioridade,
  CasoConsulta,
  Implantacao,
  NotaPrioridade,
  PrioridadeImplantacao,
  ResumoPrefeita,
} from '../services/metasApi';
import { TermosMetaResumo } from '../components/implantacao/TermosMetaResumo';
import { CLASSE_CAMPO } from '../components/cobrancas/FormularioCobranca';
import { AcessoMetas, ErroAoSalvarMeta, useEstadoMetas } from '../components/metas/AcessoMetas';
import { comUnidade } from '../components/metas/CamposMeta';
import { AcoesCongeladas, SeloDesatualizado } from '../components/dados/DadoDesatualizado';
import { FormularioMeta } from '../components/metas/FormularioMeta';

const PASSOS = ['O que importa', 'Metas', 'Regras de cobrança'] as const;
const PRINCIPAL =
  'inline-flex items-center justify-center min-h-11 px-5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
const SECUNDARIO =
  'inline-flex items-center justify-center min-h-11 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700';
const CARTAO = 'bg-white border border-slate-200 rounded-xl';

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

/** Número de partida do tema: o da biblioteca da Pasta ou, sem ele, o do ranking. */
function numeroDoTema({ indicador, nota, avisos }: CandidataPrioridade): { valor: string; ano: string } | null {
  if (indicador) return { valor: comUnidade(indicador.valor, indicador.unidade), ano: indicador.ano };
  // A queda traz a medição mais nova; a nota pode ter sido feita com a edição anterior do índice.
  const queda = avisos?.queda;
  if (queda) return { valor: comUnidade(queda.para, queda.unidade), ano: queda.ano };
  if (nota?.medido == null) return null;
  return { valor: comUnidade(nota.medido, nota.unidade), ano: nota.ano ?? 'ano não informado' };
}

const EXPLICACAO_CLASSE: Record<NonNullable<NotaPrioridade['classe']>, string> = {
  Básico: 'básico, a falta revolta',
  Desempenho: 'quanto melhor, mais satisfação',
  Encantamento: 'um extra, que não faz falta',
  Interno: 'interno, o cidadão percebe só o resultado',
};

const formatarNota = (valor: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const MotivosDaNota: React.FC<{ nota: NotaPrioridade; nome: string }> = ({ nota, nome: tema }) => {
  const medida =
    nota.medidaMostrada && nota.medidaMostrada.toLowerCase() !== tema.toLowerCase()
      ? `, em ${nota.medidaMostrada}`
      : '';
  const partes: Array<[string, number | null, string]> = [
    [
      'Distância das outras cidades',
      nota.distancia,
      nota.posicao !== null && nota.totalCidades !== null
        ? `${nota.posicao}º entre ${nota.totalCidades} do mesmo porte${medida}`
        : 'sem comparação',
    ],
    [
      'Importância para o cidadão',
      nota.importancia,
      nota.classe
        ? `${EXPLICACAO_CLASSE[nota.classe]}. ${nota.justificativaClasse ?? ''}${nota.confiancaClasse === 'Baixa' ? ' Classificação pouco segura' : ''}`
        : 'sem classificação',
    ],
    ['Peso nos índices', nota.peso, nota.peso === null ? 'sem dado' : 'o assunto de maior peso vale 100'],
  ];
  return (
    <span className="block space-y-1">
      {partes.map(([nome, valor, detalhe]) => (
        <span key={nome} className="block">
          <strong className="font-semibold text-slate-900">
            {nome}: {valor === null ? 'falta' : Math.round(valor)}
          </strong>{' '}
          ({detalhe.trim().replace(/\.$/, '')})
        </span>
      ))}
    </span>
  );
};

const temAviso = ({ avisos }: CandidataPrioridade) =>
  Boolean(avisos?.queda || avisos?.metaNaoCumprida);

const SELO_AVISO =
  'px-2 py-0.5 text-xs font-semibold rounded border border-amber-200 bg-amber-50 text-amber-900';

const DetalheAvisos: React.FC<{ tema: CandidataPrioridade }> = ({ tema: { avisos, indicador } }) => {
  const queda = avisos?.queda;
  const meta = avisos?.metaNaoCumprida;
  return (
    <>
      {queda && (
        <span className="block text-amber-900">
          <strong className="font-semibold">Piorou:</strong> de {comUnidade(queda.de, queda.unidade)} (
          {queda.anoAntes}) para {comUnidade(queda.para, queda.unidade)} ({queda.ano}), e foi do{' '}
          {queda.lugarAntes}º para o {queda.lugar}º lugar entre as {queda.totalCidades} cidades com dado nos
          dois anos.
        </span>
      )}
      {meta && indicador && (
        <span className="block text-amber-900">
          <strong className="font-semibold">Meta não cumprida:</strong> {meta.texto}:{' '}
          {comUnidade(meta.valor, indicador.unidade)}. Joinville tem{' '}
          {comUnidade(indicador.valor, indicador.unidade)}.
        </span>
      )}
    </>
  );
};

const Tema: React.FC<{ tema: CandidataPrioridade; marcada: boolean; onMudar: () => void }> = ({
  tema,
  marcada,
  onMudar,
}) => {
  const { nota } = tema;
  const numero = numeroDoTema(tema);
  // Dado desatualizado não vira prioridade nova; a que já estava escolhida pode ser desmarcada.
  const travado = tema.congelado && !marcada;
  return (
    <label
      className={`flex flex-wrap gap-x-6 gap-y-3 px-5 py-5 border-t border-slate-200 ${
        travado ? 'bg-slate-50/70' : 'cursor-pointer hover:bg-slate-50/70'
      }`}
    >
      <input
        type="checkbox"
        checked={marcada}
        disabled={travado}
        onChange={onMudar}
        className="mt-0.5 w-5 h-5 shrink-0 accent-teal-700"
      />
      <span className="flex-1 basis-48 min-w-0 space-y-1">
        <span className="block font-mono text-xs font-bold text-teal-800">{tema.pastaSigla}</span>
        <span className="block text-base font-semibold leading-snug text-slate-900">
          {tema.nome}
        </span>
        <span className="block text-sm text-slate-600">
          {numero ? `Hoje: ${numero.valor} (${numero.ano})` : 'Ainda não há número de Joinville'}
        </span>
        <span className="flex flex-wrap gap-1.5">
          <SeloDesatualizado chave={tema.id} />
          <AcoesCongeladas chave={tema.id} />
          {tema.avisos?.queda && <span className={SELO_AVISO}>Piorou</span>}
          {tema.avisos?.metaNaoCumprida && <span className={SELO_AVISO}>Meta não cumprida</span>}
        </span>
      </span>
      <span className="flex-1 basis-28 min-w-0">
        <span className="block text-lg font-bold leading-tight text-slate-900 tabular-nums">
          {nota?.valor != null ? `Nota ${formatarNota(nota.valor)}` : 'Sem nota'}
        </span>
        {nota?.valor != null && nota.parcial && (
          <span className="inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded border border-amber-200 bg-amber-50 text-amber-900">
            Nota parcial
          </span>
        )}
        {nota && !!nota.falta?.length && (
          <span className="block mt-1 text-xs text-slate-600">Falta: {nota.falta.join('; ')}</span>
        )}
      </span>
      <span className="flex-[2] basis-80 min-w-0 space-y-1.5 text-sm text-slate-700">
        {nota && <MotivosDaNota nota={nota} nome={tema.nome} />}
        <DetalheAvisos tema={tema} />
        {tema.motivo && <span className="block">{tema.motivo}</span>}
        {nota?.observacao && <span className="block">{nota.observacao}</span>}
        {nota?.quaseAtendido && (
          <span className="block font-semibold text-slate-900">
            Quase todos já são atendidos: é um tema para manter.
          </span>
        )}
        {nota?.antiga && (
          <span className="block font-semibold text-amber-900">
            {tema.avisos?.queda
              ? `A nota e a posição acima ainda usam o número de ${nota.ano}.`
              : `Número antigo (${nota.ano}): confira antes de escolher.`}
          </span>
        )}
        {nota && !nota.municipal && (
          <span className="block font-semibold text-amber-900">
            A Prefeitura não controla este resultado.
          </span>
        )}
        {nota?.municipal && nota.competencia === 'Compartilhada' && (
          <span className="block">O resultado depende também de outros órgãos.</span>
        )}
        <span className="block text-xs text-slate-500">Fonte: {tema.fonte}</span>
      </span>
    </label>
  );
};

interface PassoProps {
  dados: Implantacao;
  ocupado: boolean;
  podeEditar: boolean;
  /** Roda a gravação, mostra o erro se houver e diz se deu certo. */
  executar: (acao: () => Promise<void>) => Promise<boolean>;
  irPara: (passo: number) => void;
}

const PassoPrioridades: React.FC<PassoProps> = ({ dados, ocupado, podeEditar, executar, irPara }) => {
  const comecou = dados.versao !== null;
  const [marcadas, setMarcadas] = useState<string[]>(() =>
    comecou
      ? dados.prioridades.map((p) => p.id)
      : dados.candidatas.filter((c) => c.sugerida).map((c) => c.id)
  );
  const alternar = (id: string) =>
    setMarcadas((antes) => (antes.includes(id) ? antes.filter((x) => x !== id) : [...antes, id]));

  const [pasta, setPasta] = useState('');
  const [soAvisos, setSoAvisos] = useState(false);
  // O que já foi escolhido fica à vista, e não perdido no meio da lista longa.
  const [escolhidasAntes] = useState(marcadas);
  const sugeridas = dados.candidatas.filter((c) => c.sugerida);
  const jaEscolhidas = dados.candidatas.filter((c) => !c.sugerida && escolhidasAntes.includes(c.id));
  const outras = dados.candidatas.filter((c) => !c.sugerida && !escolhidasAntes.includes(c.id));
  const pastas = [...new Set(outras.map((c) => c.pastaSigla))].sort();
  const visiveis = outras.filter(
    (c) => (!pasta || c.pastaSigla === pasta) && (!soAvisos || temAviso(c))
  );
  const comAviso = outras.filter(temAviso).length;
  const pesos = dados.pesosNota;
  const retiradas = dados.prioridades.filter((p) => p.resposta && !marcadas.includes(p.id));

  const continuar = async () => {
    const gravou = await executar(() =>
      salvarImplantacao({
        prioridades: marcadas.map((id) => {
          const antes = dados.prioridades.find((p) => p.id === id);
          if (antes) return { id, metaId: antes.metaId, medicao: antes.medicao };
          const tema = dados.candidatas.find((c) => c.id === id);
          // Aproveita a meta que a Pasta já tem para este indicador.
          const meta = carregarOkrs().find(
            (o) => o.versao && o.indicadorEstrategicoId === id && o.pastaSigla === tema?.pastaSigla
          );
          return { id, metaId: meta?.id ?? null, medicao: tema?.medicao ?? null };
        }),
      })
    );
    if (gravou) irPara(1);
  };

  return (
    <>
      <section aria-label="Prioridades propostas" className={`${CARTAO} overflow-hidden`}>
        <div className="px-5 py-3 bg-slate-50 space-y-1">
          <p className="text-sm font-semibold text-slate-900">
            {sugeridas.length} sugeridas: as maiores notas, uma por Pasta, só do que a Prefeitura pode mudar e já tem número atual e forma de medir. Marque ou desmarque como quiser.
          </p>
          {pesos && (
            <p className="text-sm text-slate-600">
              A nota vai de 0 a 100: {pesos.distancia}% distância das outras cidades,{' '}
              {pesos.importancia}% importância para o cidadão e {pesos.peso}% peso nos índices. A
              importância é uma hipótese, até haver pesquisa com os cidadãos.
            </p>
          )}
        </div>
        {[...jaEscolhidas, ...sugeridas].map((c) => (
          <Tema key={c.id} tema={c} marcada={marcadas.includes(c.id)} onMudar={() => alternar(c.id)} />
        ))}
        {outras.length > 0 && (
          <details>
            <summary className="px-5 py-4 border-t border-slate-200 text-sm font-semibold text-teal-800 cursor-pointer">
              Ver os outros {outras.length} temas, da maior nota para a menor
              {comAviso > 0 && ` (${comAviso} com aviso de piora ou de meta não cumprida)`}
            </summary>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 border-t border-slate-200 text-sm font-semibold text-slate-900">
              <label className="flex flex-wrap items-center gap-3">
                Mostrar
                <select
                  value={pasta}
                  onChange={(e) => setPasta(e.target.value)}
                  className="min-h-11 px-3 font-normal bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Todas as Pastas</option>
                  {pastas.map((sigla) => (
                    <option key={sigla}>{sigla}</option>
                  ))}
                </select>
              </label>
              {comAviso > 0 && (
                <label className="flex items-center gap-2 min-h-11">
                  <input
                    type="checkbox"
                    checked={soAvisos}
                    onChange={(e) => setSoAvisos(e.target.checked)}
                    className="w-5 h-5 accent-teal-700"
                  />
                  Só os que têm aviso
                </label>
              )}
              <p className="basis-full font-normal text-slate-600">
                Os avisos não mudam a nota. “Piorou” aparece quando o número piorou e a
                cidade perdeu 3 ou mais lugares. Tema sem ano anterior para comparar não recebe esse aviso.
              </p>
            </div>
            {visiveis.length === 0 && (
              <p className="px-5 py-4 border-t border-slate-200 text-sm text-slate-600">
                Nenhum tema com esses filtros.
              </p>
            )}
            {visiveis.map((c) => (
              <Tema key={c.id} tema={c} marcada={marcadas.includes(c.id)} onMudar={() => alternar(c.id)} />
            ))}
          </details>
        )}
      </section>
      {retiradas.length > 0 && (
        <p role="status" className="text-sm text-amber-900">
          Ao continuar, a resposta da Pasta sobre o que você desmarcou é apagada. A meta continua
          em Metas e Projetos.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
        <span aria-live="polite" className="text-sm font-semibold text-slate-900">
          {marcadas.length === 0
            ? 'Escolha pelo menos uma prioridade'
            : marcadas.length === 1
              ? '1 prioridade escolhida'
              : `${marcadas.length} prioridades escolhidas`}
        </span>
        <button
          type="button"
          disabled={marcadas.length === 0 || ocupado || !podeEditar}
          onClick={() => void continuar()}
          className={PRINCIPAL}
        >
          {ocupado ? 'Salvando…' : 'Continuar para as metas'}
        </button>
      </div>
    </>
  );
};

const CartaoMeta: React.FC<
  Pick<PassoProps, 'ocupado' | 'podeEditar' | 'executar'> & {
    prioridade: PrioridadeImplantacao;
    tema: CandidataPrioridade;
    ciclo: string;
  }
> = ({ prioridade, tema, ciclo, ocupado, podeEditar, executar }) => {
  const [aberto, setAberto] = useState(false);
  const [medicao, setMedicao] = useState(prioridade.medicao ?? '');
  const { indicador } = tema;
  const numero = numeroDoTema(tema);
  const { termos, termosEnviados, situacao, resposta } = prioridade;
  const meta = carregarOkrs().find((o) => o.id === prioridade.metaId);

  const guardarMedicao = () => {
    const nova = medicao.trim() || null;
    if (nova !== prioridade.medicao) {
      void executar(() => mudarPrioridade(prioridade.id, { medicao: nova }));
    }
  };

  return (
    <article className={`${CARTAO} p-5 grid gap-6 md:grid-cols-2`}>
      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="font-mono text-xs font-bold text-teal-800">{tema.pastaSigla}</span>
          <h2 className="text-base font-semibold text-slate-900">{tema.nome}</h2>
          <span
            className={`px-2 py-0.5 text-xs font-semibold rounded border ${COR_SITUACAO[situacao]}`}
          >
            {ROTULO_SITUACAO[situacao]}
          </span>
        </div>
        {numero && (
          <p className="text-sm text-slate-700">
            Hoje: <strong>{numero.valor}</strong> ({numero.ano})
          </p>
        )}
        {termos ? (
          <TermosMetaResumo termos={termos} />
        ) : (
          <p className="text-sm text-slate-700">
            {indicador
              ? 'Ainda sem meta. A IA pode propor o alvo a partir do número de hoje, e você ajusta.'
              : 'Ainda sem meta. A biblioteca desta Pasta ainda não tem este tema, então a meta é escrita à mão.'}
          </p>
        )}
        {prioridade.falta.length > 0 && termos && (
          <p className="text-sm font-semibold text-amber-900">Falta: {prioridade.falta.join(', ')}.</p>
        )}
        {situacao === 'MUDOU' && termosEnviados && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="mb-2 text-sm font-semibold text-amber-900">
              O que a Pasta recebeu{prioridade.enviadaEm ? ` em ${formatarDia(prioridade.enviadaEm)}` : ''}:
            </p>
            <TermosMetaResumo termos={termosEnviados} mostrarMedicao />
          </div>
        )}
        {situacao === 'AJUSTE' && resposta?.texto && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
            A Pasta escreveu: <strong>{resposta.texto}</strong>
          </p>
        )}
        {tema.congelado && (
          <span className="flex flex-wrap gap-1.5">
            <SeloDesatualizado chave={tema.id} />
            <AcoesCongeladas chave={tema.id} />
          </span>
        )}
        {podeEditar && !tema.congelado && (
          <button type="button" onClick={() => setAberto(true)} className={SECUNDARIO}>
            {meta ? 'Ajustar a meta' : indicador ? 'Criar a meta com a IA' : 'Escrever a meta'}
          </button>
        )}
      </div>
      <label className="block space-y-1.5 min-w-0">
        <span className="text-sm font-semibold text-slate-900">Como será medido</span>
        <textarea
          rows={5}
          maxLength={1000}
          value={medicao}
          disabled={!podeEditar || ocupado}
          onChange={(e) => setMedicao(e.target.value)}
          onBlur={guardarMedicao}
          placeholder="Quem mede, de quanto em quanto tempo e por qual critério"
          className={`${CLASSE_CAMPO} !text-sm`}
        />
        <span className="block text-xs text-slate-500">
          Uma única forma de medir, para o número não mudar de critério no meio do ano.
        </span>
      </label>
      {aberto && (
        <FormularioMeta
          pastaSigla={tema.pastaSigla}
          pastaFixa
          okr={meta}
          contexto={
            meta
              ? undefined
              : {
                  origem: 'CONSULTOR_PASTA',
                  indicadorId: tema.id,
                  indicadorNome: indicador?.nome ?? tema.nome,
                  indicadorPropostaId: indicador ? tema.id : null,
                  // A prioridade é do ano inteiro, e a IA calcula o alvo para este período.
                  ciclo,
                  // Sem prazo, a meta não pode ser enviada à Pasta.
                  prazo: `${ciclo}-12-31`,
                }
          }
          onFechar={() => setAberto(false)}
          onSalvo={(metaId) => {
            if (meta) void sincronizarImplantacao();
            else void executar(() => mudarPrioridade(prioridade.id, { metaId }));
          }}
        />
      )}
    </article>
  );
};

const PassoMetas: React.FC<PassoProps> = ({ dados, ocupado, podeEditar, executar, irPara }) => {
  const aEnviar = dados.prioridades.filter((p) => ['PRONTA', 'MUDOU'].includes(p.situacao)).length;
  return (
    <>
      <div className="space-y-4">
        {dados.prioridades.map((p) => {
          const tema = dados.candidatas.find((c) => c.id === p.id);
          return tema ? (
            <CartaoMeta
              key={p.id}
              prioridade={p}
              tema={tema}
              ciclo={dados.ciclo}
              ocupado={ocupado}
              podeEditar={podeEditar}
              executar={executar}
            />
          ) : null;
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
        <button type="button" onClick={() => irPara(0)} className={SECUNDARIO}>
          Voltar
        </button>
        <div className="flex flex-wrap gap-3">
          {aEnviar > 0 && (
            <button
              type="button"
              disabled={ocupado || !podeEditar}
              onClick={() => void executar(() => avancarImplantacao('enviar'))}
              className={PRINCIPAL}
            >
              {ocupado
                ? 'Enviando…'
                : aEnviar === 1
                  ? 'Enviar 1 meta à Pasta'
                  : `Enviar ${aEnviar} metas às Pastas`}
            </button>
          )}
          <button
            type="button"
            onClick={() => irPara(2)}
            className={aEnviar > 0 ? SECUNDARIO : PRINCIPAL}
          >
            Continuar para as regras
          </button>
        </div>
      </div>
    </>
  );
};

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
    titulo: (ano: string) => `O que importa para Joinville em ${ano}?`,
    apoio: 'Escolha poucas prioridades: são elas que vão ser acompanhadas de perto.',
  },
  {
    titulo: () => 'Quanto queremos melhorar, e até quando?',
    apoio:
      'Cada prioridade tem um alvo, um prazo e uma única forma de medir. A Pasta confirma antes de a meta valer.',
  },
  {
    titulo: () => 'Como a IA deve cobrar por você?',
    apoio: 'A IA cobra em seu nome e sempre se identifica.',
  },
];

/** Implantação do ano, em três passos. A prefeita passa por aqui uma vez e pode rever quando quiser. */
export const ImplantacaoView: React.FC<{ onVoltar: () => void }> = ({ onVoltar }) => {
  const { implantacao, leitura } = useImplantacao();
  const { podeEditar } = useEstadoMetas();
  const [passo, setPasso] = useState(0);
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
      <header className="max-w-3xl space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight">
          {TEXTOS[passo].titulo(implantacao.ciclo)}
        </h1>
        <p className="text-base text-slate-600">{TEXTOS[passo].apoio}</p>
      </header>
      {!podeEditar && <AcessoMetas />}
      {passo === 0 && <PassoPrioridades {...props} />}
      {passo === 1 && <PassoMetas {...props} />}
      {passo === 2 && <PassoRegras {...props} />}
      <ErroAoSalvarMeta mensagem={erro} />
    </div>
  );
};
