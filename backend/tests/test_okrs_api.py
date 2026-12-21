"""Testes das tabelas okrs/okr_key_results e dos endpoints GET de OKRs (PR 3)."""

from __future__ import annotations

import ast
import pathlib
import sqlite3
import unittest
from typing import Any

from backend.services.governanca_seed import seed_secretarias_sqlite
from backend.services.okrs import montar_lista_okrs, montar_matriz_okrs

try:
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine, inspect
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from backend.database import Base, get_db
    from backend.main import app
    from backend.services.governanca_seed import seed_secretarias

    HAS_FASTAPI_STACK = True
except ImportError:
    HAS_FASTAPI_STACK = False


def _criar_banco_sqlite_okrs() -> sqlite3.Connection:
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

        CREATE TABLE okrs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            titulo VARCHAR(200) NOT NULL,
            descricao TEXT,
            secretaria_id INTEGER NOT NULL REFERENCES secretarias(id),
            ciclo_referencia VARCHAR(32) NOT NULL,
            status VARCHAR(24) NOT NULL DEFAULT 'PLANEJADO'
                CHECK (status IN ('PLANEJADO', 'EM_ANDAMENTO', 'CONCLUIDO')),
            created_at TIMESTAMP NOT NULL,
            updated_at TIMESTAMP NOT NULL
        );

        CREATE TABLE okr_key_results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            okr_id INTEGER NOT NULL REFERENCES okrs(id) ON DELETE CASCADE,
            titulo VARCHAR(200) NOT NULL,
            indicador_codigo VARCHAR(80),
            meta_valor REAL,
            valor_atual REAL,
            unidade VARCHAR(32),
            safra_referencia VARCHAR(20),
            created_at TIMESTAMP NOT NULL,
            updated_at TIMESTAMP NOT NULL
        );
        """
    )
    seed_secretarias_sqlite(conn)
    return conn


def _ler_dados_sqlite(
    conn: sqlite3.Connection,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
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
        SELECT id, titulo, descricao, secretaria_id, ciclo_referencia, status, created_at, updated_at
        FROM okrs
        """
    )
    okrs = [
        {
            "id": r[0],
            "titulo": r[1],
            "descricao": r[2],
            "secretaria_id": r[3],
            "ciclo_referencia": r[4],
            "status": r[5],
            "created_at": r[6],
            "updated_at": r[7],
        }
        for r in cur.fetchall()
    ]
    cur.execute(
        """
        SELECT id, okr_id, titulo, indicador_codigo, meta_valor, valor_atual,
               unidade, safra_referencia, created_at, updated_at
        FROM okr_key_results
        """
    )
    key_results = [
        {
            "id": r[0],
            "okr_id": r[1],
            "titulo": r[2],
            "indicador_codigo": r[3],
            "meta_valor": r[4],
            "valor_atual": r[5],
            "unidade": r[6],
            "safra_referencia": r[7],
            "created_at": r[8],
            "updated_at": r[9],
        }
        for r in cur.fetchall()
    ]
    return secretarias, okrs, key_results


