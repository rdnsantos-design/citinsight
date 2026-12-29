"""Seed idempotente das 24 secretarias e entidades de Joinville (IBGE 4209102)."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from sqlalchemy.orm import Session


SECRETARIAS_JOINVILLE_SEED: tuple[dict[str, Any], ...] = (
    # Administração Direta (21 unidades — SITEC como unidade de referência)
    {"sigla": "SITEC", "nome": "Pasta de Inovação e Tecnologia", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SAP", "nome": "Pasta de Administração e Planejamento", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SGP", "nome": "Pasta de Gestão de Pessoas", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEGOV", "nome": "Pasta de Governo", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SECOM", "nome": "Pasta de Comunicação", "tipo": "DIRETA", "ativa": True},
    {"sigla": "PGM", "nome": "Procuradoria-Geral do Município", "tipo": "DIRETA", "ativa": True},
    {"sigla": "CGM", "nome": "Controladoria-Geral do Município", "tipo": "DIRETA", "ativa": True},
    {"sigla": "GAP", "nome": "Gabinete do Prefeito", "tipo": "DIRETA", "ativa": True},
    {"sigla": "GVP", "nome": "Gabinete do Vice-Prefeito", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SES", "nome": "Pasta da Saúde", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SED", "nome": "Pasta de Educação", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEFAZ", "nome": "Pasta da Fazenda", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEINFRA", "nome": "Pasta de Infraestrutura Urbana", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SAMA", "nome": "Pasta de Meio Ambiente", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SDE", "nome": "Pasta de Desenvolvimento Econômico", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEPUR", "nome": "Pasta de Pesquisa e Planejamento Urbano", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEPROT", "nome": "Pasta de Proteção Civil e Segurança Pública", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SAS", "nome": "Pasta de Assistência Social", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SEHAB", "nome": "Pasta de Habitação", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SECULT", "nome": "Pasta de Cultura e Turismo", "tipo": "DIRETA", "ativa": True},
    {"sigla": "SESPORTE", "nome": "Pasta de Esportes", "tipo": "DIRETA", "ativa": True},
    # Administração Indireta (3 entidades)
    {"sigla": "CAJ", "nome": "Companhia Águas de Joinville", "tipo": "INDIRETA", "ativa": True},
    {"sigla": "DETRANS", "nome": "Departamento de Trânsito de Joinville", "tipo": "INDIRETA", "ativa": True},
    {
        "sigla": "IPREVILLE",
        "nome": "Instituto de Previdência Social dos Servidores Públicos do Município de Joinville",
        "tipo": "INDIRETA",
        "ativa": True,
    },
)

# Pastas que saíram do sistema. O cadastro antigo fica no banco, desativado, e some das telas,
# das contagens e das corresponsabilidades. Para trazer de volta, tirar daqui e pôr no catálogo acima.
# HMSJ: Hospital Municipal São José, em estatização (Rodrigo, 28/12/2026).
PASTAS_RETIRADAS: frozenset[str] = frozenset({"HMSJ"})


def seed_secretarias(db: Session) -> dict[str, int]:
    """Popula as 24 secretarias de Joinville via SQLAlchemy ORM de forma 100% idempotente.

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

    desativadas = (
        db.query(Secretaria)
        .filter(Secretaria.sigla.in_(PASTAS_RETIRADAS), Secretaria.ativa.is_(True))
        .update({"ativa": False}, synchronize_session=False)
    )

    if inseridas > 0 or desativadas > 0:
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

    for sigla in PASTAS_RETIRADAS:
        cur.execute("UPDATE secretarias SET ativa = 0 WHERE sigla = ? AND ativa = 1", (sigla,))
    conn.commit()

    cur.execute("SELECT COUNT(*) FROM secretarias")
    total = int(cur.fetchone()[0])
    return {
        "total": total,
        "inseridas": inseridas,
        "existentes": total - inseridas,
    }


