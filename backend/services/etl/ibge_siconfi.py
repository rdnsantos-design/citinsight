"""Coletor Onda 1 (IBGE + Siconfi) para o CitInsight — Hub de Indicadores Municipais.

Coleta:
- População estimada na API de Agregados do IBGE (Tabela 6579, Variável 9324).
- Declaração de Contas Anuais (DCA) na API do Siconfi (Anexos I-C, I-D e I-E).

Calcula indicadores per capita e participação percentual da subfunção 126
(Tecnologia da Informação) sobre a despesa total empenhada, gerando:
- dados_brutos/camada_bronze_ibge_siconfi.json
- dados_brutos/camada_silver_indicadores_onda1.csv
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import requests

logger = logging.getLogger(__name__)

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DADOS_BRUTOS_DIR = PROJECT_ROOT / "dados_brutos"

BRONZE_PATH = DADOS_BRUTOS_DIR / "camada_bronze_ibge_siconfi.json"
SILVER_ONDA1_PATH = DADOS_BRUTOS_DIR / "camada_silver_indicadores_onda1.csv"

IBGE_API_BASE = "https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos"
SICONFI_DCA_URL = "https://apidatalake.tesouro.gov.br/ords/siconfi/tt/dca"

REQUEST_TIMEOUT_SECONDS = 25

MUNICIPIOS_BENCHMARK: list[dict[str, Any]] = [
    {"codigo_ibge": "4209102", "nome": "Joinville", "uf": "SC", "is_principal": True},
    {"codigo_ibge": "4205407", "nome": "Florianópolis", "uf": "SC", "is_principal": False},
    {"codigo_ibge": "4202404", "nome": "Blumenau", "uf": "SC", "is_principal": False},
    {"codigo_ibge": "4113700", "nome": "Londrina", "uf": "PR", "is_principal": False},
    {"codigo_ibge": "4305108", "nome": "Caxias do Sul", "uf": "RS", "is_principal": False},
]

# Referência de fallback utilizada apenas caso a API pública esteja indisponível no momento da coleta.
POPULACAO_FALLBACK: dict[str, int] = {
    "4209102": 654888,  # Joinville
    "4205407": 576361,  # Florianópolis
    "4202404": 380597,  # Blumenau
    "4113700": 577318,  # Londrina
    "4305108": 464215,  # Caxias do Sul
}


def coletar_populacao_ibge(
    codigos_ibge: list[str],
    ano_referencia: int = 2024,
) -> tuple[dict[str, int], dict[str, Any]]:
    """Consulta população estimada na API do IBGE (Tabela 6579)."""
    localidades = "|".join(codigos_ibge)
    # Tenta o ano solicitado e, se indisponível na série 6579, usa o último período disponível.
    periodos_tentativa = [str(ano_referencia), "-1"]
    raw_payload: Any = None
    periodo_efetivo = str(ano_referencia)

    for periodo in periodos_tentativa:
        url = f"{IBGE_API_BASE}/{periodo}/variaveis/9324"
        params = {"localidades": f"N6[{localidades}]"}
        try:
            response = requests.get(url, params=params, timeout=REQUEST_TIMEOUT_SECONDS)
            response.raise_for_status()
            data = response.json()
            if isinstance(data, list) and data:
                raw_payload = data
                periodo_efetivo = periodo
                break
        except (requests.RequestException, ValueError) as exc:
            logger.warning(
                "Falha ao consultar API IBGE tabela 6579 (período=%s): %s",
                periodo,
                exc,
            )

    populacao_por_municipio: dict[str, int] = {}
    if isinstance(raw_payload, list):
        try:
            resultados = raw_payload[0].get("resultados", [])
            series = resultados[0].get("series", []) if resultados else []
            for item in series:
                cod = str(item.get("localidade", {}).get("id", "")).strip()
                serie_valores = item.get("serie", {})
                if cod and isinstance(serie_valores, dict) and serie_valores:
                    ultimo_ano = sorted(serie_valores.keys())[-1]
                    valor_str = str(serie_valores[ultimo_ano]).strip()
                    if valor_str.isdigit():
                        populacao_por_municipio[cod] = int(valor_str)
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            logger.warning("Erro ao interpretar resposta da API do IBGE: %s", exc)

    # Garante preenchimento de contingência caso algum município falhe na resposta externa.
    for cod in codigos_ibge:
        if cod not in populacao_por_municipio and cod in POPULACAO_FALLBACK:
            populacao_por_municipio[cod] = POPULACAO_FALLBACK[cod]

    bronze_ibge = {
        "fonte": "IBGE_SIDRA_6579",
        "periodo_requisitado": periodo_efetivo,
        "coletado_em": datetime.now(timezone.utc).isoformat(),
        "populacao_extraida": populacao_por_municipio,
        "payload_bruto": raw_payload,
    }
    return populacao_por_municipio, bronze_ibge


def coletar_siconfi_dca(
    codigo_ibge: str,
    ano_exercicio: int,
    anexo: str,
) -> list[dict[str, Any]]:
    """Consulta um anexo específico da DCA na API do Siconfi para um município."""
    params = {
        "an_exercicio": ano_exercicio,
        "no_anexo": anexo,
        "id_ente": codigo_ibge,
    }
    try:
        response = requests.get(
            SICONFI_DCA_URL,
            params=params,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        payload = response.json()
        items = payload.get("items", []) if isinstance(payload, dict) else []
        return items if isinstance(items, list) else []
    except (requests.RequestException, ValueError) as exc:
        logger.warning(
            "Falha ao consultar Siconfi DCA (ente=%s, ano=%s, anexo=%s): %s",
            codigo_ibge,
            ano_exercicio,
            anexo,
            exc,
        )
        return []


def _extrair_metrica_anexo_ic(items: list[dict[str, Any]]) -> float:
    """Extrai Receitas Orçamentárias Realizadas (Anexo I-C)."""
    if not items:
        return 0.0
    df = pd.DataFrame(items)
    if df.empty or "valor" not in df.columns:
        return 0.0

    df["valor"] = pd.to_numeric(df["valor"], errors="coerce").fillna(0.0)
    coluna_col = df.get("coluna", pd.Series(dtype=str)).astype(str).str.lower()
    conta_col = df.get("conta", pd.Series(dtype=str)).astype(str).str.lower()

    filtro_realizada = coluna_col.str.contains("receitas brutas realizadas|realizadas", regex=True)
    filtro_total = conta_col.str.contains("total das receitas|receitas \\(exceto intra", regex=True)

    selecionadas = df[filtro_realizada & filtro_total]
    if not selecionadas.empty:
        return float(selecionadas["valor"].max())

    # Fallback: soma receitas correntes + capital quando linha total não aparece com rótulo padrão.
    filtro_cc = filtro_realizada & conta_col.str.contains(
        "^receitas correntes$|^receitas de capital$",
        regex=True,
    )
    if not df[filtro_cc].empty:
        return float(df.loc[filtro_cc, "valor"].sum())

    return float(df.loc[filtro_realizada, "valor"].max()) if filtro_realizada.any() else 0.0


def _extrair_metrica_anexo_id(items: list[dict[str, Any]]) -> tuple[float, float]:
    """Extrai Despesa Total Empenhada e Investimentos (Anexo I-D)."""
    if not items:
        return 0.0, 0.0
    df = pd.DataFrame(items)
    if df.empty or "valor" not in df.columns:
        return 0.0, 0.0

    df["valor"] = pd.to_numeric(df["valor"], errors="coerce").fillna(0.0)
    coluna_col = df.get("coluna", pd.Series(dtype=str)).astype(str).str.lower()
    conta_col = df.get("conta", pd.Series(dtype=str)).astype(str).str.lower()

    filtro_empenhada = coluna_col.str.contains("despesas empenhadas|empenhadas", regex=True)

    filtro_total = filtro_empenhada & conta_col.str.contains(
        "total das despesas|despesas \\(exceto intra",
        regex=True,
    )
    if not df[filtro_total].empty:
        despesa_total = float(df.loc[filtro_total, "valor"].max())
    else:
        filtro_cc = filtro_empenhada & conta_col.str.contains(
            "^despesas correntes$|^despesas de capital$",
            regex=True,
        )
        despesa_total = (
            float(df.loc[filtro_cc, "valor"].sum())
            if filtro_cc.any()
            else (float(df.loc[filtro_empenhada, "valor"].max()) if filtro_empenhada.any() else 0.0)
        )

    filtro_inv = filtro_empenhada & conta_col.str.contains("investimentos", regex=True)
    investimentos = float(df.loc[filtro_inv, "valor"].max()) if filtro_inv.any() else 0.0
    return despesa_total, investimentos


def _extrair_subfuncao_126_anexo_ie(items: list[dict[str, Any]]) -> float:
    """Extrai despesa empenhada na Subfunção 126 — Tecnologia da Informação (Anexo I-E)."""
    if not items:
        return 0.0
    df = pd.DataFrame(items)
    if df.empty or "valor" not in df.columns:
        return 0.0

    df["valor"] = pd.to_numeric(df["valor"], errors="coerce").fillna(0.0)
    coluna_col = df.get("coluna", pd.Series(dtype=str)).astype(str).str.lower()
    conta_col = df.get("conta", pd.Series(dtype=str)).astype(str).str.lower()
    cod_conta_col = df.get("cod_conta", pd.Series(dtype=str)).astype(str).str.lower()

    filtro_empenhada = coluna_col.str.contains("despesas empenhadas|empenhadas", regex=True)
    filtro_126 = (
        conta_col.str.contains("126|tecnologia da informa", regex=True)
        | cod_conta_col.str.contains("126", regex=False)
    )

    selecionadas = df[filtro_empenhada & filtro_126]
    if not selecionadas.empty:
        return float(selecionadas["valor"].sum())
    return 0.0


def executar_coleta_ibge_siconfi(
    ano_referencia: int = 2023,
    incluir_faixa_500k_1m: bool = False,
) -> dict[str, Any]:
    """Executa coleta completa IBGE + Siconfi e grava camadas Bronze e Silver.

    Por padrão coleta os 5 municípios de referência; quando `incluir_faixa_500k_1m=True`,
    expande automaticamente para todos os municípios brasileiros da faixa 500 mil – 1 milhão hab.
    """
    DADOS_BRUTOS_DIR.mkdir(parents=True, exist_ok=True)
    if incluir_faixa_500k_1m:
        from ..benchmark import MUNICIPIOS_PUBLICOS_SEED

        municipios_alvo = [
            {
                "codigo_ibge": m["codigo_ibge"],
                "nome": m["nome"],
                "uf": m["uf"],
                "is_principal": m["is_principal"],
                "populacao_fallback": m["populacao_2024"],
            }
            for m in MUNICIPIOS_PUBLICOS_SEED
            if 500_000 <= int(m["populacao_2024"]) <= 1_000_000
        ]
    else:
        municipios_alvo = MUNICIPIOS_BENCHMARK

    codigos = [m["codigo_ibge"] for m in municipios_alvo]
    populacoes, bronze_ibge = coletar_populacao_ibge(codigos, ano_referencia=ano_referencia)

    bronze_siconfi: dict[str, Any] = {}
    linhas_silver: list[dict[str, Any]] = []

    for municipio in municipios_alvo:
        cod = municipio["codigo_ibge"]
        nome = municipio["nome"]
        uf = municipio["uf"]
        pop = populacoes.get(
            cod,
            int(municipio.get("populacao_fallback") or POPULACAO_FALLBACK.get(cod, 1)),
        )

        anexo_ic = coletar_siconfi_dca(cod, ano_referencia, "DCA-Anexo I-C")
        anexo_id = coletar_siconfi_dca(cod, ano_referencia, "DCA-Anexo I-D")
        anexo_ie = coletar_siconfi_dca(cod, ano_referencia, "DCA-Anexo I-E")

        bronze_siconfi[cod] = {
            "municipio": nome,
            "uf": uf,
            "ano_referencia": ano_referencia,
            "anexo_ic_count": len(anexo_ic),
            "anexo_id_count": len(anexo_id),
            "anexo_ie_count": len(anexo_ie),
            "anexo_ic": anexo_ic,
            "anexo_id": anexo_id,
            "anexo_ie": anexo_ie,
        }

        receita_total = _extrair_metrica_anexo_ic(anexo_ic)
        despesa_total, investimentos = _extrair_metrica_anexo_id(anexo_id)
        despesa_ti_126 = _extrair_subfuncao_126_anexo_ie(anexo_ie)

        receita_per_capita = round(receita_total / pop, 2) if pop > 0 else 0.0
        despesa_per_capita = round(despesa_total / pop, 2) if pop > 0 else 0.0
        investimento_per_capita = round(investimentos / pop, 2) if pop > 0 else 0.0
        despesa_ti_per_capita = round(despesa_ti_126 / pop, 2) if pop > 0 else 0.0
        pct_ti_126 = (
            round((despesa_ti_126 / despesa_total) * 100.0, 4) if despesa_total > 0 else 0.0
        )

        linhas_silver.append(
            {
                "codigo_ibge": cod,
                "municipio": nome,
                "uf": uf,
                "ano_referencia": ano_referencia,
                "populacao_estimada": pop,
                "receita_orcamentaria_total": round(receita_total, 2),
                "despesa_empenhada_total": round(despesa_total, 2),
                "investimentos_empenhados": round(investimentos, 2),
                "despesa_subfuncao_126_ti": round(despesa_ti_126, 2),
                "receita_per_capita": receita_per_capita,
                "despesa_per_capita": despesa_per_capita,
                "investimento_per_capita": investimento_per_capita,
                "despesa_ti_per_capita": despesa_ti_per_capita,
                "pct_despesa_subfuncao_126_ti": pct_ti_126,
                "fonte": "IBGE (Tab. 6579) + Siconfi (DCA I-C/I-D/I-E)",
            }
        )

    bronze_doc = {
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "ano_referencia": ano_referencia,
        "ibge": bronze_ibge,
        "siconfi": bronze_siconfi,
    }
    BRONZE_PATH.write_text(
        json.dumps(bronze_doc, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    df_silver = pd.DataFrame(linhas_silver)
    df_silver.to_csv(SILVER_ONDA1_PATH, index=False, encoding="utf-8")

    logger.info(
        "Coleta Onda 1 concluída: %d municípios gravados em %s",
        len(df_silver),
        SILVER_ONDA1_PATH,
    )
    return {
        "bronze_path": str(BRONZE_PATH),
        "silver_path": str(SILVER_ONDA1_PATH),
        "registros": len(df_silver),
        "ano_referencia": ano_referencia,
    }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    resultado = executar_coleta_ibge_siconfi()
    print(json.dumps(resultado, ensure_ascii=False, indent=2))
