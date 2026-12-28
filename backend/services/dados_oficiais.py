"""Medições conferidas na fonte oficial, geradas por `backend.scripts.gerar_medicoes_oficiais`."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

CAMINHO_MEDICOES_OFICIAIS = (
    Path(__file__).resolve().parents[1] / "data" / "medicoes_oficiais.json"
)


@lru_cache(maxsize=1)
def _documento() -> dict[str, Any]:
    return json.loads(CAMINHO_MEDICOES_OFICIAIS.read_text(encoding="utf-8"))


def listar_medicoes_oficiais(codigo_ibge: str) -> list[tuple[str, int, float, str]]:
    """Retorna `(indicador_codigo, ano_referencia, valor, fonte)`; omite o que é `null` na fonte."""
    doc = _documento()

    def fonte(indicador: str, ano: str) -> str:
        info = doc["fontes"][indicador]
        return info.get("fonte_por_ano", {}).get(ano, info["fonte"])

    return [
        (indicador, int(ano), float(valor), fonte(indicador, ano))
        for indicador, por_ano in doc["medicoes"].get(codigo_ibge, {}).items()
        for ano, valor in por_ano.items()
        if valor is not None
    ]


def valor_oficial(codigo_ibge: str, indicador_codigo: str, ano: int) -> float | None:
    """Valor oficial do ano, ou `None` quando a fonte não traz o dado."""
    return _documento()["medicoes"].get(codigo_ibge, {}).get(indicador_codigo, {}).get(str(ano))


def populacao_oficial(codigo_ibge: str, ano: int) -> int | None:
    """Estimativa do IBGE para o ano, ou `None` quando o arquivo não traz o município."""
    return _documento().get("populacao", {}).get(codigo_ibge, {}).get(str(ano))


def indicadores_oficiais() -> frozenset[str]:
    """Indicadores cobertos pelo arquivo: para eles, só vale o que está na fonte."""
    return frozenset(_documento()["fontes"])