# Mapeamento oficial dos 15 indicadores canônicos dos 7 índices às 24 Pastas de Joinville (IBGE 4209102).
# 1 Pasta responsável principal + 0..N Pastas corresponsáveis (sem inventar scores ou metas numéricas).
GOVERNANCA_INDICADORES_CANONICOS_SEED: tuple[dict[str, Any], ...] = (
    # TORRE 1 — Serviços Urbanos & Bem-Estar (7)
    {
        "indicador_codigo": "agua_tratada",
        "pasta_principal_sigla": "CAJ",
        "pastas_corresponsaveis": ["SAMA", "SEINFRA"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Saneamento).",
    },
    {
        "indicador_codigo": "esgoto_tratado",
        "pasta_principal_sigla": "CAJ",
        "pastas_corresponsaveis": ["SAMA", "SEINFRA"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Saneamento).",
    },
    {
        "indicador_codigo": "coleta_seletiva",
        "pasta_principal_sigla": "SAMA",
        "pastas_corresponsaveis": ["SEINFRA"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Meio Ambiente).",
    },
    {
        "indicador_codigo": "ideb_iniciais",
        "pasta_principal_sigla": "SED",
        "pastas_corresponsaveis": ["SITEC"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Educação).",
    },
    {
        "indicador_codigo": "cobertura_creche",
        "pasta_principal_sigla": "SED",
        "pastas_corresponsaveis": ["SEINFRA", "SAS"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Educação).",
    },
    {
        "indicador_codigo": "mortalidade_infantil",
        "pasta_principal_sigla": "SES",
        "pastas_corresponsaveis": [],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Saúde).",
    },
    {
        "indicador_codigo": "investimento_pc",
        "pasta_principal_sigla": "SEFAZ",
        "pastas_corresponsaveis": ["SEGOV", "GAP"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 1 — Gestão Fiscal).",
    },
    # TORRE 2 — Tecnologia & Cidades Inteligentes (8)
    {
        "indicador_codigo": "servicos_online",
        "pasta_principal_sigla": "SITEC",
        "pastas_corresponsaveis": ["SEGOV", "SECOM"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Governança Digital).",
    },
    {
        "indicador_codigo": "protocolos_digitais",
        "pasta_principal_sigla": "SITEC",
        "pastas_corresponsaveis": ["SAP", "SEGOV"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Governança Digital).",
    },
    {
        "indicador_codigo": "datasets_abertos",
        "pasta_principal_sigla": "SITEC",
        "pastas_corresponsaveis": ["CGM", "SECOM"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Transparência e Dados Abertos).",
    },
    {
        "indicador_codigo": "led_telegestao",
        "pasta_principal_sigla": "SEINFRA",
        "pastas_corresponsaveis": ["SITEC", "SEPROT"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Energia e Infraestrutura Inteligente).",
    },
    {
        "indicador_codigo": "banda_larga_5g",
        "pasta_principal_sigla": "SITEC",
        "pastas_corresponsaveis": ["SDE", "SEPUR"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Conectividade).",
    },
    {
        "indicador_codigo": "prontuario_eletronico",
        "pasta_principal_sigla": "SES",
        "pastas_corresponsaveis": ["SITEC"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Saúde Digital).",
    },
    {
        "indicador_codigo": "cameras_lpr",
        "pasta_principal_sigla": "SEPROT",
        "pastas_corresponsaveis": ["DETRANS", "SITEC"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Segurança Inteligente).",
    },
    {
        "indicador_codigo": "tempo_empresas",
        "pasta_principal_sigla": "SDE",
        "pastas_corresponsaveis": ["SITEC", "SEFAZ", "SEPUR"],
        "observacao_metodologica": "Indicador canônico dos 7 índices (Torre 2 — Ambiente de Negócios).",
    },
)


