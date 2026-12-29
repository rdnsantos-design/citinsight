"""Configuração de conexão SQLAlchemy para o CitInsight (PostgreSQL + fallback SQLite)."""

from __future__ import annotations

import os
from collections.abc import Generator
from typing import Any

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

DEFAULT_DATABASE_URL = "sqlite:///./joinville_hub.db"


def normalize_database_url(raw_url: str | None) -> str:
    """Normaliza DATABASE_URL para SQLAlchemy 2.x + psycopg v3 (Neon / Render / Python 3.14).

    - Aplica fallback seguro para SQLite local quando vazia/ausente.
    - Converte `postgres://`, `postgresql://` e `postgresql+psycopg2://` para
      `postgresql+psycopg://`, preservando parâmetros como `?sslmode=require`.
    """
    cleaned = (raw_url or "").strip()
    if not cleaned:
        return DEFAULT_DATABASE_URL
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    if cleaned.startswith("postgresql+psycopg2://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql+psycopg2://") :]
    return cleaned


def build_engine_kwargs(database_url: str) -> dict[str, Any]:
    """Retorna argumentos de engine adequados para SQLite local ou PostgreSQL cloud."""
    if database_url.startswith("sqlite"):
        return {
            "connect_args": {"check_same_thread": False},
            "pool_pre_ping": True,
        }
    return {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }


DATABASE_URL = normalize_database_url(os.getenv("DATABASE_URL"))

engine = create_engine(
    DATABASE_URL,
    **build_engine_kwargs(DATABASE_URL),
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Classe base declarativa para os modelos ORM."""


def get_db() -> Generator[Session, None, None]:
    """Dependência FastAPI para fornecimento de sessão de banco de dados."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    """Cria as tabelas que faltam e ajusta as que já existem."""
    # Importação local evita dependência circular durante o carregamento do módulo.
    from . import models  # noqa: F401
    from .migracoes import aplicar_migracoes

    Base.metadata.create_all(bind=engine)
    aplicar_migracoes(engine)
