import { useEffect, useState } from 'react';
import {
  ErroMetas,
  avancarImplantacaoApi,
  lerImplantacaoApi,
  responderPrioridadeApi,
  salvarImplantacaoApi,
  type Implantacao,
  type ImplantacaoParaSalvar,
  type PrioridadeImplantacao,
  type TermosMeta,
} from '../services/metasApi';
import { atualizarAcompanhamento } from './acompanhamentoStore';
import type { SituacaoLeitura } from './cobrancasStore';
import { OKRS_UPDATED_EVENT, cicloPadrao, gravar, lerEstadoMetas } from './okrsLocalStore';

const IMPLANTACAO_UPDATED_EVENT = 'citinsight-implantacao-updated';

/** Ano em preparo: em dezembro, já é o próximo. */
export const anoImplantacao = (): string => cicloPadrao().slice(0, 4);

let implantacao: Implantacao | null = null;
let leitura: SituacaoLeitura = 'carregando';
let emCurso: Promise<void> | null = null;
let gravacoes = 0;

function definir(nova: Implantacao | null, novaLeitura: SituacaoLeitura = 'atualizada'): void {
  implantacao = nova;
  leitura = novaLeitura;
  window.dispatchEvent(new Event(IMPLANTACAO_UPDATED_EVENT));
}

export function sincronizarImplantacao(): Promise<void> {
  emCurso ??= (async () => {
    try {
      let antes: number;
      let lida: Implantacao;
      do {
        // Uma gravação feita durante a leitura deixaria a resposta desatualizada.
        antes = gravacoes;
        lida = await lerImplantacaoApi(anoImplantacao());
      } while (antes !== gravacoes);
      definir(lida);
    } catch (erro) {
      // Uma queda de conexão não apaga a tela; sem código válido, nada pode aparecer.
      const semAcesso = erro instanceof ErroMetas && erro.status === 401;
      definir(semAcesso ? null : implantacao, 'indisponivel');
    } finally {
      emCurso = null;
    }
  })();
  return emCurso;
}

/** Lê ao abrir a tela e de novo quando as metas são liberadas por um código. */
export function useImplantacao(): { implantacao: Implantacao | null; leitura: SituacaoLeitura } {
  const [estado, setEstado] = useState({ implantacao, leitura });
  useEffect(() => {
    const atualizar = () => setEstado({ implantacao, leitura });
    const aoLerMetas = () => {
      if (leitura === 'indisponivel' && lerEstadoMetas().situacao === 'atualizada') {
        void sincronizarImplantacao();
      }
    };
    window.addEventListener(IMPLANTACAO_UPDATED_EVENT, atualizar);
    window.addEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    void sincronizarImplantacao();
    return () => {
      window.removeEventListener(IMPLANTACAO_UPDATED_EVENT, atualizar);
      window.removeEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    };
  }, []);
  return estado;
}

async function alterar(operacao: (codigo: string) => Promise<Implantacao>): Promise<void> {
  try {
    const nova = await gravar(operacao);
    gravacoes += 1;
    definir(nova);
  } catch (erro) {
    gravacoes += 1;
    void sincronizarImplantacao(); // Mostra o que ficou de fato no servidor.
    throw erro;
  }
}

/** Grava só o que mudou; o resto segue como está no servidor. */
export async function salvarImplantacao(
  mudanca: Partial<Omit<ImplantacaoParaSalvar, 'versao'>>
): Promise<void> {
  const atual = implantacao;
  if (!atual) throw new Error('A implantação ainda não foi lida. Tente de novo em instantes.');
  const dados: ImplantacaoParaSalvar = {
    versao: atual.versao,
    prioridades: atual.prioridades.map(({ id, metaId, medicao }) => ({ id, metaId, medicao })),
    consultarAntes: atual.consultarAntes,
    resumo: atual.resumo,
    ...mudanca,
  };
  await alterar((codigo) => salvarImplantacaoApi(atual.ciclo, dados, codigo));
}

export async function mudarPrioridade(
  id: string,
  mudanca: Partial<Pick<PrioridadeImplantacao, 'metaId' | 'medicao'>>
): Promise<void> {
  await salvarImplantacao({
    prioridades: (implantacao?.prioridades ?? []).map((p) => ({
      id: p.id,
      metaId: p.metaId,
      medicao: p.medicao,
      ...(p.id === id ? mudanca : {}),
    })),
  });
}

export async function avancarImplantacao(acao: 'enviar' | 'ativar'): Promise<void> {
  await alterar((codigo) => avancarImplantacaoApi(anoImplantacao(), acao, codigo));
  if (acao === 'ativar') void atualizarAcompanhamento();
}

export const responderPrioridade = (
  id: string,
  resposta: { situacao: 'CONFIRMADA' | 'AJUSTE'; texto: string | null; termos: TermosMeta }
): Promise<void> =>
  alterar((codigo) => responderPrioridadeApi(anoImplantacao(), id, resposta, codigo));

export const ROTULO_SITUACAO: Record<PrioridadeImplantacao['situacao'], string> = {
  CONGELADA: 'Congelada: dado desatualizado',
  INCOMPLETA: 'Incompleta',
  PRONTA: 'Pronta para enviar à Pasta',
  MUDOU: 'Mudou depois do envio: enviar de novo',
  AGUARDANDO_PASTA: 'Esperando a Pasta confirmar',
  CONFIRMADA: 'Confirmada pela Pasta',
  AJUSTE: 'A Pasta pediu ajuste',
};

export const COR_SITUACAO: Record<PrioridadeImplantacao['situacao'], string> = {
  CONGELADA: 'border-amber-300 bg-amber-50 text-amber-900',
  INCOMPLETA: 'border-slate-300 bg-slate-50 text-slate-700',
  PRONTA: 'border-teal-200 bg-teal-50 text-teal-900',
  MUDOU: 'border-amber-200 bg-amber-50 text-amber-900',
  AGUARDANDO_PASTA: 'border-amber-200 bg-amber-50 text-amber-900',
  CONFIRMADA: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  AJUSTE: 'border-rose-200 bg-rose-50 text-rose-800',
};
