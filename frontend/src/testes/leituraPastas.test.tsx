import { act, renderHook } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { OKRS_UPDATED_EVENT } from '../data/okrsLocalStore';
import { useLeituraPastas } from '../hooks/useLeituraPastas';
import { carregarLeituraPastas } from '../utils/leituraPasta';

vi.mock('../utils/leituraPasta', async (original) => ({
  ...(await original<typeof import('../utils/leituraPasta')>()),
  carregarLeituraPastas: vi.fn(),
}));

test('aviso de metas logo depois da resposta não apaga a situação que veio do servidor', async () => {
  const doServidor = { semaforo_pastas: [] } as unknown as Awaited<
    ReturnType<typeof carregarLeituraPastas>
  >;
  let responder = (_: typeof doServidor) => {};
  vi.mocked(carregarLeituraPastas).mockReturnValue(new Promise((ok) => (responder = ok)));
  const { result } = renderHook(() => useLeituraPastas());

  await act(async () => {
    responder(doServidor);
    await Promise.resolve();
    await Promise.resolve();
    window.dispatchEvent(new Event(OKRS_UPDATED_EVENT));
  });

  expect(result.current.baseDeApoio).toBe(false);
  expect(result.current.dados).toBe(doServidor);
});
