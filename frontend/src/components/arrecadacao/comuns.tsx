import React from 'react';
import { Info } from 'lucide-react';
import { formatarMoeda } from '../../data/citinsightData';
import type {
  AlertaReceita,
  FonteReceita,
  SituacaoCaso,
  Tributo,
} from '../../services/arrecadacaoApi';

export const CARTAO = 'bg-white border border-slate-200 rounded-xl novo:rounded-2xl p-5 novo:sm:p-6';

/** Os casos e as fichas foram escritos só para esta cidade. */
export const CIDADE_COM_CASOS = '4209102';

export const EXPLICACAO_IRRF =
  'O imposto de renda retido vem, em boa parte, da folha da própria Prefeitura. Ele não mede se a cidade é competitiva para empresas.';

export const TRIBUTOS: { id: Tributo; nome: string }[] = [
  { id: 'TOTAL_IMPOSTOS_TAXAS', nome: 'Impostos e taxas (total)' },
  { id: 'ISS', nome: 'ISS' },
  { id: 'IPTU', nome: 'IPTU' },
  { id: 'ITBI', nome: 'ITBI' },
  { id: 'IRRF', nome: 'Imposto de renda retido' },
  { id: 'TAXAS', nome: 'Taxas' },
  { id: 'COSIP', nome: 'COSIP (iluminação pública)' },
];

const CAMPO =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700';

interface SelecaoProps<T extends string | number> {
  rotulo: string;
  valor: T;
  opcoes: { id: T; nome: string }[];
  onMudar: (valor: T) => void;
}

export function Selecao<T extends string | number>({
  rotulo,
  valor,
  opcoes,
  onMudar,
}: SelecaoProps<T>) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-slate-700">{rotulo}</span>
      <select
        value={valor}
        onChange={(e) => {
          const opcao = opcoes.find((o) => String(o.id) === e.target.value);
          if (opcao) onMudar(opcao.id);
        }}
        className={CAMPO}
      >
        {opcoes.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </select>
    </label>
  );
}

export function moeda(valor: number | null): string {
  return valor === null ? 'Sem dado' : formatarMoeda(valor);
}

export function milhoes(valor: number | null): string {
  if (valor === null) return 'Sem dado';
  return `R$ ${(valor / 1e6).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} milhões`;
}

export function percentual(valor: number | null): string {
  return valor === null ? 'Sem dado' : `${valor.toLocaleString('pt-BR')}%`;
}

export function dataBr(iso: string): string {
  return iso.split('-').reverse().join('/');
}

export function posicaoTexto(q: {
  posicao: number | null;
  n: number;
  ordem?: 'maior' | 'menor';
}): string {
  if (q.posicao === null) return 'Sem posição';
  return `${q.posicao}º de ${q.n}${q.ordem === 'menor' ? ' (do menor para o maior)' : ''}`;
}

export const Alertas: React.FC<{ alertas: AlertaReceita[] }> = ({ alertas }) => (
  <>
    {alertas.map((a) => (
      <p key={`${a.ano}-${a.tributo}-${a.tipo}`} className="text-xs text-amber-800 leading-snug">
        Atenção: {a.texto.charAt(0).toLowerCase() + a.texto.slice(1)}
      </p>
    ))}
  </>
);

export const RodapeFonte: React.FC<{ fonte: FonteReceita; children?: React.ReactNode }> = ({
  fonte,
  children,
}) => (
  <p className="flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
    <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
    <span>
      Fonte:{' '}
      <a href={fonte.url} target="_blank" rel="noreferrer" className="underline">
        {fonte.fonte}
      </a>
      , coletada em {dataBr(fonte.coletado_em)}. {children}
    </span>
  </p>
);

/** Enquanto não há resposta, a tela não mostra número nenhum. */
export const SemResposta: React.FC<{ carregando: boolean }> = ({ carregando }) => (
  <div className={`${CARTAO} py-14 text-center`} role="status">
    <p className="text-sm font-semibold text-slate-900">
      {carregando ? 'Buscando os dados de arrecadação...' : 'Não foi possível buscar os dados'}
    </p>
    <p className="mt-1 text-xs text-slate-500">
      {carregando
        ? 'O servidor pode levar cerca de um minuto para iniciar.'
        : 'O servidor não respondeu. A tela se atualiza sozinha quando ele voltar.'}
    </p>
  </div>
);

export const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** "janeiro a novembro", ou só "janeiro" no primeiro mês do ano. */
export function periodoAte(mes: number): string {
  return mes === 1 ? MESES[0] : `${MESES[0]} a ${MESES[mes - 1]}`;
}

/** Variação com sinal, para "+5,2%" e "-3,0%" não dependerem de cor. */
export function variacaoTexto(valor: number | null): string {
  if (valor === null) return 'Sem dado';
  const numero = valor.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${valor > 0 ? '+' : ''}${numero}%`;
}

export const RodapeFontes: React.FC<{ fontes: FonteReceita[]; children?: React.ReactNode }> = ({
  fontes,
  children,
}) => (
  <div className="space-y-1">
    {fontes.map((f, i) => (
      <RodapeFonte key={f.fonte} fonte={f}>
        {i === fontes.length - 1 ? children : null}
      </RodapeFonte>
    ))}
  </div>
);

export const SITUACOES: Record<SituacaoCaso, { nome: string; explica: string; classe: string }> = {
  em_investigacao: {
    nome: 'Em investigação',
    explica: 'Há diferença e há o que verificar com dados públicos.',
    classe: 'bg-teal-50 border-teal-300 text-teal-900',
  },
  falta_dado: {
    nome: 'Falta dado',
    explica: 'Os dados públicos não bastam para avançar.',
    classe: 'bg-amber-50 border-amber-300 text-amber-900',
  },
  causa_confirmada: {
    nome: 'Causa confirmada',
    explica: 'O motivo foi provado, e a ação já pode ser escolhida.',
    classe: 'bg-marinho border-marinho text-white',
  },
  descartado: {
    nome: 'Descartado',
    explica: 'Não há diferença a explicar, ou o motivo não é um problema.',
    classe: 'bg-slate-50 border-slate-300 text-slate-600',
  },
};

export const Etiqueta: React.FC<{ situacao: SituacaoCaso }> = ({ situacao }) => (
  <span
    className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${SITUACOES[situacao].classe}`}
  >
    {SITUACOES[situacao].nome}
  </span>
);
