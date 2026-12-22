import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  CHAVE_JOINVILLE,
  CIDADES_ATALHO_RAPIDO,
  CIDADES_OFICIAIS_CATALOGO,
  CidadeReferencia,
  JOINVILLE_PADRAO,
  getCidadePorChave,
} from '../data/cidadesCatalogo';

export const AVISO_MODELO_REFERENCIA_JOINVILLE =
  'Estrutura de 25 Pastas e painéis FEPESE exibidos no modelo-referência de Joinville (personalizável para cada prefeitura)';

interface CidadeContextValue {
  cidadeAtiva: CidadeReferencia;
  ehJoinville: boolean;
  cidadesDisponiveis: CidadeReferencia[];
  cidadesAtalho: CidadeReferencia[];
  selecionarCidade: (chave: string) => void;
  resetarParaJoinville: () => void;
}

const CidadeContext = createContext<CidadeContextValue | null>(null);

export const CidadeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [chaveAtiva, setChaveAtiva] = useState<string>(CHAVE_JOINVILLE);

  const cidadeAtiva = useMemo(() => getCidadePorChave(chaveAtiva), [chaveAtiva]);
  const ehJoinville = cidadeAtiva.ehJoinville;

  const selecionarCidade = useCallback((chave: string) => {
    setChaveAtiva(getCidadePorChave(chave).chave);
  }, []);

  const resetarParaJoinville = useCallback(() => {
    setChaveAtiva(CHAVE_JOINVILLE);
  }, []);

  const value = useMemo<CidadeContextValue>(
    () => ({
      cidadeAtiva,
      ehJoinville,
      cidadesDisponiveis: CIDADES_OFICIAIS_CATALOGO,
      cidadesAtalho: CIDADES_ATALHO_RAPIDO,
      selecionarCidade,
      resetarParaJoinville,
    }),
    [cidadeAtiva, ehJoinville, selecionarCidade, resetarParaJoinville]
  );

  return <CidadeContext.Provider value={value}>{children}</CidadeContext.Provider>;
};

export function useCidadeAtiva(): CidadeContextValue {
  const ctx = useContext(CidadeContext);
  if (!ctx) {
    return {
      cidadeAtiva: JOINVILLE_PADRAO,
      ehJoinville: true,
      cidadesDisponiveis: CIDADES_OFICIAIS_CATALOGO,
      cidadesAtalho: CIDADES_ATALHO_RAPIDO,
      selecionarCidade: () => undefined,
      resetarParaJoinville: () => undefined,
    };
  }
  return ctx;
}
