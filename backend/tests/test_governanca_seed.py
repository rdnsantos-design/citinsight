"""Testes de idempotência do seed das 24 secretarias e schema de governança (PR 1)."""

from __future__ import annotations

import json
import sqlite3
import unittest

from backend.services.governanca_seed import (
    SECRETARIAS_JOINVILLE_SEED,
    seed_secretarias,
    seed_secretarias_sqlite,
)

try:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from backend.database import Base
    from backend.models import IndicadorGovernanca, Secretaria

    HAS_SQLALCHEMY = True
except ImportError:
    HAS_SQLALCHEMY = False


SIGLAS_DIRETA_ESPERADAS = {
    "SITEC",
    "SAP",
    "SGP",
    "SEGOV",
    "SECOM",
    "PGM",
    "CGM",
    "GAP",
    "GVP",
    "SES",
    "SED",
    "SEFAZ",
    "SEINFRA",
    "SAMA",
    "SDE",
    "SEPUR",
    "SEPROT",
    "SAS",
    "SEHAB",
    "SECULT",
    "SESPORTE",
}

SIGLAS_INDIRETA_ESPERADAS = {"CAJ", "DETRANS", "IPREVILLE"}
SIGLAS_ESPERADAS = SIGLAS_DIRETA_ESPERADAS | SIGLAS_INDIRETA_ESPERADAS


