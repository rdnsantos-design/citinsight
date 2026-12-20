"""Coletor Híbrido Torre 1 — Saúde (DataSUS) e Controle/Transparência (TCE-SC).

Regras de domínio e rastreabilidade:
1. DataSUS (Saúde — escopo nacional, 5 municípios do benchmark):
   - `cobertura_atencao_basica_pct` (0 a 100%)
   - `leitos_por_mil_hab` (>= 0)
2. TCE-SC (Controle/Transparência — escopo estritamente estadual SC):
   - Aplicável apenas a municípios catarinenses (`uf == "SC"`: Joinville, Florianópolis, Blumenau).
   - Para municípios fora de SC (Londrina/PR e Caxias do Sul/RS), registra explicitamente
     valor nulo (`None`) e `origem_dado_tce = "nao_aplicavel_fora_sc"`, sem inventar ou zerar dados.
3. Estratégia híbrida:
   - Prioriza arquivos locais em lote em `dados_brutos/` (`datasus_saude.csv/.xlsx` e
     `tcesc_indicadores.csv/.xlsx`).
   - Aplica fallback consolidado documentado com origem e ano de referência explícitos.
4. Grava a camada Silver em:
   `dados_brutos/camada_silver_torre1_datasus_tcesc.csv`
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd

from .ibge_siconfi import DADOS_BRUTOS_DIR, MUNICIPIOS_BENCHMARK

logger = logging.getLogger(__name__)

SILVER_DATASUS_TCESC_PATH = DADOS_BRUTOS_DIR / "camada_silver_torre1_datasus_tcesc.csv"

LOCAL_DATASUS_CANDIDATES = [
    DADOS_BRUTOS_DIR / "datasus_saude.csv",
    DADOS_BRUTOS_DIR / "datasus_saude.xlsx",
]
LOCAL_TCESC_CANDIDATES = [
    DADOS_BRUTOS_DIR / "tcesc_indicadores.csv",
    DADOS_BRUTOS_DIR / "tcesc_indicadores.xlsx",
]

ORIGEM_NAO_APLICAVEL_FORA_SC = "nao_aplicavel_fora_sc"

# Série consolidada oficial de referência (e-Gestor AB / CNES-DataSUS 2024)
# utilizada apenas como fallback documentado quando não há arquivo local em lote.
REFERENCIA_DATASUS_FALLBACK: dict[str, dict[str, Any]] = {
    "4209102": {  # Joinville (SC)
        "cobertura_atencao_basica_pct": 76.1,
        "leitos_por_mil_hab": 2.35,
        "ano_fonte": 2024,
    },
    "4205407": {  # Florianópolis (SC)
        "cobertura_atencao_basica_pct": 89.4,
        "leitos_por_mil_hab": 3.12,
        "ano_fonte": 2024,
    },
    "4202404": {  # Blumenau (SC)
        "cobertura_atencao_basica_pct": 81.2,
        "leitos_por_mil_hab": 2.68,
        "ano_fonte": 2024,
    },
    "4113700": {  # Londrina (PR)
        "cobertura_atencao_basica_pct": 78.5,
        "leitos_por_mil_hab": 2.84,
        "ano_fonte": 2024,
    },
    "4305108": {  # Caxias do Sul (RS)
        "cobertura_atencao_basica_pct": 74.8,
        "leitos_por_mil_hab": 2.41,
        "ano_fonte": 2024,
    },
}

# Série consolidada de transparência e conformidade municipal (TCE-SC — apenas municípios de SC).
REFERENCIA_TCESC_FALLBACK: dict[str, dict[str, Any]] = {
    "4209102": {  # Joinville (SC)
        "indice_transparencia_tcesc": 94.2,
        "ano_fonte": 2024,
    },
    "4205407": {  # Florianópolis (SC)
        "indice_transparencia_tcesc": 91.8,
        "ano_fonte": 2024,
    },
    "4202404": {  # Blumenau (SC)
        "indice_transparencia_tcesc": 92.6,
        "ano_fonte": 2024,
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
    """Limita um valor numérico ao intervalo fechado [minimo, maximo]."""
    return max(minimo, min(maximo, valor))


def _extrair_datasus_local(df: pd.DataFrame | None) -> dict[str, dict[str, float]]:
    """Normaliza cobertura de atenção básica (%) e leitos/1.000 hab de arquivo local."""
    if df is None or df.empty or "codigo_ibge" not in df.columns:
        return {}
    resultado: dict[str, dict[str, float]] = {}
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        cobertura = pd.to_numeric(row.get("cobertura_atencao_basica_pct"), errors="coerce")
        leitos = pd.to_numeric(row.get("leitos_por_mil_hab"), errors="coerce")
        if cod and pd.notna(cobertura) and pd.notna(leitos):
            resultado[cod] = {
                "cobertura_atencao_basica_pct": round(_clamp(float(cobertura), 0.0, 100.0), 2),
                "leitos_por_mil_hab": round(max(0.0, float(leitos)), 2),
            }
    return resultado


def _extrair_tcesc_local(df: pd.DataFrame | None) -> dict[str, float]:
    """Normaliza índice de transparência/conformidade TCE-SC (0 a 100) de arquivo local."""
    if df is None or df.empty or "codigo_ibge" not in df.columns:
        return {}
    resultado: dict[str, float] = {}
    for _, row in df.iterrows():
        cod = str(row["codigo_ibge"]).strip()
        indice = pd.to_numeric(row.get("indice_transparencia_tcesc"), errors="coerce")
        if cod and pd.notna(indice):
            resultado[cod] = round(_clamp(float(indice), 0.0, 100.0), 2)
    return resultado


def executar_coleta_datasus_tcesc(ano_referencia: int = 2024) -> dict[str, Any]:
    """Executa coleta híbrida DataSUS + TCE-SC e grava a camada Silver Torre 1."""
    DADOS_BRUTOS_DIR.mkdir(parents=True, exist_ok=True)

    df_datasus_raw, nome_arq_datasus = _carregar_arquivo_local(LOCAL_DATASUS_CANDIDATES)
    df_tcesc_raw, nome_arq_tcesc = _carregar_arquivo_local(LOCAL_TCESC_CANDIDATES)

    datasus_local = _extrair_datasus_local(df_datasus_raw)
    tcesc_local = _extrair_tcesc_local(df_tcesc_raw)

    linhas: list[dict[str, Any]] = []
    for municipio in MUNICIPIOS_BENCHMARK:
        cod = municipio["codigo_ibge"]
        uf = municipio["uf"]

        if cod in datasus_local:
            cobertura_ab = datasus_local[cod]["cobertura_atencao_basica_pct"]
            leitos_mil = datasus_local[cod]["leitos_por_mil_hab"]
            origem_datasus = f"DataSUS (arquivo local: {nome_arq_datasus})"
        else:
            ref_saude = REFERENCIA_DATASUS_FALLBACK[cod]
            cobertura_ab = float(ref_saude["cobertura_atencao_basica_pct"])
            leitos_mil = float(ref_saude["leitos_por_mil_hab"])
            origem_datasus = f"DataSUS {ref_saude['ano_fonte']} (fallback consolidado)"

        # Regra estrita de escopo estadual: TCE-SC aplica-se exclusivamente a municípios de SC.
        if uf == "SC":
            if cod in tcesc_local:
                indice_tce: float | None = tcesc_local[cod]
                origem_tce = f"TCE-SC (arquivo local: {nome_arq_tcesc})"
            else:
                ref_tce = REFERENCIA_TCESC_FALLBACK[cod]
                indice_tce = float(ref_tce["indice_transparencia_tcesc"])
                origem_tce = f"TCE-SC {ref_tce['ano_fonte']} (fallback consolidado)"
        else:
            indice_tce = None
            origem_tce = ORIGEM_NAO_APLICAVEL_FORA_SC

        linhas.append(
            {
                "codigo_ibge": cod,
                "municipio": municipio["nome"],
                "uf": uf,
                "ano_referencia": ano_referencia,
                "cobertura_atencao_basica_pct": round(cobertura_ab, 2),
                "leitos_por_mil_hab": round(leitos_mil, 2),
                "indice_transparencia_tcesc": (
                    round(indice_tce, 2) if indice_tce is not None else None
                ),
                "origem_dado_datasus": origem_datasus,
                "origem_dado_tce": origem_tce,
                "origem_dado": f"{origem_datasus} | {origem_tce}",
            }
        )

    df_silver = pd.DataFrame(linhas)
    df_silver.to_csv(SILVER_DATASUS_TCESC_PATH, index=False, encoding="utf-8")

    logger.info(
        "Coleta Torre 1 (DataSUS + TCE-SC) concluída: %d municípios gravados em %s",
        len(df_silver),
        SILVER_DATASUS_TCESC_PATH,
    )
    return {
        "silver_path": str(SILVER_DATASUS_TCESC_PATH),
        "registros": len(df_silver),
        "ano_referencia": ano_referencia,
        "arquivo_local_datasus": nome_arq_datasus,
        "arquivo_local_tcesc": nome_arq_tcesc,
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    resultado = executar_coleta_datasus_tcesc()
    print(json.dumps(resultado, ensure_ascii=False, indent=2))
