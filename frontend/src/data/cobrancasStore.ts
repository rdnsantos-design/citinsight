import { useEffect, useState } from 'react';
import {
  criarCobrancaApi,
  encerrarCobrancaApi,
  enviarMensagemCobrancaApi,
  excluirCobrancaApi,
  listarCobrancasApi,
  type AutorCobranca,
  type Cobranca,
  type NovaCobranca,
} from '../services/metasApi';
import { OKRS_UPDATED_EVENT, gravar, lerEstadoMetas } from './okrsLocalStore';

const COBRANCAS_UPDATED_EVENT = 'citinsight-cobrancas-updated';

export type SituacaoLeitura = 'carregando' | 'atualizada' | 'indisponivel';

let cobrancas: Cobranca[] = [];
let leitura: SituacaoLeitura = 'carregando';
let emCurso: Promise<void> | null = null;
let gravacoes = 0;

function definir(lista: Cobranca[], novaLeitura: SituacaoLeitura = 'atualizada'): void {
  cobrancas = lista;
  leitura = novaLeitura;
  window.dispatchEvent(new Event(COBRANCAS_UPDATED_EVENT));
}

export function sincronizarCobrancas(): Promise<void> {
  emCurso ??= (async () => {
    try {
      let antes: number;
      let lista: Cobranca[];
      do {
        // Uma gravação feita durante a leitura deixaria a resposta desatualizada.
        antes = gravacoes;
        lista = await listarCobrancasApi();
      } while (antes !== gravacoes);
      definir(lista);
    } catch {
      definir([], 'indisponivel');
    } finally {
      emCurso = null;
    }
  })();
  return emCurso;
}

/** Lê ao abrir a tela e de novo quando as metas são liberadas por um código. */
export function useCobrancas(): { cobrancas: Cobranca[]; leitura: SituacaoLeitura } {
  const [estado, setEstado] = useState({ cobrancas, leitura });
  useEffect(() => {
    const atualizar = () => setEstado({ cobrancas, leitura });
    const aoLerMetas = () => {
      if (leitura === 'indisponivel' && lerEstadoMetas().situacao === 'atualizada') void sincronizarCobrancas();
    };
    window.addEventListener(COBRANCAS_UPDATED_EVENT, atualizar);
    window.addEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    void sincronizarCobrancas();
    return () => {
      window.removeEventListener(COBRANCAS_UPDATED_EVENT, atualizar);
      window.removeEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    };
  }, []);
  return estado;
}

async function alterar<T>(operacao: (codigo: string) => Promise<T>): Promise<T> {
  try {
    return await gravar(operacao);
  } catch (erro) {
    void sincronizarCobrancas(); // Mostra o que ficou de fato no servidor.
    throw erro;
  } finally {
    gravacoes += 1;
  }
}

function trocar(atual: Cobranca): void {
  definir([atual, ...cobrancas.filter((c) => c.id !== atual.id)].sort((a, b) =>
    b.criadaEm.localeCompare(a.criadaEm)
  ));
}

/** Gerado antes do envio: tentar de novo com o mesmo id não duplica. */
export const novoId = (): string =>
  `cob-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export async function criarCobranca(id: string, dados: NovaCobranca): Promise<void> {
  trocar(await alterar((codigo) => criarCobrancaApi(id, dados, codigo)));
}

export async function enviarMensagem(
  cobrancaId: string,
  mensagem: { id: string; autor: AutorCobranca; texto: string; responderAte: string | null }
): Promise<void> {
  trocar(await alterar((codigo) => enviarMensagemCobrancaApi(cobrancaId, mensagem, codigo)));
}

export async function encerrarCobranca(id: string): Promise<void> {
  trocar(await alterar((codigo) => encerrarCobrancaApi(id, codigo)));
}

export async function excluirCobranca(id: string): Promise<void> {
  await alterar((codigo) => excluirCobrancaApi(id, codigo));
  definir(cobrancas.filter((c) => c.id !== id));
}

export const formatarDia = (iso: string): string =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? iso.split('-').reverse().join('/')
    : new Date(iso).toLocaleDateString('pt-BR');

export function descreverSituacao(c: Cobranca): string {
  if (c.situacao === 'ENCERRADA') return 'Encerrada';
  if (c.situacao === 'RESPONDIDA') return 'Pasta respondeu';
  return c.atrasada ? 'Resposta atrasada' : 'Aguardando a Pasta';
}

/** Resumo para a IA: situação e as últimas falas, cada uma com quem falou e para quem. */
export function descreverCobranca(c: Cobranca): string {
  const falas = c.mensagens.slice(-3).map((m, i) => {
    const quem =
      m.autor === 'PASTA'
        ? `a Pasta ${c.pastaSigla} respondeu`
        : m.autor === 'IA'
          ? 'a IA, em nome da prefeita, escreveu à Pasta'
          : 'a prefeita perguntou à Pasta';
    return `(${i + 1}) Em ${formatarDia(m.criadaEm)}, ${quem}: "${m.texto.slice(0, 350)}"`;
  });
  const prazo = c.responderAte ? `, responder até ${formatarDia(c.responderAte)}` : '';
  const pendente =
    c.situacao === 'AGUARDANDO_PASTA'
      ? ' A Pasta ainda não respondeu à última fala.'
      : '';
  return `Pasta ${c.pastaSigla}, assunto "${c.assunto.slice(0, 200)}": ${descreverSituacao(c)}${prazo}. Últimas falas, em ordem: ${falas.join(' ')}${pendente}`;
}
