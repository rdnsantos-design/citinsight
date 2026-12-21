"""Testes dos endpoints somente leitura de governança por secretarias (PR 2)."""

from __future__ import annotations

import ast
import json
import pathlib
import sqlite3
import unittest
from typing import Any

from backend.services.governanca import (
    montar_detalhe_secretaria,
    montar_lista_secretarias,
    montar_prefeita_overview,
)
from backend.services.governanca_seed import seed_secretarias_sqlite

try:
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from backend.database import Base, get_db
    from backend.main import app
    from backend.services.governanca_seed import seed_secretarias

    HAS_FASTAPI_STACK = True
except ImportError:
    HAS_FASTAPI_STACK = False


def _criar_banco_sqlite_governanca() -> tuple[sqlite3.Connection, list[dict[str, Any]], list[dict[str, Any]]]:
    conn = sqlite3.connect(":memory:")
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
    seed_secretarias_sqlite(conn)

    cur = conn.cursor()
    cur.execute("SELECT id, sigla, nome, tipo, ativa, created_at FROM secretarias")
    secretarias = [
        {
            "id": r[0],
            "sigla": r[1],
            "nome": r[2],
            "tipo": r[3],
            "ativa": bool(r[4]),
            "created_at": r[5],
        }
        for r in cur.fetchall()
    ]
    cur.execute(
        """
        SELECT id, indicador_codigo, municipio_ibge, safra_referencia,
               secretaria_responsavel_id, secretarias_corresponsaveis,
               observacao_metodologica, updated_at
        FROM indicador_governanca
        """
    )
    governancas = [
        {
            "id": r[0],
            "indicador_codigo": r[1],
            "municipio_ibge": r[2],
            "safra_referencia": r[3],
            "secretaria_responsavel_id": r[4],
            "secretarias_corresponsaveis": json.loads(r[5]) if isinstance(r[5], str) else (r[5] or []),
            "observacao_metodologica": r[6],
            "updated_at": r[7],
        }
        for r in cur.fetchall()
    ]
    return conn, secretarias, governancas


