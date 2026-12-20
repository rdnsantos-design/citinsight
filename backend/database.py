"""Configuração de conexão SQLAlchemy para o CitInsight."""

from __future__ import annotations

import os
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

DEFAULT_DATABASE_URL = "sqlite:///./joinville_hub.db"
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL).strip() or DEFAULT_DATABASE_URL

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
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
    """Cria automaticamente todas as tabelas registradas no metadata."""
    # Importação local evita dependência circular durante o carregamento do módulo.
    from . import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
