"""Seed idempotente das 25 secretarias e entidades de Joinville (IBGE 4209102)."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from sqlalchemy.orm import Session


SECRETARIAS_JOINVILLE_SEED: tuple[dict[str, Any], ...] = (
    # Administração Direta (21 unidades — SITEC como unidade de referência)
    {"sigla": "SITEC", "nome": "Secretaria de Inovação e Tecnologia", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SAP", "nome": "Secretaria de Administração e Planejamento", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SGP", "nome": "Secretaria de Gestão de Pessoas", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEGOV", "nome": "Secretaria de Governo", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SECOM", "nome": "Secretaria de Comunicação", "tipo": "DIRETA", "ativa": True},
    {"sigla": "PGM", "nome": "Procuradoria-Geral do Município", "tipo": "DIRETA", "ativa": True},
    {"sigla": "CGM", "nome": "Controladoria-Geral do Município", "tipo": "DIRETA", "ativa": True},
    {"sigla": "GAP", "nome": "Gabinete do Prefeito", "tipo": "DIRETA", "ativa": True},
    {"sigla": "GVP", "nome": "Gabinete do Vice-Prefeito", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SES", "nome": "Secretaria da Saúde", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SED", "nome": "Secretaria de Educação", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEFAZ", "nome": "Secretaria da Fazenda", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEINFRA", "nome": "Secretaria de Infraestrutura Urbana", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SAMA", "nome": "Secretaria de Meio Ambiente", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SDE", "nome": "Secretaria de Desenvolvimento Econômico", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEPUR", "nome": "Secretaria de Pesquisa e Planejamento Urbano", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEPROT", "nome": "Secretaria de Proteção Civil e Segurança Pública", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SAS", "nome": "Secretaria de Assistência Social", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEHAB", "nome": "Secretaria de Habitação", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SECULT", "nome": "Secretaria de Cultura e Turismo", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SESPORTE", "nome": "Secretaria de Esportes", "tipo": "DIRETA", "ativa": True},
    # Administração Indireta (4 entidades)
    {"sigla": "CAJ", "nome": "Companhia Águas de Joinville", "tipo": "INDIRETA", "ativa": True},
    {"sigla": "DETRANS", "nome": "Departamento de Trânsito de Joinville", "tipo": "INDIRETA", "ativa": True},
    {"sigla": "HMSJ", "nome": "Hospital Municipal São José", "tipo": "INDIRETA", "ativa": True},
    {
        "sigla": "IPREVILLE",
        "nome": "Instituto de Previdência Social dos Servidores Públicos do Município de Joinville",
        "tipo": "INDIRETA",
        "ativa": True,
    },
)


def seed_secretarias(db: Session) -> dict[str, int]:
    """Popula as 25 secretarias de Joinville via SQLAlchemy ORM de forma 100% idempotente.

    Pode ser executado múltiplas vezes sem duplicar registros nem sobrescrever cadastros existentes.
    """
    from ..models import Secretaria

    siglas_existentes = {
        sigla for (sigla,) in db.query(Secretaria.sigla).all()
    }

    inseridas = 0
    agora = datetime.now(timezone.utc)
    for item in SECRETARIAS_JOINVILLE_SEED:
        sigla = str(item["sigla"]).strip().upper()
        if sigla in siglas_existentes:
            continue
        db.add(
            Secretaria(
                sigla=sigla,
                nome=str(item["nome"]).strip(),
                tipo=str(item["tipo"]).strip().upper(),
                ativa=bool(item.get("ativa", True)),
                created_at=agora,
            )
        )
        siglas_existentes.add(sigla)
        inseridas += 1

    if inseridas > 0:
        db.commit()

    total = db.query(Secretaria).count()
    return {
        "total": total,
        "inseridas": inseridas,
        "existentes": total - inseridas,
    }


def seed_secretarias_sqlite(conn: sqlite3.Connection) -> dict[str, int]:
    """Executa o mesmo seed idempotente diretamente em uma conexão SQLite (útil para testes stdlib)."""
    cur = conn.cursor()
    cur.execute("SELECT sigla FROM secretarias")
    siglas_existentes = {row[0] for row in cur.fetchall()}

    inseridas = 0
    agora = datetime.now(timezone.utc).isoformat()
    for item in SECRETARIAS_JOINVILLE_SEED:
        sigla = str(item["sigla"]).strip().upper()
        if sigla in siglas_existentes:
            continue
        cur.execute(
            """
            INSERT INTO secretarias (sigla, nome, tipo, ativa, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                sigla,
                str(item["nome"]).strip(),
                str(item["tipo"]).strip().upper(),
                1 if item.get("ativa", True) else 0,
                agora,
            ),
        )
        siglas_existentes.add(sigla)
        inseridas += 1

    if inseridas > 0:
        conn.commit()

    cur.execute("SELECT COUNT(*) FROM secretarias")
    total = int(cur.fetchone()[0])
    return {
        "total": total,
        "inseridas": inseridas,
        "existentes": total - inseridas,
    }


if __name__ == "__main__":
    from ..database import SessionLocal, init_db

    init_db()
    session = SessionLocal()
    try:
        resultado = seed_secretarias(session)
        print(
            f"Seed secretarias concluído: total={resultado['total']} "
            f"(inseridas={resultado['inseridas']}, existentes={resultado['existentes']})"
        )
    finally:
        session.close()
