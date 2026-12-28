import { useCallback, useEffect, useState } from 'react';
import {
  ANO_BASE_IBGE_PADRAO,
  MUNICIPIOS_REFERENCIA,
  MunicipioBenchmark,
  gerarMedicoesCacheLocal,
  mesclarDadosApi,
} from '../data/citinsightData';
import {
  ApiAuditoriaOnda1,
  ApiMedicao,
  listarMedicoesApi,
  listarMunicipiosApi,
  obterAuditoriaOnda1Api,
  verificarSaudeApi,
} from '../services/api';
import { gerarAuditoriaOnda1Local } from '../utils/benchmarkStats';

const CACHE_KEY = 'citinsight_joinville_snapshot_v8';

export type DataSourceMode = 'checking' | 'live' | 'offline';

/** Emitido quando o servidor volta a responder, para que cada tela recarregue seus dados. */
export const SERVIDOR_CONECTADO_EVENT = 'citinsight-servidor-conectado';

// O servidor pode levar cerca de um minuto para iniciar depois de um período sem uso.
const INTERVALO_TENTATIVA_MS = 8_000;
const TENTATIVAS_AUTOMATICAS = 12;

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
          syncedAt: parsed.syncedAt || 'Cache local (Dados Públicos)',
        };
      }
    }
  } catch {
    // Ignora falhas de acesso ao localStorage
  }

  return {
    municipios: MUNICIPIOS_REFERENCIA,
    medicoes: gerarMedicoesCacheLocal(MUNICIPIOS_REFERENCIA),
    syncedAt:
      `Base aberta consolidada (33 cidades 500k–1M IBGE ${ANO_BASE_IBGE_PADRAO} · Siconfi · Inep · demais bases via CLP 2026)`,
  };
}

export function useCitinsightData() {
  const initial = loadLocalSnapshot();
  const [mode, setMode] = useState<DataSourceMode>('checking');
  const [etlTokenRequerido, setEtlTokenRequerido] = useState<boolean>(false);
  const [municipios, setMunicipios] = useState<MunicipioBenchmark[]>(initial.municipios);
  const [medicoes, setMedicoes] = useState<ApiMedicao[]>(initial.medicoes);
  const [auditoriaOnda1, setAuditoriaOnda1] = useState<ApiAuditoriaOnda1>(() =>
    gerarAuditoriaOnda1Local(initial.municipios, initial.medicoes)
  );
  const [lastSyncLabel, setLastSyncLabel] = useState<string>(initial.syncedAt);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [reconectando, setReconectando] = useState<boolean>(true);

  const syncWithApi = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const health = await verificarSaudeApi();
      setEtlTokenRequerido(health.etlTokenRequerido);
      if (!health.online) {
        const fallback = loadLocalSnapshot();
        setMunicipios(fallback.municipios);
        setMedicoes(fallback.medicoes);
        setAuditoriaOnda1(gerarAuditoriaOnda1Local(fallback.municipios, fallback.medicoes));
        setLastSyncLabel(fallback.syncedAt);
        setMode('offline');
        return false;
      }

      const [municipiosApi, liveMedicoes, liveAuditoria] = await Promise.all([
        listarMunicipiosApi(ANO_BASE_IBGE_PADRAO),
        listarMedicoesApi(),
        obterAuditoriaOnda1Api(ANO_BASE_IBGE_PADRAO).catch(() => null),
      ]);

      // Quando conectado ao banco ao vivo, nunca mascara lacunas reais com valores locais fictícios.
      const baseVaziaParaBancoVivo: MunicipioBenchmark[] = [];
      const mergedMunicipios =
        municipiosApi.length > 0
          ? mesclarDadosApi(baseVaziaParaBancoVivo, municipiosApi, liveMedicoes)
          : MUNICIPIOS_REFERENCIA;

      const effectiveAuditoria =
        liveAuditoria ?? gerarAuditoriaOnda1Local(mergedMunicipios, liveMedicoes);

      const syncedAt = new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });

      setMunicipios(mergedMunicipios);
      setMedicoes(liveMedicoes);
      setAuditoriaOnda1(effectiveAuditoria);
      setLastSyncLabel(`Sincronizado às ${syncedAt}`);
      setMode('live');

      try {
        const snapshot: CachedSnapshot = {
          municipios: mergedMunicipios,
          medicoes: liveMedicoes,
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
      setAuditoriaOnda1(gerarAuditoriaOnda1Local(fallback.municipios, fallback.medicoes));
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

  useEffect(() => {
    if (mode === 'live') window.dispatchEvent(new CustomEvent(SERVIDOR_CONECTADO_EVENT));
  }, [mode]);

  useEffect(() => {
    if (mode !== 'offline' || !reconectando) return;
    let cancelado = false;
    let relogio: number;
    let restantes = TENTATIVAS_AUTOMATICAS;
    const agendar = () => {
      relogio = window.setTimeout(async () => {
        restantes -= 1;
        const conectou = await syncWithApi();
        if (conectou || cancelado) return;
        if (restantes > 0) agendar();
        else setReconectando(false);
      }, INTERVALO_TENTATIVA_MS);
    };
    agendar();
    return () => {
      cancelado = true;
      window.clearTimeout(relogio);
    };
  }, [mode, reconectando, syncWithApi]);

  const tentarReconectar = useCallback(() => {
    setReconectando(true);
    void syncWithApi();
  }, [syncWithApi]);

  return {
    mode,
    etlTokenRequerido,
    municipios,
    medicoes,
    auditoriaOnda1,
    lastSyncLabel,
    isRefreshing,
    reconectando,
    tentarReconectar,
    syncWithApi,
  };
}
