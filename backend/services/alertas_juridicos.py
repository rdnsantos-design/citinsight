"""Alertas jurídicos do módulo: decisão que pode atingir uma regra e o que ela proíbe concluir."""

from __future__ import annotations

from typing import Any

from .arrecadacao_complementos import PASTA_DADOS, ler

CAMINHO_ALERTAS = PASTA_DADOS / "alertas_juridicos.json"


def alertas_da_cidade(codigo: str, tributo: str | None = None) -> list[dict[str, Any]]:
    """Só os alertas escritos para a cidade: a decisão vale para o país, a leitura da lei é local."""
    return [
        {k: v for k, v in a.items() if k != "cidades"} | {"na_cidade": a["cidades"][codigo]}
        for a in ler(CAMINHO_ALERTAS)["alertas"]
        if codigo in a["cidades"] and (tributo is None or a["tributo"] == tributo)
    ]
