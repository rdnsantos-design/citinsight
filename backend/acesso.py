"""Códigos de acesso compartilhados, lidos de variáveis de ambiente do servidor."""

from __future__ import annotations

import hmac
import os
from urllib.parse import unquote

TAMANHO_MINIMO_CODIGO = 12


def codigo_configurado(variavel: str) -> str:
    """Um código curto é tratado como ausente, para não ser adivinhado."""
    codigo = os.getenv(variavel, "").strip()
    return codigo if len(codigo) >= TAMANHO_MINIMO_CODIGO else ""


def codigo_confere(recebido: str | None, esperado: str) -> bool:
    # A tela envia o código com percent-encoding, porque cabeçalhos HTTP não aceitam todos os acentos.
    limpo = unquote(recebido or "").strip()
    return hmac.compare_digest(limpo.encode("utf-8"), esperado.encode("utf-8"))
