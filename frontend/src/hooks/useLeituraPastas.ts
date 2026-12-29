import { useCallback, useEffect, useState } from 'react';
import type { ApiGovernancaPrefeitaOverview } from '../services/api';
import { buildPrefeitaOverviewLocalFallback } from '../data/prefeitaOverviewFallback';
import { OKRS_UPDATED_EVENT, lerEstadoMetas } from '../data/okrsLocalStore';
import { carregarLeituraPastas } from '../utils/leituraPasta';
import { SERVIDOR_CONECTADO_EVENT } from './useCitinsightData';

/** Situação das 25 Pastas. Sem o servidor, devolve a base de apoio e avisa em `baseDeApoio`. */
export function useLeituraPastas() {
  const [dados, setDados] = useState<ApiGovernancaPrefeitaOverview>(() =>
    buildPrefeitaOverviewLocalFallback()
  );
  const [loading, setLoading] = useState(false);
  const [baseDeApoio, setBaseDeApoio] = useState(true);

  const carregar = useCallback(async () => {
    setLoading(true);
    try {
      setDados(await carregarLeituraPastas());
      setBaseDeApoio(false);
    } catch {
      setDados(buildPrefeitaOverviewLocalFallback());
      setBaseDeApoio(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    window.addEventListener(SERVIDOR_CONECTADO_EVENT, carregar);
    return () => window.removeEventListener(SERVIDOR_CONECTADO_EVENT, carregar);
  }, [carregar]);

  useEffect(() => {
    if (!baseDeApoio) return;
    const sincronizar = () => setDados(buildPrefeitaOverviewLocalFallback());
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
