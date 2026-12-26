"""Códigos de acesso compartilhados, lidos de variáveis de ambiente do servidor."""

from __future__ import annotations

import hmac
import os
from urllib.parse import unquote

from fastapi import Depends, Header, HTTPException

from .database import DATABASE_URL

TAMANHO_MINIMO_CODIGO = 12


def banco_local() -> bool:
    return DATABASE_URL.startswith("sqlite")


def codigos_exigidos() -> bool:
    """Interruptor geral dos códigos do consultor e das metas. Desligado enquanto só há um usuário."""
    return os.getenv("EXIGIR_CODIGOS", "").strip().lower() in {"sim", "true", "1"}


def codigo_configurado(variavel: str) -> str:
    """Um código curto é tratado como ausente, para não ser adivinhado."""
    codigo = os.getenv(variavel, "").strip()
    return codigo if len(codigo) >= TAMANHO_MINIMO_CODIGO else ""


def codigo_confere(recebido: str | None, esperado: str) -> bool:
    # A tela envia o código com percent-encoding, porque cabeçalhos HTTP não aceitam todos os acentos.
    limpo = unquote(recebido or "").strip()
    return hmac.compare_digest(limpo.encode("utf-8"), esperado.encode("utf-8"))


def pode_ler_metas(
    x_assistente_codigo: str | None = Header(default=None, alias="X-Assistente-Codigo"),
    x_metas_codigo: str | None = Header(default=None, alias="X-Metas-Codigo"),
) -> bool:
    """Lê as metas quem tem o código do consultor ou o da equipe central, quando são exigidos."""
    if not codigos_exigidos():
        return True
    codigo_leitura = codigo_configurado("ASSISTENTE_CODIGO")
    if not codigo_leitura and banco_local():
        return True
    return any(
        esperado and codigo_confere(recebido, esperado)
        for recebido, esperado in (
            (x_assistente_codigo, codigo_leitura),
            (x_metas_codigo, codigo_configurado("METAS_CODIGO")),
        )
    )


def exigir_leitura_metas(liberada: bool = Depends(pode_ler_metas)) -> None:
    if not liberada:
        raise HTTPException(status_code=401, detail="Código inválido ou ausente.")
