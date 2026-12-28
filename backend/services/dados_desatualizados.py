"""Dados que seguem à vista, mas estão velhos demais para apoiar uma decisão.

A lista fica em backend/data/dados_desatualizados.json, lida também pelas telas. Enquanto um dado
está CONGELADO, nenhuma proposta, meta, prioridade ou cobrança pode partir dele. SUBSTITUIDO quer
dizer que o site já usa um dado mais novo e só o índice publicado ainda carrega o antigo.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ARQUIVO = Path(__file__).resolve().parents[1] / "data" / "dados_desatualizados.json"
ITENS: list[dict[str, Any]] = json.loads(ARQUIVO.read_text(encoding="utf-8"))["itens"]
_CONGELADOS = {
    chave: item for item in ITENS if item["situacao"] == "CONGELADO" for chave in item["chaves"]
}


def dado_congelado(*chaves: str | None) -> dict[str, Any] | None:
    """Item congelado ligado a alguma das chaves (ponto da árvore, indicador ou prioridade)."""
    return next((_CONGELADOS[c] for c in chaves if c in _CONGELADOS), None)


def aviso_congelado(item: dict[str, Any]) -> str:
    return (
        f"O dado de “{item['assunto']}” é de {item['ano']} e está desatualizado. "
        "As ações que dependem dele estão congeladas até sair um número mais novo."
    )