def seed_governanca_indicadores_canonicos(
    db: Session,
    municipio_ibge: str = "4209102",
    safra_referencia: str = "2024",
) -> dict[str, int]:
    """Popula de forma idempotente os 15 vínculos de governança dos indicadores canônicos via ORM."""
    from ..models import IndicadorGovernanca, Secretaria

    id_por_sigla = {
        str(sigla).strip().upper(): int(sec_id)
        for sec_id, sigla in db.query(Secretaria.id, Secretaria.sigla).all()
    }

    existentes_codigos = {
        str(cod).strip()
        for (cod,) in (
            db.query(IndicadorGovernanca.indicador_codigo)
            .filter(
                IndicadorGovernanca.municipio_ibge == municipio_ibge,
                IndicadorGovernanca.safra_referencia == safra_referencia,
            )
            .all()
        )
    }

    inseridos = 0
    agora = datetime.now(timezone.utc)
    for item in GOVERNANCA_INDICADORES_CANONICOS_SEED:
        cod = str(item["indicador_codigo"]).strip()
        if cod in existentes_codigos:
            continue
        principal_sigla = str(item["pasta_principal_sigla"]).strip().upper()
        principal_id = id_por_sigla.get(principal_sigla)
        if principal_id is None:
            raise ValueError(
                f"Pasta principal '{principal_sigla}' não encontrada na tabela secretarias."
            )
        corresponsaveis = [str(c).strip().upper() for c in item.get("pastas_corresponsaveis", [])]
        for corr in corresponsaveis:
            if corr not in id_por_sigla:
                raise ValueError(
                    f"Pasta corresponsável '{corr}' não encontrada na tabela secretarias."
                )

        db.add(
            IndicadorGovernanca(
                indicador_codigo=cod,
                municipio_ibge=municipio_ibge,
                safra_referencia=safra_referencia,
                secretaria_responsavel_id=principal_id,
                secretarias_corresponsaveis=corresponsaveis,
                observacao_metodologica=item.get("observacao_metodologica"),
                updated_at=agora,
            )
        )
        existentes_codigos.add(cod)
        inseridos += 1

    if inseridos > 0:
        db.commit()

    total_canonicos = len(GOVERNANCA_INDICADORES_CANONICOS_SEED)
    return {
        "total": total_canonicos,
        "inseridos": inseridos,
        "existentes": total_canonicos - inseridos,
    }


def seed_governanca_indicadores_canonicos_sqlite(
    conn: sqlite3.Connection,
    municipio_ibge: str = "4209102",
    safra_referencia: str = "2024",
) -> dict[str, int]:
    """Versão SQLite pura e idempotente do seed dos 15 vínculos canônicos em indicador_governanca."""
    import json

    cur = conn.cursor()
    cur.execute("SELECT id, sigla FROM secretarias")
    id_por_sigla = {str(row[1]).strip().upper(): int(row[0]) for row in cur.fetchall()}

    cur.execute(
        """
        SELECT indicador_codigo
        FROM indicador_governanca
        WHERE municipio_ibge = ? AND safra_referencia = ?
        """,
        (municipio_ibge, safra_referencia),
    )
    existentes_codigos = {str(row[0]).strip() for row in cur.fetchall()}

    inseridos = 0
    agora = datetime.now(timezone.utc).isoformat()
    for item in GOVERNANCA_INDICADORES_CANONICOS_SEED:
        cod = str(item["indicador_codigo"]).strip()
        if cod in existentes_codigos:
            continue
        principal_sigla = str(item["pasta_principal_sigla"]).strip().upper()
        principal_id = id_por_sigla.get(principal_sigla)
        if principal_id is None:
            raise ValueError(
                f"Pasta principal '{principal_sigla}' não encontrada na tabela secretarias."
            )
        corresponsaveis = [str(c).strip().upper() for c in item.get("pastas_corresponsaveis", [])]
        for corr in corresponsaveis:
            if corr not in id_por_sigla:
                raise ValueError(
                    f"Pasta corresponsável '{corr}' não encontrada na tabela secretarias."
                )

        cur.execute(
            """
            INSERT INTO indicador_governanca (
                indicador_codigo,
                municipio_ibge,
                safra_referencia,
                secretaria_responsavel_id,
                secretarias_corresponsaveis,
                observacao_metodologica,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                cod,
                municipio_ibge,
                safra_referencia,
                principal_id,
                json.dumps(corresponsaveis),
                item.get("observacao_metodologica"),
                agora,
            ),
        )
        existentes_codigos.add(cod)
        inseridos += 1

    if inseridos > 0:
        conn.commit()

    total_canonicos = len(GOVERNANCA_INDICADORES_CANONICOS_SEED)
    return {
        "total": total_canonicos,
        "inseridos": inseridos,
        "existentes": total_canonicos - inseridos,
    }


if __name__ == "__main__":
    from ..database import SessionLocal, init_db

    init_db()
    session = SessionLocal()
    try:
        resultado = seed_secretarias(session)
        resultado_gov = seed_governanca_indicadores_canonicos(session)
        print(
            f"Seed secretarias concluído: total={resultado['total']} "
            f"(inseridas={resultado['inseridas']}, existentes={resultado['existentes']}); "
            f"governanca_canonicos={resultado_gov['total']} "
            f"(inseridos={resultado_gov['inseridos']}, existentes={resultado_gov['existentes']})"
        )
    finally:
        session.close()