class TestOkrsReadOnlyContrato(unittest.TestCase):
    """Valida modelos, rotas GET somente leitura, estado vazio transparente e matriz de 25 secretarias."""

    def test_modelos_e_rotas_okrs_sao_exclusivamente_get_sem_seed_ficticio(self) -> None:
        models_src = pathlib.Path("backend/models.py").read_text(encoding="utf-8")
        self.assertIn('__tablename__ = "okrs"', models_src)
        self.assertIn('__tablename__ = "okr_key_results"', models_src)

        main_src = pathlib.Path("backend/main.py").read_text(encoding="utf-8")
        tree = ast.parse(main_src)
        rotas_okrs: list[tuple[str, str]] = []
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
                            and "/okrs" in dec.args[0].value
                        ):
                            rotas_okrs.append((dec.func.attr.upper(), dec.args[0].value))

        self.assertEqual(
            set(rotas_okrs),
            {
                ("GET", "/api/v1/okrs"),
                ("GET", "/api/v1/okrs/matriz"),
            },
        )
        self.assertTrue(all(metodo == "GET" for metodo, _ in rotas_okrs))

    def test_tabelas_okrs_criadas_e_estado_vazio_transparente(self) -> None:
        conn = _criar_banco_sqlite_okrs()
        try:
            cur = conn.cursor()
            cur.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
            tabelas = {r[0] for r in cur.fetchall()}
            self.assertTrue({"secretarias", "okrs", "okr_key_results"}.issubset(tabelas))

            secretarias, okrs, key_results = _ler_dados_sqlite(conn)
            self.assertEqual(montar_lista_okrs(secretarias, okrs, key_results), [])

            matriz = montar_matriz_okrs(secretarias, okrs, key_results)
            self.assertEqual(matriz["totais"]["total_secretarias_ativas"], 25)
            self.assertEqual(matriz["totais"]["direta"], 21)
            self.assertEqual(matriz["totais"]["indireta"], 4)
            self.assertEqual(matriz["totais"]["secretarias_com_okrs"], 0)
            self.assertEqual(matriz["totais"]["secretarias_sem_okrs"], 25)
            self.assertEqual(matriz["totais"]["total_okrs"], 0)
            self.assertEqual(matriz["totais"]["total_key_results"], 0)
            self.assertEqual(len(matriz["secretarias"]), 25)
            self.assertEqual(len(matriz["secretarias_sem_okrs"]), 25)
        finally:
            conn.close()

    def test_filtros_por_sigla_ciclo_e_key_results_aninhados(self) -> None:
        conn = _criar_banco_sqlite_okrs()
        try:
            cur = conn.cursor()
            cur.execute("SELECT id FROM secretarias WHERE sigla = ?", ("SITEC",))
            sitec_id = cur.fetchone()[0]

            cur.execute(
                """
                INSERT INTO okrs (titulo, descricao, secretaria_id, ciclo_referencia, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """,
                (
                    "Qualificar governança de TI municipal",
                    "Objetivo de teste em memória",
                    sitec_id,
                    "2026",
                    "EM_ANDAMENTO",
                ),
            )
            okr_id = cur.lastrowid
            cur.execute(
                """
                INSERT INTO okr_key_results (
                    okr_id, titulo, indicador_codigo, meta_valor, valor_atual,
                    unidade, safra_referencia, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                """,
                (
                    okr_id,
                    "Ampliar participação da Subfunção 126 auditada",
                    "PCT_DESPESA_TI_SUBFUNCAO_126",
                    2.5,
                    1.85,
                    "%",
                    "2024",
                ),
            )
            conn.commit()

            secretarias, okrs, key_results = _ler_dados_sqlite(conn)
            filtrados = montar_lista_okrs(
                secretarias, okrs, key_results, sigla="sitec", ciclo_referencia="2026"
            )
            self.assertEqual(len(filtrados), 1)
            self.assertEqual(filtrados[0]["secretaria_sigla"], "SITEC")
            self.assertEqual(filtrados[0]["total_key_results"], 1)
            self.assertEqual(
                filtrados[0]["key_results"][0]["indicador_codigo"],
                "PCT_DESPESA_TI_SUBFUNCAO_126",
            )
            self.assertAlmostEqual(filtrados[0]["key_results"][0]["progresso_pct"], 74.0)

            self.assertEqual(
                montar_lista_okrs(secretarias, okrs, key_results, sigla="SEFAZ"), []
            )
            self.assertEqual(
                montar_lista_okrs(secretarias, okrs, key_results, ciclo_referencia="2027"), []
            )

            matriz = montar_matriz_okrs(secretarias, okrs, key_results, ciclo_referencia="2026")
            self.assertEqual(matriz["totais"]["secretarias_com_okrs"], 1)
            self.assertEqual(matriz["totais"]["secretarias_sem_okrs"], 24)
            self.assertEqual(len(matriz["secretarias_sem_okrs"]), 24)
        finally:
            conn.close()


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI/SQLAlchemy não instalados neste ambiente")
class TestOkrsEndpointsFastAPI(unittest.TestCase):
    """Testes HTTP de ponta a ponta via FastAPI TestClient nos endpoints GET de OKRs."""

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

    def test_tabelas_okrs_criadas_via_sqlalchemy(self) -> None:
        tabelas = set(inspect(self.engine).get_table_names())
        self.assertIn("okrs", tabelas)
        self.assertIn("okr_key_results", tabelas)

    def test_get_okrs_retorna_200_lista_vazia_quando_sem_metas(self) -> None:
        resp = self.client.get("/api/v1/okrs")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), [])

    def test_get_okrs_matriz_retorna_200_com_25_secretarias_e_lacunas(self) -> None:
        resp = self.client.get("/api/v1/okrs/matriz")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["totais"]["total_secretarias_ativas"], 25)
        self.assertEqual(body["totais"]["direta"], 21)
        self.assertEqual(body["totais"]["indireta"], 4)
        self.assertEqual(body["totais"]["secretarias_sem_okrs"], 25)
        self.assertEqual(len(body["secretarias"]), 25)
        self.assertEqual(len(body["secretarias_sem_okrs"]), 25)


if __name__ == "__main__":
    unittest.main()
