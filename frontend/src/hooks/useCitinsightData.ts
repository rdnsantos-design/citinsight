import { useCallback, useEffect, useState } from 'react';
import {
  MUNICIPIOS_REFERENCIA,
  MunicipioBenchmark,
  gerarMedicoesCacheLocal,
  mesclarMedicoesApi,
} from '../data/citinsightData';
import {
  ApiMedicao,
  listarMedicoesApi,
  verificarSaudeApi,
} from '../services/api';

const CACHE_KEY = 'citinsight_joinville_snapshot_v1';

export type DataSourceMode = 'checking' | 'live' | 'offline';

interface CachedSnapshot {
  municipios: MunicipioBenchmark[];
  medicoes: ApiMedicao[];
  syncedAt: string;
}

function loadLocalSnapshot(): CachedSnapshot {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CachedSnapshot>;
      if (
        Array.isArray(parsed.municipios) &&
        parsed.municipios.length > 0 &&
        Array.isArray(parsed.medicoes)
      ) {
        return {
          municipios: parsed.municipios,
          medicoes: parsed.medicoes,
          syncedAt: parsed.syncedAt || 'Cache local',
        };
      }
    }
  } catch {
    // Ignora falhas de acesso ao localStorage em modos restritos
  }

  return {
    municipios: MUNICIPIOS_REFERENCIA,
    medicoes: gerarMedicoesCacheLocal(MUNICIPIOS_REFERENCIA),
    syncedAt: 'Base consolidada (IBGE · Siconfi · Anatel · RedeSIM)',
  };
}

export function useCitinsightData() {
  const initial = loadLocalSnapshot();
  const [mode, setMode] = useState<DataSourceMode>('checking');
  const [municipios, setMunicipios] = useState<MunicipioBenchmark[]>(initial.municipios);
  const [medicoes, setMedicoes] = useState<ApiMedicao[]>(initial.medicoes);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>(initial.syncedAt);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const syncWithApi = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const online = await verificarSaudeApi();
      if (!online) {
        const fallback = loadLocalSnapshot();
        setMunicipios(fallback.municipios);
        setMedicoes(fallback.medicoes);
        setLastSyncLabel(fallback.syncedAt);
        setMode('offline');
        return false;
      }

      const liveMedicoes = await listarMedicoesApi();
      const mergedMunicipios = mesclarMedicoesApi(MUNICIPIOS_REFERENCIA, liveMedicoes);
      const effectiveMedicoes =
        liveMedicoes.length > 0 ? liveMedicoes : gerarMedicoesCacheLocal(mergedMunicipios);
      const syncedAt = new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });

      setMunicipios(mergedMunicipios);
      setMedicoes(effectiveMedicoes);
      setLastSyncLabel(`Sincronizado às ${syncedAt}`);
      setMode('live');

      try {
        const snapshot: CachedSnapshot = {
          municipios: mergedMunicipios,
          medicoes: effectiveMedicoes,
          syncedAt: `Última sincronização às ${syncedAt}`,
        };
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignora indisponibilidade de escrita no localStorage
      }
      return true;
    } catch {
      const fallback = loadLocalSnapshot();
      setMunicipios(fallback.municipios);
      setMedicoes(fallback.medicoes);
      setLastSyncLabel(fallback.syncedAt);
      setMode('offline');
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void syncWithApi();
  }, [syncWithApi]);

  return {
    mode,
    municipios,
    medicoes,
    lastSyncLabel,
    isRefreshing,
    syncWithApi,
  };
}
