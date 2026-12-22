"""Serviço de leitura do Ranking Connected Smart Cities (2024 e 2026) e Matriz Unificada (IPS · IEGM · CSC).

Carrega o dataset estruturado gerado a partir dos relatórios oficiais em PDF do
Ranking Connected Smart Cities (Edições 2024 e 2026) e realiza a consolidação
unificada com o catálogo oficial do IPS Brasil (57 indicadores ativos em 2026)
e do IEGM Brasil (7 dimensões temáticas) — sem dependências externas ao Python stdlib.
"""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

from .planilhas_indices import CATALOGO_INDICADORES_IPS, DIMENSOES_IEGM

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "csc_matriz_data.json"


def _camel_to_snake(name: str) -> str:
    """Converte chaves camelCase (preservando tokens como top100_2026) em snake_case."""
    step1 = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", name)
    step2 = re.sub(r"([a-zA-Z])(202[0-9]|50|3|2|1)(?=_|$)", r"\1_\2", step1)
    return step2.lower().replace("__", "_")


def _normalizar_chaves(obj: Any) -> Any:
    """Converte recursivamente dicts para snake_case preservando valores."""
    if isinstance(obj, dict):
        return {_camel_to_snake(k): _normalizar_chaves(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_normalizar_chaves(item) for item in obj]
    return obj


@lru_cache(maxsize=1)
def _carregar_dataset() -> dict[str, Any]:
    if not DATA_FILE.exists():
        raise FileNotFoundError(
            f"Arquivo de dados CSC/Matriz não encontrado em {DATA_FILE}"
        )
    with DATA_FILE.open("r", encoding="utf-8") as fh:
        raw = json.load(fh)
    return _normalizar_chaves(raw)


def montar_resumo_csc(
    uf: str | None = None,
    regiao: str | None = None,
    eixo: str | None = None,
) -> dict[str, Any]:
    """Retorna o resumo oficial do Ranking CSC 2024 e 2026 com filtros opcionais."""
    dataset = _carregar_dataset()
    csc = dataset["csc"]

    top100: list[dict[str, Any]] = list(csc["top100_2026"])
    indicadores: list[dict[str, Any]] = list(csc["indicadores_2026"])
    eixos_2026: list[dict[str, Any]] = list(csc["eixos_2026"])

    uf_norm = uf.strip().upper() if uf else None
    regiao_norm = regiao.strip().lower() if regiao else None
    eixo_norm = eixo.strip().lower() if eixo else None

    if uf_norm:
        top100 = [item for item in top100 if str(item.get("uf", "")).upper() == uf_norm]
    if regiao_norm:
        top100 = [
            item
            for item in top100
            if str(item.get("regiao", "")).lower() == regiao_norm
        ]
    if eixo_norm:
        indicadores = [
            item
            for item in indicadores
            if eixo_norm in str(item.get("eixo", "")).lower()
        ]
        eixos_2026 = [
            item
            for item in eixos_2026
            if eixo_norm in str(item.get("nome", "")).lower()
            or eixo_norm == str(item.get("id", "")).lower()
        ]

    return {
        "metodologia": csc["metodologia"],
        "joinville_resumo": csc["joinville_resumo"],
        "top100_2026": top100,
        "total_top100_filtrado": len(top100),
        "eixos_2026": eixos_2026,
        "joinville_eixos_2024": csc["joinville_eixos_2024"],
        "indicadores_2026": indicadores,
        "total_indicadores_filtrado": len(indicadores),
        "filtros_aplicados": {
            "uf": uf_norm,
            "regiao": regiao,
            "eixo": eixo,
        },
    }


def montar_matriz_unificada(
    fonte: str | None = None,
    pasta: str | None = None,
    min_indices: int | None = None,
) -> dict[str, Any]:
    """Retorna a matriz unificada IPS Brasil 2026 · IEGM Brasil · CSC 2026."""
    if min_indices is not None and min_indices not in (1, 2, 3):
        raise ValueError("O parâmetro min_indices deve ser 1, 2 ou 3.")

    dataset = _carregar_dataset()
    matriz = dataset["matriz_unificada"]

    total_ips_catalogo = sum(
        1 for item in CATALOGO_INDICADORES_IPS if item.get("ativo_2026", True)
    )
    total_iegm_catalogo = len(DIMENSOES_IEGM)
    total_csc_catalogo = len(dataset["csc"]["indicadores_2026"])

    temas: list[dict[str, Any]] = list(matriz["temas"])

    fonte_norm = fonte.strip().lower() if fonte else None
    pasta_norm = pasta.strip().upper() if pasta else None

    if fonte_norm:
        temas = [
            t
            for t in temas
            if fonte_norm in str(t.get("fonte_normalizada", "")).lower()
            or any(
                fonte_norm in str(sec).lower()
                for sec in t.get("fontes_secundarias", [])
            )
        ]

    if pasta_norm:
        temas = [
            t
            for t in temas
            if str(t.get("pasta_principal", "")).upper() == pasta_norm
            or pasta_norm
            in [str(p).upper() for p in t.get("pastas_corresponsaveis", [])]
        ]

    if min_indices is not None:
        temas = [t for t in temas if int(t.get("qtd_indices", 0)) >= min_indices]

    return {
        "total_bruto": matriz["total_bruto"],
        "total_ips_ativos_2026": matriz["total_ips_ativos_2026"],
        "total_iegm_dimensoes": matriz["total_iegm_dimensoes"],
        "total_csc_2026": matriz["total_csc_2026"],
        "verificacao_catalogo": {
            "ips_ativos_2026_backend": total_ips_catalogo,
            "iegm_dimensoes_backend": total_iegm_catalogo,
            "csc_indicadores_2026_backend": total_csc_catalogo,
        },
        "total_temas_unicos": matriz["total_temas_unicos"],
        "reducao_coleta_pct": matriz["reducao_coleta_pct"],
        "temas_em_3_indices": matriz["temas_em_3_indices"],
        "temas_em_2_indices": matriz["temas_em_2_indices"],
        "temas_em_2_ou_mais": matriz["temas_em_2_ou_mais"],
        "temas_exclusivos_1_indice": matriz["temas_exclusivos_1_indice"],
        "temas": temas,
        "total_temas_filtrados": len(temas),
        "fontes_resumo": matriz["fontes_resumo"],
        "pastas_resumo": matriz["pastas_resumo"],
        "filtros_aplicados": {
            "fonte": fonte,
            "pasta": pasta_norm,
            "min_indices": min_indices,
        },
    }