class TestGovernancaSecretariasSeed(unittest.TestCase):
    """Valida cadastro, integridade referencial e idempotência do seed de 24 secretarias."""

    def test_catalogo_possui_exatamente_24_secretarias(self) -> None:
        self.assertEqual(len(SECRETARIAS_JOINVILLE_SEED), 24)
        siglas = {item["sigla"] for item in SECRETARIAS_JOINVILLE_SEED}
        self.assertEqual(siglas, SIGLAS_ESPERADAS)
        self.assertIn("SITEC", siglas)

        diretas = {item["sigla"] for item in SECRETARIAS_JOINVILLE_SEED if item["tipo"] == "DIRETA"}
        indiretas = {
            item["sigla"] for item in SECRETARIAS_JOINVILLE_SEED if item["tipo"] == "INDIRETA"
        }
        self.assertEqual(diretas, SIGLAS_DIRETA_ESPERADAS)
        self.assertEqual(indiretas, SIGLAS_INDIRETA_ESPERADAS)

    def test_seed_secretarias_idempotente_duas_execucoes_sqlite(self) -> None:
        conn = sqlite3.connect(":memory:")
        try:
            conn.execute("PRAGMA foreign_keys = ON")
            conn.executescript(
                """
                CREATE TABLE secretarias (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sigla VARCHAR(20) NOT NULL UNIQUE,
                    nome VARCHAR(160) NOT NULL,
                    tipo VARCHAR(16) NOT NULL CHECK (tipo IN ('DIRETA', 'INDIRETA')),
                    ativa BOOLEAN NOT NULL DEFAULT 1,
                    created_at TIMESTAMP NOT NULL
                );

                CREATE TABLE indicador_governanca (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    indicador_codigo VARCHAR(80) NOT NULL,
                    municipio_ibge VARCHAR(7) NOT NULL DEFAULT '4209102',
                    safra_referencia VARCHAR(20) NOT NULL DEFAULT '2024',
                    secretaria_responsavel_id INTEGER NOT NULL REFERENCES secretarias(id),
                    secretarias_corresponsaveis JSON NOT NULL DEFAULT '[]',
                    observacao_metodologica TEXT,
                    updated_at TIMESTAMP NOT NULL,
                    UNIQUE (indicador_codigo, municipio_ibge, safra_referencia)
                );
                """
            )

            primeira = seed_secretarias_sqlite(conn)
            self.assertEqual(primeira, {"total": 24, "inseridas": 24, "existentes": 0})

            segunda = seed_secretarias_sqlite(conn)
            self.assertEqual(segunda, {"total": 24, "inseridas": 0, "existentes": 24})

            cur = conn.cursor()
            cur.execute("SELECT sigla, tipo, ativa FROM secretarias")
            linhas = cur.fetchall()
            self.assertEqual(len(linhas), 24)
            self.assertEqual({r[0] for r in linhas}, SIGLAS_ESPERADAS)
            self.assertTrue(all(r[2] == 1 for r in linhas))

            # Valida vínculo FK de indicador_governanca apontando para SITEC com corresponsáveis JSON
            cur.execute("SELECT id FROM secretarias WHERE sigla = ?", ("SITEC",))
            sitec_id = cur.fetchone()[0]
            cur.execute(
                """
                INSERT INTO indicador_governanca (
                    indicador_codigo,
                    safra_referencia,
                    secretaria_responsavel_id,
                    secretarias_corresponsaveis,
                    observacao_metodologica,
                    updated_at
                ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                """,
                (
                    "PCT_DESPESA_TI_SUBFUNCAO_126",
                    "2024",
                    sitec_id,
                    json.dumps(["SAP", "SEFAZ"]),
                    "Caixa C: Centralizado/Subfunção 126 sem duplicação.",
                ),
            )
            conn.commit()

            cur.execute(
                """
                SELECT municipio_ibge, secretaria_responsavel_id, secretarias_corresponsaveis
                FROM indicador_governanca
                WHERE indicador_codigo = ?
                """,
                ("PCT_DESPESA_TI_SUBFUNCAO_126",),
            )
            row_gov = cur.fetchone()
            self.assertEqual(row_gov[0], "4209102")
            self.assertEqual(row_gov[1], sitec_id)
            self.assertEqual(json.loads(row_gov[2]), ["SAP", "SEFAZ"])
        finally:
            conn.close()

    @unittest.skipUnless(HAS_SQLALCHEMY, "SQLAlchemy não instalado neste ambiente")
    def test_pasta_retirada_e_desativada_no_banco_que_ja_existe(self) -> None:
        """O banco publicado já tem o Hospital São José: ele sai das telas sem ser apagado."""
        from datetime import datetime, timezone

        from backend.services.governanca import montar_detalhe_secretaria, montar_lista_secretarias

        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=engine)
        db = sessionmaker(bind=engine)()
        try:
            db.add(
                Secretaria(
                    sigla="HMSJ",
                    nome="Hospital Municipal São José",
                    tipo="INDIRETA",
                    ativa=True,
                    created_at=datetime.now(timezone.utc),
                )
            )
            db.commit()
            seed_secretarias(db)
            seed_secretarias(db)

            linhas = [
                {"id": s.id, "sigla": s.sigla, "nome": s.nome, "tipo": s.tipo, "ativa": s.ativa}
                for s in db.query(Secretaria).all()
            ]
            self.assertEqual(len(linhas), 25)
            gov = [
                {
                    "id": 1,
                    "indicador_codigo": "mortalidade_infantil",
                    "secretaria_responsavel_id": next(s["id"] for s in linhas if s["sigla"] == "SES"),
                    "secretarias_corresponsaveis": ["HMSJ", "SAS"],
                }
            ]
            lista = montar_lista_secretarias(linhas, gov)
            self.assertEqual({s["sigla"] for s in lista}, SIGLAS_ESPERADAS)
            self.assertIsNone(montar_detalhe_secretaria("HMSJ", linhas, gov))
            ses = montar_detalhe_secretaria("SES", linhas, gov)
            self.assertEqual(ses["indicadores"][0]["secretarias_corresponsaveis"], ["SAS"])
        finally:
            db.close()
            engine.dispose()

    @unittest.skipUnless(HAS_SQLALCHEMY, "SQLAlchemy não instalado neste ambiente")
    def test_seed_secretarias_idempotente_sqlalchemy_orm(self) -> None:
        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=engine)
        SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=engine)

        db = SessionTesting()
        try:
            primeira = seed_secretarias(db)
            self.assertEqual(primeira, {"total": 24, "inseridas": 24, "existentes": 0})

            segunda = seed_secretarias(db)
            self.assertEqual(segunda, {"total": 24, "inseridas": 0, "existentes": 24})

            self.assertEqual(db.query(Secretaria).count(), 24)
            sitec = db.query(Secretaria).filter(Secretaria.sigla == "SITEC").one()
            self.assertEqual(sitec.tipo, "DIRETA")
            self.assertTrue(sitec.ativa)

            gov = IndicadorGovernanca(
                indicador_codigo="PCT_DESPESA_TI_SUBFUNCAO_126",
                safra_referencia="2024",
                secretaria_responsavel_id=sitec.id,
                secretarias_corresponsaveis=["SAP", "SEFAZ"],
                observacao_metodologica="Caixa C: Centralizado/Subfunção 126 sem duplicação.",
            )
            db.add(gov)
            db.commit()
            db.refresh(gov)

            self.assertEqual(gov.municipio_ibge, "4209102")
            self.assertEqual(gov.secretaria_responsavel.sigla, "SITEC")
            self.assertEqual(gov.secretarias_corresponsaveis, ["SAP", "SEFAZ"])
        finally:
            db.close()
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