class TestGovernancaReadOnlyContrato(unittest.TestCase):
    """Valida contrato das rotas GET, ordenação, 404 lógico e visão consolidada da Prefeitura."""

    def test_rotas_governanca_sao_exclusivamente_get_e_versao_alinhada(self) -> None:
        main_src = pathlib.Path("backend/main.py").read_text(encoding="utf-8")
        self.assertNotIn("31 cidades", main_src)
        self.assertIn('version="0.3.0"', main_src)

        tree = ast.parse(main_src)
        rotas_gov: list[tuple[str, str]] = []
        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef):
                for dec in node.decorator_list:
                    if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute):
                        if (
                            isinstance(dec.func.value, ast.Name)
                            and dec.func.value.id == "app"
                            and dec.args
                            and isinstance(dec.args[0], ast.Constant)
                            and isinstance(dec.args[0].value, str)
                            and "/governanca" in dec.args[0].value
                        ):
                            rotas_gov.append((dec.func.attr.upper(), dec.args[0].value))

        self.assertEqual(
            set(rotas_gov),
            {
                ("GET", "/api/v1/governanca/secretarias"),
                ("GET", "/api/v1/governanca/secretarias/{sigla}"),
                ("GET", "/api/v1/governanca/prefeita-overview"),
                ("GET", "/api/v1/governanca/matriz-impacto"),
            },
        )
        # Nenhuma rota de escrita sob /governanca
        self.assertTrue(all(metodo == "GET" for metodo, _ in rotas_gov))

    def test_lista_25_secretarias_ordenadas_por_tipo_e_sigla(self) -> None:
        conn, secretarias, governancas = _criar_banco_sqlite_governanca()
        try:
            lista = montar_lista_secretarias(secretarias, governancas)
            self.assertEqual(len(lista), 25)

            siglas = [s["sigla"] for s in lista]
            self.assertIn("SITEC", siglas)

            # Primeiras 21 devem ser DIRETA (ordenadas por sigla) e últimas 4 INDIRETA
            tipos = [s["tipo"] for s in lista]
            self.assertEqual(tipos[:21], ["DIRETA"] * 21)
            self.assertEqual(tipos[21:], ["INDIRETA"] * 4)
            self.assertEqual(siglas[:21], sorted(siglas[:21]))
            self.assertEqual(siglas[21:], sorted(siglas[21:]))
        finally:
            conn.close()

    def test_detalhe_secretaria_case_insensitive_e_inexistente_retorna_none(self) -> None:
        conn, secretarias, _ = _criar_banco_sqlite_governanca()
        try:
            sitec_id = next(s["id"] for s in secretarias if s["sigla"] == "SITEC")
            governancas_mock = [
                {
                    "id": 1,
                    "indicador_codigo": "PCT_DESPESA_TI_SUBFUNCAO_126",
                    "municipio_ibge": "4209102",
                    "safra_referencia": "2024",
                    "secretaria_responsavel_id": sitec_id,
                    "secretarias_corresponsaveis": ["SAP", "SEFAZ"],
                    "observacao_metodologica": "Caixa C: Subfunção 126 sem duplicação.",
                    "updated_at": "2024-12-01T00:00:00+00:00",
                }
            ]

            detalhe_upper = montar_detalhe_secretaria("SITEC", secretarias, governancas_mock)
            detalhe_lower = montar_detalhe_secretaria("sitec", secretarias, governancas_mock)
            self.assertIsNotNone(detalhe_upper)
            self.assertEqual(detalhe_upper, detalhe_lower)
            assert detalhe_upper is not None
            self.assertEqual(detalhe_upper["secretaria"]["sigla"], "SITEC")
            self.assertEqual(detalhe_upper["totais"]["responsavel_principal"], 1)
            self.assertEqual(detalhe_upper["totais"]["corresponsavel"], 0)

            detalhe_sap = montar_detalhe_secretaria("sap", secretarias, governancas_mock)
            assert detalhe_sap is not None
            self.assertEqual(detalhe_sap["totais"]["responsavel_principal"], 0)
            self.assertEqual(detalhe_sap["totais"]["corresponsavel"], 1)

            self.assertIsNone(montar_detalhe_secretaria("NAOEXISTE", secretarias, governancas_mock))
        finally:
            conn.close()

    def test_prefeita_overview_contagens_21_direta_4_indireta_e_lacunas(self) -> None:
        conn, secretarias, governancas = _criar_banco_sqlite_governanca()
        try:
            overview = montar_prefeita_overview(secretarias, governancas)
            self.assertEqual(overview["municipio_ibge"], "4209102")
            self.assertEqual(overview["totais_secretarias"]["total_ativas"], 25)
            self.assertEqual(overview["totais_secretarias"]["direta"], 21)
            self.assertEqual(overview["totais_secretarias"]["indireta"], 4)
            self.assertEqual(overview["totais_secretarias"]["sem_indicadores_vinculados"], 25)
            self.assertEqual(len(overview["secretarias_sem_indicadores"]), 25)
            self.assertEqual(overview["resumo_por_tipo"]["DIRETA"]["total"], 21)
            self.assertEqual(overview["resumo_por_tipo"]["INDIRETA"]["total"], 4)
        finally:
            conn.close()


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI/SQLAlchemy não instalados neste ambiente")
class TestGovernancaEndpointsFastAPI(unittest.TestCase):
    """Testes HTTP de ponta a ponta via FastAPI TestClient nos 3 novos endpoints GET."""

    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.SessionTesting = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)

        db = self.SessionTesting()
        try:
            seed_secretarias(db)
        finally:
            db.close()

        def _override_get_db():
            session = self.SessionTesting()
            try:
                yield session
            finally:
                session.close()

        app.dependency_overrides[get_db] = _override_get_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.engine.dispose()

    def test_get_secretarias_retorna_200_e_25_secretarias_com_sitec(self) -> None:
        resp = self.client.get("/api/v1/governanca/secretarias")
        self.assertEqual(resp.status_code, 200)
        dados = resp.json()
        self.assertEqual(len(dados), 25)
        self.assertIn("SITEC", {item["sigla"] for item in dados})

    def test_get_secretaria_sitec_200_case_insensitive_e_inexistente_404(self) -> None:
        resp_upper = self.client.get("/api/v1/governanca/secretarias/SITEC")
        self.assertEqual(resp_upper.status_code, 200)
        self.assertEqual(resp_upper.json()["secretaria"]["sigla"], "SITEC")

        resp_lower = self.client.get("/api/v1/governanca/secretarias/sitec")
        self.assertEqual(resp_lower.status_code, 200)
        self.assertEqual(resp_lower.json()["secretaria"]["sigla"], "SITEC")

        resp_404 = self.client.get("/api/v1/governanca/secretarias/INEXISTENTE")
        self.assertEqual(resp_404.status_code, 404)
        self.assertIn("não encontrada", resp_404.json()["detail"].lower())

    def test_get_prefeita_overview_retorna_200_com_21_direta_e_4_indireta(self) -> None:
        resp = self.client.get("/api/v1/governanca/prefeita-overview")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["totais_secretarias"]["total_ativas"], 25)
        self.assertEqual(body["totais_secretarias"]["direta"], 21)
        self.assertEqual(body["totais_secretarias"]["indireta"], 4)


if __name__ == "__main__":
    unittest.main()
