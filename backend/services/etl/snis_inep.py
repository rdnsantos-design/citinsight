"""Coletor Híbrido Torre 1 — Saneamento (SNIS) e Educação (Inep / IDEB).

Estratégia híbrida e auditável:
1. Prioriza arquivos oficiais em lote depositados em `dados_brutos/` (CSV ou XLSX):
   - `snis_saneamento.csv` / `snis_saneamento.xlsx`
   - `inep_ideb_municipios.csv` / `inep_ideb_municipios.xlsx`
2. Caso algum arquivo local não esteja presente, utiliza a série consolidada de
   referência oficial (SNIS/SINISA + INEP/IDEB) sinalizando explicitamente a
   origem e o ano de referência em `origem_dado`.
3. Grava a camada Silver padronizada em:
   `dados_brutos/camada_silver_torre1_snis_inep.csv`
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd

from .ibge_siconfi import DADOS_BRUTOS_DIR, MUNICIPIOS_BENCHMARK

logger = logging.getLogger(__name__)

SILVER_SNIS_INEP_PATH = DADOS_BRUTOS_DIR / "camada_silver_torre1_snis_inep.csv"

LOCAL_SNIS_CANDIDATES = [
    DADOS_BRUTOS_DIR / "snis_saneamento.csv",
    DADOS_BRUTOS_DIR / "snis_saneamento.xlsx",
]
LOCAL_INEP_CANDIDATES = [
    DADOS_BRUTOS_DIR / "inep_ideb_municipios.csv",
    DADOS_BRUTOS_DIR / "inep_ideb_municipios.xlsx",
]

# Série consolidada oficial de referência (SNIS 2022/2023 + INEP/IDEB 2023 rede municipal)
# utilizada exclusivamente como fallback documentado quando não há arquivo local em lote.
REFERENCIA_SNIS_FALLBACK: dict[str, dict[str, Any]] = {
    "4209102": {  # Joinville (SC)
        "cobertura_esgoto_pct": 50.8,
        "cobertura_agua_pct": 99.1,
        "ano_fonte": 2023,
    },
    "4205407": {  # Florianópolis (SC)
        "cobertura_esgoto_pct": 64.2,
        "cobertura_agua_pct": 98.4,
        "ano_fonte": 2023,
    },
    "4202404": {  # Blumenau (SC)
        "cobertura_esgoto_pct": 48.6,
        "cobertura_agua_pct": 98.9,
        "ano_fonte": 2023,
    },
    "4113700": {  # Londrina (PR)
        "cobertura_esgoto_pct": 91.4,
        "cobertura_agua_pct": 99.6,
        "ano_fonte": 2023,
    },
    "4305108": {  # Caxias do Sul (RS)
        "cobertura_esgoto_pct": 53.5,
        "cobertura_agua_pct": 97.8,
        "ano_fonte": 2023,
    },
}

REFERENCIA_INEP_FALLBACK: dict[str, dict[str, Any]] = {
    "4209102": {  # Joinville (SC)
        "ideb_anos_iniciais": 6.9,
        "ideb_anos_finais": 5.9,
        "ano_fonte": 2023,
    },
    "4205407": {  # Florianópolis (SC)
        "ideb_anos_iniciais": 6.5,
        "ideb_anos_finais": 5.4,
        "ano_fonte": 2023,
    },
    "4202404": {  # Blumenau (SC)
        "ideb_anos_iniciais": 6.8,
        "ideb_anos_finais": 5.8,
        "ano_fonte": 2023,
    },
    "4113700": {  # Londrina (PR)
        "ideb_anos_iniciais": 6.6,
        "ideb_anos_finais": 5.5,
        "ano_fonte": 2023,
    },
    "4305108": {  # Caxias do Sul (RS)
        "ideb_anos_iniciais": 6.4,
        "ideb_anos_finais": 5.3,
        "ano_fonte": 2023,
    },
}


def _carregar_arquivo_local(caminhos: list[Path]) -> tuple[pd.DataFrame | None, str | None]:
    """Lê o primeiro arquivo local CSV ou XLSX válido dentro de `dados_brutos/`."""
    for path in caminhos:
        if not path.exists():
            continue
        try:
            if path.suffix.lower() == ".csv":
                df = pd.read_csv(path, dtype={"codigo_ibge": str}, sep=None, engine="python")
                return df, path.name
            if path.suffix.lower() in {".xlsx", ".xls"}:
                df = pd.read_excel(path, dtype={"codigo_ibge": str})
                return df, path.name
        except (OSError, ValueError) as exc:
            logger.warning("Não foi possível ler arquivo local %s: %s", path.name, exc)
    return None, None


def _clamp(valor: float, minimo: float, maximo: float) -> float:
    """Garante conformidade estrita dentro do domínio válido do indicador."""
    return max(minimo, min(maximo, valor))


def _extrair_snis_local(df: pd.DataFrame | None) -> dict[str, dict[str, float]]:
    """Normaliza cobertura de esgoto e água potável (%) de arquivo local SNIS."""
    if df is None or df.empty or "codigo_ibge" not in df.columns:
        return {}
    resultado: dict[str, dict[str, float]] = {}
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        esgoto = pd.to_numeric(row.get("cobertura_esgoto_pct"), errors="coerce")
        agua = pd.to_numeric(row.get("cobertura_agua_pct"), errors="coerce")
        if cod and pd.notna(esgoto) and pd.notna(agua):
            resultado[cod] = {
                "cobertura_esgoto_pct": round(_clamp(float(esgoto), 0.0, 100.0), 2),
                "cobertura_agua_pct": round(_clamp(float(agua), 0.0, 100.0), 2),
            }
    return resultado


def _extrair_inep_local(df: pd.DataFrame | None) -> dict[str, dict[str, float]]:
    """Normaliza notas IDEB (0 a 10) de arquivo local Inep/IDEB."""
    if df is None or df.empty or "codigo_ibge" not in df.columns:
        return {}
    resultado: dict[str, dict[str, float]] = {}
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        iniciais = pd.to_numeric(row.get("ideb_anos_iniciais"), errors="coerce")
        finais = pd.to_numeric(row.get("ideb_anos_finais"), errors="coerce")
        if cod and pd.notna(iniciais) and pd.notna(finais):
            resultado[cod] = {
                "ideb_anos_iniciais": round(_clamp(float(iniciais), 0.0, 10.0), 2),
                "ideb_anos_finais": round(_clamp(float(finais), 0.0, 10.0), 2),
            }
    return resultado


def executar_coleta_snis_inep(ano_referencia: int = 2023) -> dict[str, Any]:
    """Executa coleta híbrida SNIS + Inep/IDEB e grava a camada Silver Torre 1."""
    DADOS_BRUTOS_DIR.mkdir(parents=True, exist_ok=True)

    df_snis_raw, nome_arq_snis = _carregar_arquivo_local(LOCAL_SNIS_CANDIDATES)
    df_inep_raw, nome_arq_inep = _carregar_arquivo_local(LOCAL_INEP_CANDIDATES)

    snis_local = _extrair_snis_local(df_snis_raw)
    inep_local = _extrair_inep_local(df_inep_raw)

    linhas: list[dict[str, Any]] = []
    for municipio in MUNICIPIOS_BENCHMARK:
        cod = municipio["codigo_ibge"]

        if cod in snis_local:
            cobertura_esgoto = snis_local[cod]["cobertura_esgoto_pct"]
            cobertura_agua = snis_local[cod]["cobertura_agua_pct"]
            origem_snis = f"SNIS (arquivo local: {nome_arq_snis})"
        else:
            ref_snis = REFERENCIA_SNIS_FALLBACK[cod]
            cobertura_esgoto = float(ref_snis["cobertura_esgoto_pct"])
            cobertura_agua = float(ref_snis["cobertura_agua_pct"])
            origem_snis = f"SNIS {ref_snis['ano_fonte']} (fallback consolidado)"

        if cod in inep_local:
            ideb_iniciais = inep_local[cod]["ideb_anos_iniciais"]
            ideb_finais = inep_local[cod]["ideb_anos_finais"]
            origem_inep = f"Inep/IDEB (arquivo local: {nome_arq_inep})"
        else:
            ref_inep = REFERENCIA_INEP_FALLBACK[cod]
            ideb_iniciais = float(ref_inep["ideb_anos_iniciais"])
            ideb_finais = float(ref_inep["ideb_anos_finais"])
            origem_inep = f"Inep/IDEB {ref_inep['ano_fonte']} (fallback consolidado)"

        linhas.append(
            {
                "codigo_ibge": cod,
                "municipio": municipio["nome"],
                "uf": municipio["uf"],
                "ano_referencia": ano_referencia,
                "cobertura_esgoto_pct": round(cobertura_esgoto, 2),
                "cobertura_agua_pct": round(cobertura_agua, 2),
                "ideb_anos_iniciais": round(ideb_iniciais, 2),
                "ideb_anos_finais": round(ideb_finais, 2),
                "origem_dado": f"{origem_snis} | {origem_inep}",
            }
        )

    df_silver = pd.DataFrame(linhas)
    df_silver.to_csv(SILVER_SNIS_INEP_PATH, index=False, encoding="utf-8")

    logger.info(
        "Coleta Torre 1 (SNIS + Inep) concluída: %d municípios gravados em %s",
        len(df_silver),
        SILVER_SNIS_INEP_PATH,
    )
    return {
        "silver_path": str(SILVER_SNIS_INEP_PATH),
        "registros": len(df_silver),
        "ano_referencia": ano_referencia,
        "arquivo_local_snis": nome_arq_snis,
        "arquivo_local_inep": nome_arq_inep,
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    resultado = executar_coleta_snis_inep()
    print(json.dumps(resultado, ensure_ascii=False, indent=2))
