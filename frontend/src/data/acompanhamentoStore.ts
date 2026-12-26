import { useEffect, useState } from 'react';
import {
  decidirCobrancaApi,
  lerAcompanhamentoApi,
  rodarAcompanhamentoApi,
  type Acompanhamento,
  type DecisaoCobranca,
} from '../services/metasApi';
import { sincronizarCobrancas } from './cobrancasStore';
import { OKRS_UPDATED_EVENT, gravar } from './okrsLocalStore';

const ACOMPANHAMENTO_UPDATED_EVENT = 'citinsight-acompanhamento-updated';

let acompanhamento: Acompanhamento | null = null;
let iniciado = false;
let ultimaLeitura = 0;

async function ler(): Promise<void> {
  const estaLeitura = ++ultimaLeitura;
  const lido = await lerAcompanhamentoApi();
  // Uma leitura mais nova já está a caminho: esta ficou velha.
  if (estaLeitura !== ultimaLeitura) return;
  acompanhamento = lido;
  window.dispatchEvent(new Event(ACOMPANHAMENTO_UPDATED_EVENT));
}

/** Pede à IA o que as regras mandam agora e relê o que mudou. */
export async function atualizarAcompanhamento(): Promise<void> {
  try {
    await ler();
    if (!acompanhamento) return;
    const { mudancas } = await rodarAcompanhamentoApi();
    if (mudancas > 0) await Promise.all([ler(), sincronizarCobrancas()]);
  } catch {
    // Sem resposta do servidor, a tela segue com o que já tinha; as cobranças avisam a falha.
  }
}

/** null: ninguém ativou o acompanhamento ou a leitura ainda não chegou. */
export function useAcompanhamento(): Acompanhamento | null {
  const [estado, setEstado] = useState(acompanhamento);
  useEffect(() => {
    const atualizar = () => setEstado(acompanhamento);
    const aoLerMetas = () => void atualizarAcompanhamento();
    window.addEventListener(ACOMPANHAMENTO_UPDATED_EVENT, atualizar);
    if (!iniciado) {
      iniciado = true;
      void atualizarAcompanhamento();
      // Uma medição registrada pode encerrar ou abrir uma cobrança.
      window.addEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    }
    atualizar();
    return () => window.removeEventListener(ACOMPANHAMENTO_UPDATED_EVENT, atualizar);
  }, []);
  return estado;
}

export async function decidirCobranca(chave: string, acao: DecisaoCobranca): Promise<void> {
  try {
    await gravar((codigo) => decidirCobrancaApi(chave, acao, codigo));
  } finally {
    void Promise.all([ler(), sincronizarCobrancas()]).catch(() => undefined);
  }
}
