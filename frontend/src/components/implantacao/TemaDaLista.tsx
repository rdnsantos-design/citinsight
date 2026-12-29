import React from 'react';
import type { CandidataPrioridade, NotaPrioridade } from '../../services/metasApi';
import { AcoesCongeladas, SeloDesatualizado } from '../dados/DadoDesatualizado';
import { comUnidade } from '../metas/CamposMeta';

/** Número de partida do tema: o da biblioteca da Pasta ou, sem ele, o do ranking. */
export function numeroDoTema({ indicador, nota, avisos }: CandidataPrioridade): { valor: string; ano: string } | null {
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

export const formatarNota = (valor: number) =>
  valor.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const MotivosDaNota: React.FC<{ nota: NotaPrioridade; nome: string }> = ({ nota, nome: tema }) => {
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

export const temAviso = ({ avisos }: CandidataPrioridade) =>
  Boolean(avisos?.queda || avisos?.metaNaoCumprida);

const SELO_AVISO =
  'px-2 py-0.5 text-xs font-semibold rounded border border-amber-200 bg-amber-50 text-amber-900';

export const DetalheAvisos: React.FC<{ tema: CandidataPrioridade }> = ({ tema: { avisos, indicador } }) => {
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

/** Um assunto na lista completa, com todos os motivos da nota. */
export const Tema: React.FC<{
  tema: CandidataPrioridade;
  marcada: boolean;
  /** As vagas acabaram: só dá para desmarcar. */
  cheio: boolean;
  onMudar: () => void;
}> = ({ tema, marcada, cheio, onMudar }) => {
  const { nota } = tema;
  const numero = numeroDoTema(tema);
  // Dado desatualizado não vira prioridade nova; a que já estava escolhida pode ser desmarcada.
  const travado = (tema.congelado || cheio) && !marcada;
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
