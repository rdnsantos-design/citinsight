import { afterEach, expect, test, vi } from 'vitest';
import { SERVIDOR_CONECTADO_EVENT } from '../hooks/useCitinsightData';
import { getGovernancaPrefeitaOverview, verificarSaudeApi } from '../services/api';
import { buscarAoConectar } from '../utils/buscarAoConectar';
import { carregarLeituraPastas } from '../utils/leituraPasta';

const conectar = () => window.dispatchEvent(new CustomEvent(SERVIDOR_CONECTADO_EVENT));
const respirar = () => new Promise((pronto) => setTimeout(pronto, 0));

/** Busca que só termina quando o teste manda. */
function buscaControlada() {
  const respostas: Array<(chegou: boolean) => void> = [];
  const buscar = vi.fn(() => new Promise<boolean>((responder) => respostas.push(responder)));
  return { buscar, responder: (vez: number, chegou: boolean) => respostas[vez](chegou) };
}

afterEach(() => vi.useRealTimers());

test('a conexão confirmada durante a busca não repete o pedido', async () => {
  const { buscar, responder } = buscaControlada();
  const parar = buscarAoConectar(buscar);
  conectar();
  responder(0, true);
  await respirar();
  conectar();
  expect(buscar).toHaveBeenCalledTimes(1);
  parar();
});

test('a busca que falhou é refeita quando o servidor se conecta', async () => {
  const { buscar, responder } = buscaControlada();
  const parar = buscarAoConectar(buscar);
  responder(0, false);
  await respirar();
  expect(buscar).toHaveBeenCalledTimes(1);
  conectar();
  expect(buscar).toHaveBeenCalledTimes(2);

  // Conectou no meio da segunda, que também falha: tenta mais uma vez.
  conectar();
  responder(1, false);
  await respirar();
  expect(buscar).toHaveBeenCalledTimes(3);

  parar();
  conectar();
  responder(2, false);
  await respirar();
  expect(buscar).toHaveBeenCalledTimes(3);
});

test('uma resposta de 20 segundos é aceita, e a verificação de conexão desiste em 6', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', (_: string, init: RequestInit) =>
    new Promise((responder, recusar) => {
      init.signal?.addEventListener('abort', () => recusar(new Error('desistiu')));
      setTimeout(() => responder(new Response('{"semaforo_pastas":[]}')), 20_000);
    })
  );
  const visao = getGovernancaPrefeitaOverview();
  const saude = verificarSaudeApi();
  await vi.advanceTimersByTimeAsync(6_000);
  expect((await saude).online).toBe(false);
  await vi.advanceTimersByTimeAsync(14_000);
  expect((await visao).semaforo_pastas).toEqual([]);
});

test('telas abertas juntas dividem a consulta, e uma meta gravada pede outra', async () => {
  const servidor = vi.fn(() => Promise.resolve(new Response('{"semaforo_pastas":[]}')));
  vi.stubGlobal('fetch', servidor);
  const primeira = carregarLeituraPastas();
  const segunda = carregarLeituraPastas();
  expect(servidor).toHaveBeenCalledTimes(1);

  const metas = JSON.stringify([{ id: 'meta-1', versao: 2 }]);
  window.localStorage.setItem('citinsight_metas_servidor_v1', metas);
  window.dispatchEvent(new StorageEvent('storage', { key: 'citinsight_metas_servidor_v1' }));
  const terceira = carregarLeituraPastas();
  expect(servidor).toHaveBeenCalledTimes(2);

  await Promise.all([primeira, segunda, terceira]);
  await carregarLeituraPastas();
  expect(servidor).toHaveBeenCalledTimes(3);
  window.localStorage.clear();
  window.dispatchEvent(new StorageEvent('storage', { key: 'citinsight_metas_servidor_v1' }));
});
