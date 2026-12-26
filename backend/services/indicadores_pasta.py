"""Indicadores de cada Pasta com valor e fonte, lidos de docs/knowledge/indicadores."""

from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

INDICADORES_DIR = Path(__file__).resolve().parents[2] / "docs" / "knowledge" / "indicadores"
_SIGLA_REGEX = re.compile(r"^[A-Z0-9_-]{1,24}$")


@lru_cache(maxsize=32)
def listar_indicadores(pasta_sigla: str) -> tuple[dict[str, Any], ...]:
    """Indicadores da Pasta com valor e fonte; vazio quando ela ainda não foi preparada."""
    if not _SIGLA_REGEX.fullmatch(pasta_sigla):
        return ()
    caminho = INDICADORES_DIR / f"{pasta_sigla.lower()}.json"
    if not caminho.is_file():
        return ()
    return tuple(json.loads(caminho.read_text(encoding="utf-8")))
