import { useCallback, useEffect, useState } from 'react';
import type { ApiGovernancaPrefeitaOverview } from '../services/api';
import { buildPrefeitaOverviewLocalFallback } from '../data/prefeitaOverviewFallback';
import { OKRS_UPDATED_EVENT, lerEstadoMetas } from '../data/okrsLocalStore';
import { carregarLeituraPastas } from '../utils/leituraPasta';
import { buscarAoConectar } from '../utils/buscarAoConectar';

/** Situação das 24 Pastas. Sem o servidor, devolve a base de apoio e avisa em `baseDeApoio`. */
export function useLeituraPastas() {
  const [doServidor, setDoServidor] = useState<ApiGovernancaPrefeitaOverview | null>(null);
  // Separada da resposta do servidor: um aviso de metas atrasado não pode apagá-la.
  const [apoio, setApoio] = useState(buildPrefeitaOverviewLocalFallback);
  const [loading, setLoading] = useState(false);
  const dados = doServidor ?? apoio;
  const baseDeApoio = doServidor === null;

  const carregar = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    try {
      setDoServidor(await carregarLeituraPastas());
      return true;
    } catch {
      setApoio(buildPrefeitaOverviewLocalFallback());
      setDoServidor(null);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => buscarAoConectar(carregar), [carregar]);

  useEffect(() => {
    if (!baseDeApoio) return;
    const sincronizar = () => setApoio(buildPrefeitaOverviewLocalFallback());
    window.addEventListener(OKRS_UPDATED_EVENT, sincronizar);
    window.addEventListener('storage', sincronizar);
    return () => {
      window.removeEventListener(OKRS_UPDATED_EVENT, sincronizar);
      window.removeEventListener('storage', sincronizar);
    };
  }, [baseDeApoio]);

  // Depois que um código é aceito, busca de novo a visão, agora com o texto das metas.
  useEffect(() => {
    if (!dados.metas_ocultas) return;
    const aoLerMetas = () => {
      if (lerEstadoMetas().situacao === 'atualizada') void carregar();
    };
    window.addEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
    return () => window.removeEventListener(OKRS_UPDATED_EVENT, aoLerMetas);
  }, [dados.metas_ocultas, carregar]);

  return { dados, loading, baseDeApoio, carregar };
}
