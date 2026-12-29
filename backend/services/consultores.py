"""Arquivo próprio de cada Pasta (docs/knowledge/consultores/<pasta>.json): contexto da IA, prova e testes."""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Mapping
from pathlib import Path
from typing import Any

CONSULTORES_DIR = Path(__file__).resolve().parents[2] / "docs" / "knowledge" / "consultores"
_MARCADOR = re.compile(r"\{(\w+):([^{}]+)\}")


def ler_consultores() -> dict[str, dict[str, Any]]:
    """Conteúdo de cada arquivo, pela sigla da Pasta."""
    return {
        caminho.stem.upper(): json.loads(caminho.read_text(encoding="utf-8"))
        for caminho in sorted(CONSULTORES_DIR.glob("*.json"))
    }


def montar_contextos(textos: Mapping[str, Callable[[str], str]]) -> dict[str, dict[str, Any]]:
    """Contexto das Pastas que o têm, com marcadores como {clp:Saneamento} trocados pelo dado atual."""

    def _preencher(valor: Any) -> Any:
        if not isinstance(valor, str):
            return valor
        return _MARCADOR.sub(lambda achado: textos[achado.group(1)](achado.group(2)), valor)

    return {
        sigla: {campo: _preencher(valor) for campo, valor in dados["contexto"].items()}
        for sigla, dados in ler_consultores().items()
        if "contexto" in dados
    }
