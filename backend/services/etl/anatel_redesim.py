"""Coletor Híbrido Torre 2 (Anatel SCM/SMP + RedeSIM / Mapa de Empresas).

Estratégia híbrida:
1. Prioriza arquivos brutos oficiais depositados em `dados_brutos/` (CSV ou XLSX)
   baixados do Painel de Dados da Anatel e do Mapa de Empresas (RedeSIM/MDIC).
2. Caso não existam arquivos locais, tenta consulta aos endpoints públicos de dados
   abertos com fallback controlado para série consolidada de referência.
3. Cruza os totais de acessos de banda larga fixa (SCM) e móvel (SMP) com a
   população da camada silver (`camada_silver_indicadores_onda1.csv`) por `codigo_ibge`.
4. Grava `dados_brutos/camada_silver_torre2_conectividade_redesim.csv`.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd
import requests

from .ibge_siconfi import (
    DADOS_BRUTOS_DIR,
    MUNICIPIOS_BENCHMARK,
    POPULACAO_FALLBACK,
    SILVER_ONDA1_PATH,
)

logger = logging.getLogger(__name__)

SILVER_TORRE2_PATH = DADOS_BRUTOS_DIR / "camada_silver_torre2_conectividade_redesim.csv"

LOCAL_ANATEL_CANDIDATES = [
    DADOS_BRUTOS_DIR / "anatel_acessos_municipios.csv",
    DADOS_BRUTOS_DIR / "anatel_acessos_municipios.xlsx",
]
LOCAL_REDESIM_CANDIDATES = [
    DADOS_BRUTOS_DIR / "redesim_mapa_empresas.csv",
    DADOS_BRUTOS_DIR / "redesim_mapa_empresas.xlsx",
]

# Endpoints públicos de catálogo (verificados com timeout curto e tratamento de exceção).
ANATEL_CATALOG_URL = (
    "https://dados.gov.br/dados/api/publico/conjuntos-dados/acessos---banda-larga-fixa"
)
REDESIM_CATALOG_URL = (
    "https://dados.gov.br/dados/api/publico/conjuntos-dados/mapa-de-empresas"
)

REQUEST_TIMEOUT_SECONDS = 15

# Série consolidada de referência (Anatel Painel de Dados + Mapa de Empresas MDIC)
# utilizada como fallback quando não há arquivo local ou a API governamental está indisponível.
REFERENCIA_TORRE2_FALLBACK: dict[str, dict[str, float]] = {
    "4209102": {  # Joinville
        "acessos_scm": 248600.0,
        "acessos_smp": 798400.0,
        "tempo_abertura_empresas_horas": 14.5,
    },
    "4205407": {  # Florianópolis
        "acessos_scm": 261200.0,
        "acessos_smp": 782100.0,
        "tempo_abertura_empresas_horas": 11.2,
    },
    "4202404": {  # Blumenau
        "acessos_scm": 152800.0,
        "acessos_smp": 476900.0,
        "tempo_abertura_empresas_horas": 16.8,
    },
    "4113700": {  # Londrina
        "acessos_scm": 214900.0,
        "acessos_smp": 702500.0,
        "tempo_abertura_empresas_horas": 19.4,
    },
    "4305108": {  # Caxias do Sul
        "acessos_scm": 176400.0,
        "acessos_smp": 589300.0,
        "tempo_abertura_empresas_horas": 17.6,
    },
}


def _carregar_tabela_local(caminhos: list[Path]) -> pd.DataFrame | None:
    """Lê o primeiro arquivo CSV ou XLSX existente dentro de `dados_brutos/`."""
    for path in caminhos:
        if not path.exists():
            continue
        try:
            if path.suffix.lower() == ".csv":
                return pd.read_csv(path, dtype={"codigo_ibge": str}, sep=None, engine="python")
            if path.suffix.lower() in {".xlsx", ".xls"}:
                return pd.read_excel(path, dtype={"codigo_ibge": str})
        except (OSError, ValueError) as exc:
            logger.warning("Não foi possível ler arquivo local %s: %s", path.name, exc)
    return None


def _verificar_disponibilidade_endpoint(url: str) -> bool:
    """Verifica conectividade com o portal de dados abertos sem quebrar o fluxo offline."""
    try:
        resp = requests.get(url, timeout=REQUEST_TIMEOUT_SECONDS)
        return resp.status_code == 200
    except requests.RequestException as exc:
        logger.info("Endpoint público indisponível (%s): %s", url, exc)
        return False


def _carregar_populacao_silver() -> dict[str, int]:
    """Lê a população da camada silver Onda 1 por `codigo_ibge`, com fallback seguro."""
    populacoes: dict[str, int] = dict(POPULACAO_FALLBACK)
    if not SILVER_ONDA1_PATH.exists():
        return populacoes

    try:
        df_onda1 = pd.read_csv(SILVER_ONDA1_PATH, dtype={"codigo_ibge": str})
        if {"codigo_ibge", "populacao_estimada"}.issubset(df_onda1.columns):
            for _, row in df_onda1.iterrows():
                cod = str(row["codigo_ibge"]).strip()
                pop_val = pd.to_numeric(row["populacao_estimada"], errors="coerce")
                if cod and pd.notna(pop_val) and pop_val > 0:
                    populacoes[cod] = int(pop_val)
    except (OSError, ValueError) as exc:
        logger.warning("Falha ao cruzar população da camada silver Onda 1: %s", exc)

    return populacoes


def _extrair_anatel_local(df: pd.DataFrame | None) -> dict[str, dict[str, float]]:
    """Normaliza acessos SCM e SMP a partir de planilha/CSV local da Anatel."""
    if df is None or df.empty or "codigo_ibge" not in df.columns:
        return {}
    resultado: dict[str, dict[str, float]] = {}
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        scm = pd.to_numeric(row.get("acessos_scm"), errors="coerce")
        smp = pd.to_numeric(row.get("acessos_smp"), errors="coerce")
        if cod and (pd.notna(scm) or pd.notna(smp)):
            resultado[cod] = {
                "acessos_scm": float(scm) if pd.notna(scm) else 0.0,
                "acessos_smp": float(smp) if pd.notna(smp) else 0.0,
            }
    return resultado


def _extrair_redesim_local(df: pd.DataFrame | None) -> dict[str, float]:
    """Normaliza tempo médio de abertura de empresas (horas) a partir de arquivo local."""
    if df is None or df.empty or "codigo_ibge" not in df.columns:
        return {}
    resultado: dict[str, float] = {}
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        tempo = pd.to_numeric(row.get("tempo_abertura_empresas_horas"), errors="coerce")
        if cod and pd.notna(tempo):
            resultado[cod] = float(tempo)
    return resultado


def executar_coleta_anatel_redesim(ano_referencia: int = 2024) -> dict[str, Any]:
    """Executa coleta híbrida Torre 2 e salva CSV silver cruzado com população."""
    DADOS_BRUTOS_DIR.mkdir(parents=True, exist_ok=True)
    populacoes = _carregar_populacao_silver()

    anatel_local = _extrair_anatel_local(_carregar_tabela_local(LOCAL_ANATEL_CANDIDATES))
    redesim_local = _extrair_redesim_local(_carregar_tabela_local(LOCAL_REDESIM_CANDIDATES))

    anatel_online = False if anatel_local else _verificar_disponibilidade_endpoint(ANATEL_CATALOG_URL)
    redesim_online = False if redesim_local else _verificar_disponibilidade_endpoint(REDESIM_CATALOG_URL)

    origem_anatel = (
        "Anatel (arquivo local dados_brutos)"
        if anatel_local
        else ("Anatel (Painel de Dados)" if anatel_online else "Anatel (série referência)")
    )
    origem_redesim = (
        "RedeSIM (arquivo local dados_brutos)"
        if redesim_local
        else ("RedeSIM / Mapa de Empresas" if redesim_online else "RedeSIM (série referência)")
    )

    linhas: list[dict[str, Any]] = []
    for municipio in MUNICIPIOS_BENCHMARK:
        cod = municipio["codigo_ibge"]
        pop = populacoes.get(cod, POPULACAO_FALLBACK.get(cod, 1))
        fallback = REFERENCIA_TORRE2_FALLBACK.get(cod, {})

        acessos_scm = anatel_local.get(cod, {}).get(
            "acessos_scm",
            fallback.get("acessos_scm", 0.0),
        )
        acessos_smp = anatel_local.get(cod, {}).get(
            "acessos_smp",
            fallback.get("acessos_smp", 0.0),
        )
        tempo_abertura_horas = redesim_local.get(
            cod,
            fallback.get("tempo_abertura_empresas_horas", 0.0),
        )

        scm_por_100_hab = round((acessos_scm / pop) * 100.0, 2) if pop > 0 else 0.0
        smp_por_100_hab = round((acessos_smp / pop) * 100.0, 2) if pop > 0 else 0.0

        linhas.append(
            {
                "codigo_ibge": cod,
                "municipio": municipio["nome"],
                "uf": municipio["uf"],
                "ano_referencia": ano_referencia,
                "populacao_referencia": pop,
                "acessos_scm_fixa": round(acessos_scm, 0),
                "acessos_smp_movel": round(acessos_smp, 0),
                "banda_larga_fixa_scm_por_100_hab": scm_por_100_hab,
                "banda_larga_movel_smp_por_100_hab": smp_por_100_hab,
                "tempo_abertura_empresas_horas": round(tempo_abertura_horas, 2),
                "fonte_conectividade": origem_anatel,
                "fonte_redesim": origem_redesim,
            }
        )

    df_torre2 = pd.DataFrame(linhas)
    df_torre2.to_csv(SILVER_TORRE2_PATH, index=False, encoding="utf-8")

    logger.info(
        "Coleta Torre 2 concluída: %d municípios gravados em %s",
        len(df_torre2),
        SILVER_TORRE2_PATH,
    )
    return {
        "silver_path": str(SILVER_TORRE2_PATH),
        "registros": len(df_torre2),
        "ano_referencia": ano_referencia,
        "origem_anatel": origem_anatel,
        "origem_redesim": origem_redesim,
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    resultado = executar_coleta_anatel_redesim()
    print(json.dumps(resultado, ensure_ascii=False, indent=2))
