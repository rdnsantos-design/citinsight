import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// O navegador simulado não tem medição de tamanho, que os gráficos usam.
class ResizeObserverDeTeste {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  window.scrollTo = () => undefined;
  vi.stubGlobal('ResizeObserver', ResizeObserverDeTeste);
  // Os testes nunca chamam o servidor de verdade: aqui ele está sempre fora do ar.
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Servidor fora do ar no teste')));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
