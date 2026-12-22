"""Testes automatizados do PR F — Catálogo dos 7 Índices & Mapa de Sobreposição."""

from __future__ import annotations

import ast
import pathlib
import sqlite3
import unittest
from typing import Any

from backend.services.indices import (
    CATALOGO_INDICADORES_CANONICOS,
    CATALOGO_INDICES_OFICIAIS,
    ORDEM_INDICES_OFICIAIS,
    expandir_vinculos_seed,
    montar_resumo_indices_sobreposicao,
    seed_indices_sqlite,
)

try:
    from fastapi.testclient import TestClient
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    from backend.database import Base, get_db
    from backend.main import app
    from backend.services.indices import seed_indices

    HAS_FASTAPI_STACK = True
except ImportError:
    HAS_FASTAPI_STACK = False


def _criar_banco_sqlite_indices() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(
        """
        CREATE TABLE indices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo VARCHAR(24) NOT NULL UNIQUE,
            nome VARCHAR(120) NOT NULL,
            nome_completo VARCHAR(220) NOT NULL,
            escopo VARCHAR(16) NOT NULL CHECK (escopo IN ('GLOBAL', 'NACIONAL', 'ESTADUAL')),
            descricao TEXT,
            created_at TIMESTAMP NOT NULL
        );

        CREATE TABLE indice_indicador (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            indice_id INTEGER NOT NULL REFERENCES indices(id) ON DELETE CASCADE,
            indicador_codigo VARCHAR(80) NOT NULL,
            indicador_nome VARCHAR(180) NOT NULL,
            torre VARCHAR(16) NOT NULL CHECK (torre IN ('TORRE_1', 'TORRE_2')),
            eixo VARCHAR(80) NOT NULL,
            fonte_oficial VARCHAR(160) NOT NULL,
            peso REAL,
            created_at TIMESTAMP NOT NULL,
            UNIQUE (indice_id, indicador_codigo)
        );
        """
    )
    return conn


def _carregar_sqlite_indices(
    conn: sqlite3.Connection,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    cur = conn.cursor()
    cur.execute(
        "SELECT id, codigo, nome, nome_completo, escopo, descricao, created_at FROM indices"
    )
    indices = [
        {
            "id": r[0],
            "codigo": r[1],
            "nome": r[2],
            "nome_completo": r[3],
            "escopo": r[4],
            "descricao": r[5],
            "created_at": r[6],
        }
        for r in cur.fetchall()
    ]
    cur.execute(
        """
        SELECT id, indice_id, indicador_codigo, indicador_nome,
               torre, eixo, fonte_oficial, peso, created_at
        FROM indice_indicador
        """
    )
    vinculos = [
        {
            "id": r[0],
            "indice_id": r[1],
            "indicador_codigo": r[2],
            "indicador_nome": r[3],
            "torre": r[4],
            "eixo": r[5],
            "fonte_oficial": r[6],
            "peso": r[7],
            "created_at": r[8],
        }
        for r in cur.fetchall()
    ]
    return indices, vinculos


class TestIndicesCatalogoESobreposicao(unittest.TestCase):
    def test_seed_indices_idempotente_duas_execucoes_sqlite(self) -> None:
        conn = _criar_banco_sqlite_indices()
        esperado_vinculos = len(expandir_vinculos_seed())

        r1 = seed_indices_sqlite(conn)
        self.assertEqual(r1["total_indices"], 7)
        self.assertEqual(r1["indices_inseridos"], 7)
        self.assertEqual(r1["indices_existentes"], 0)
        self.assertEqual(r1["total_vinculos"], esperado_vinculos)
        self.assertEqual(r1["vinculos_inseridos"], esperado_vinculos)
        self.assertEqual(r1["vinculos_existentes"], 0)

        # Segunda execução deve ser 100% idempotente (zero duplicatas)
        r2 = seed_indices_sqlite(conn)
        self.assertEqual(r2["total_indices"], 7)
        self.assertEqual(r2["indices_inseridos"], 0)
        self.assertEqual(r2["indices_existentes"], 7)
        self.assertEqual(r2["total_vinculos"], esperado_vinculos)
        self.assertEqual(r2["vinculos_inseridos"], 0)
        self.assertEqual(r2["vinculos_existentes"], esperado_vinculos)

        indices, vinculos = _carregar_sqlite_indices(conn)
        conn.close()

        codigos = [i["codigo"] for i in indices]
        self.assertEqual(set(codigos), set(ORDEM_INDICES_OFICIAIS))
        self.assertEqual(len(CATALOGO_INDICES_OFICIAIS), 7)
        self.assertEqual(len(CATALOGO_INDICADORES_CANONICOS), 15)
        self.assertEqual(len(vinculos), esperado_vinculos)

        # Verifica distribuição dos escopos: 3 Globais, 3 Nacionais, 1 Estadual
        escopos = [i["escopo"] for i in indices]
        self.assertEqual(escopos.count("GLOBAL"), 3)
        self.assertEqual(escopos.count("NACIONAL"), 3)
        self.assertEqual(escopos.count("ESTADUAL"), 1)

    def test_resumo_sobreposicao_seed_completo_e_filtros(self) -> None:
        conn = _criar_banco_sqlite_indices()
        seed_indices_sqlite(conn)
        indices, vinculos = _carregar_sqlite_indices(conn)
        conn.close()

        resumo = montar_resumo_indices_sobreposicao(indices, vinculos)
        esperado_brutos = len(expandir_vinculos_seed())

        self.assertEqual(resumo["total_indices"], 7)
        self.assertEqual(resumo["total_vinculos_brutos"], esperado_brutos)
        self.assertEqual(
            sum(i["total_indicadores"] for i in resumo["indices"]),
            esperado_brutos,
        )
        self.assertEqual(resumo["total_indicadores_unicos"], 15)
        self.assertEqual(resumo["total_sobrepostos"], 15)
        self.assertGreater(resumo["reducao_coleta_pct"], 0.0)

        # Confere os 15 códigos canônicos esperados (7 Torre 1 + 8 Torre 2)
        esperados_t1 = {
            "agua_tratada",
            "esgoto_tratado",
            "coleta_seletiva",
            "ideb_iniciais",
            "cobertura_creche",
            "mortalidade_infantil",
            "investimento_pc",
        }
        esperados_t2 = {
            "servicos_online",
            "protocolos_digitais",
            "datasets_abertos",
            "led_telegestao",
            "banda_larga_5g",
            "prontuario_eletronico",
            "cameras_lpr",
            "tempo_empresas",
        }
        por_cod = {i["indicador_codigo"]: i for i in resumo["indicadores"]}
        self.assertEqual(set(por_cod.keys()), esperados_t1 | esperados_t2)
        self.assertEqual(resumo["resumo_por_torre"]["TORRE_1"]["indicadores_unicos"], 7)
        self.assertEqual(resumo["resumo_por_torre"]["TORRE_2"]["indicadores_unicos"], 8)

        # Água e esgoto lideram a sobreposição (6 dos 7 índices)
        self.assertEqual(por_cod["agua_tratada"]["qtd_indices"], 6)
        self.assertEqual(por_cod["esgoto_tratado"]["qtd_indices"], 6)

        # Filtro por torre
        t1 = montar_resumo_indices_sobreposicao(indices, vinculos, torre="TORRE_1")
        self.assertEqual(t1["total_indicadores_unicos"], 7)
        self.assertTrue(all(ind["torre"] == "TORRE_1" for ind in t1["indicadores"]))

        t2 = montar_resumo_indices_sobreposicao(indices, vinculos, torre="TORRE_2")
        self.assertEqual(t2["total_indicadores_unicos"], 8)
        self.assertTrue(all(ind["torre"] == "TORRE_2" for ind in t2["indicadores"]))

        # Filtro por índice específico preserva a lista completa de sobreposição de cada indicador
        remf = montar_resumo_indices_sobreposicao(indices, vinculos, indice_codigo="REMF")
        self.assertEqual(remf["total_indicadores_unicos"], 4)
        self.assertEqual(remf["total_vinculos_brutos"], 4)
        for ind in remf["indicadores"]:
            self.assertIn("REMF", ind["indices"])
            self.assertGreaterEqual(ind["qtd_indices"], 2)

    def test_calculo_sobreposicao_diferencia_exclusivos_e_sobrepostos(self) -> None:
        indices = [
            {"id": 1, "codigo": "IPS", "nome": "IPS", "nome_completo": "IPS", "escopo": "GLOBAL", "descricao": None},
            {"id": 2, "codigo": "CSC", "nome": "CSC", "nome_completo": "CSC", "escopo": "NACIONAL", "descricao": None},
            {"id": 3, "codigo": "IEGM", "nome": "IEGM", "nome_completo": "IEGM", "escopo": "ESTADUAL", "descricao": None},
        ]
        # 4 indicadores únicos, 7 vínculos brutos:
        # ind_triplo (3 índices), ind_duplo (2 índices), ind_unico_a (1 índice), ind_unico_b (1 índice)
        vinculos = [
            {"id": 1, "indice_id": 1, "indicador_codigo": "ind_triplo", "indicador_nome": "Triplo", "torre": "TORRE_1", "eixo": "Saneamento", "fonte_oficial": "SNIS", "peso": 1.0},
            {"id": 2, "indice_id": 2, "indicador_codigo": "ind_triplo", "indicador_nome": "Triplo", "torre": "TORRE_1", "eixo": "Saneamento", "fonte_oficial": "SNIS", "peso": 1.0},
            {"id": 3, "indice_id": 3, "indicador_codigo": "ind_triplo", "indicador_nome": "Triplo", "torre": "TORRE_1", "eixo": "Saneamento", "fonte_oficial": "SNIS", "peso": 1.0},
            {"id": 4, "indice_id": 2, "indicador_codigo": "ind_duplo", "indicador_nome": "Duplo", "torre": "TORRE_2", "eixo": "TI", "fonte_oficial": "SITEC", "peso": 0.8},
            {"id": 5, "indice_id": 3, "indicador_codigo": "ind_duplo", "indicador_nome": "Duplo", "torre": "TORRE_2", "eixo": "TI", "fonte_oficial": "SITEC", "peso": 1.0},
            {"id": 6, "indice_id": 1, "indicador_codigo": "ind_unico_a", "indicador_nome": "Unico A", "torre": "TORRE_1", "eixo": "Saúde", "fonte_oficial": "DataSUS", "peso": 1.0},
            {"id": 7, "indice_id": 2, "indicador_codigo": "ind_unico_b", "indicador_nome": "Unico B", "torre": "TORRE_2", "eixo": "Energia", "fonte_oficial": "SEINFRA", "peso": 0.5},
        ]

        res = montar_resumo_indices_sobreposicao(indices, vinculos)
        self.assertEqual(res["total_indices"], 3)
        self.assertEqual(res["total_vinculos_brutos"], 7)
        self.assertEqual(res["total_indicadores_unicos"], 4)
        self.assertEqual(res["total_sobrepostos"], 2)
        self.assertEqual(res["reducao_coleta_pct"], 42.9)

        qtds = [i["qtd_indices"] for i in res["indicadores"]]
        self.assertEqual(qtds, [3, 2, 1, 1])

        por_cod = {i["indicador_codigo"]: i for i in res["indicadores"]}
        self.assertTrue(por_cod["ind_triplo"]["sobreposto"])
        self.assertTrue(por_cod["ind_duplo"]["sobreposto"])
        self.assertFalse(por_cod["ind_unico_a"]["sobreposto"])
        self.assertFalse(por_cod["ind_unico_b"]["sobreposto"])

    def test_endpoint_indices_exclusivamente_get_sem_scores_ficticios(self) -> None:
        main_src = pathlib.Path("backend/main.py").read_text(encoding="utf-8")
        tree = ast.parse(main_src)
        rotas_indices: list[tuple[str, str]] = []
        for node in ast.walk(tree):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                for dec in node.decorator_list:
                    if isinstance(dec, ast.Call) and isinstance(dec.func, ast.Attribute):
                        if (
                            isinstance(dec.func.value, ast.Name)
                            and dec.func.value.id == "app"
                            and dec.args
                            and isinstance(dec.args[0], ast.Constant)
                            and isinstance(dec.args[0].value, str)
                            and dec.args[0].value.startswith("/api/v1/indices")
                        ):
                            rotas_indices.append((dec.func.attr.upper(), dec.args[0].value))

        self.assertEqual(rotas_indices, [("GET", "/api/v1/indices")])

        models_src = pathlib.Path("backend/models.py").read_text(encoding="utf-8")
        self.assertIn('__tablename__ = "indices"', models_src)
        self.assertIn('__tablename__ = "indice_indicador"', models_src)


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI/SQLAlchemy não instalados neste ambiente")
class TestIndicesEndpointFastAPI(unittest.TestCase):
    def test_get_indices_retorna_200_com_seed_idempotente(self) -> None:
        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        Base.metadata.create_all(bind=engine)

        db = TestingSessionLocal()
        try:
            r1 = seed_indices(db)
            r2 = seed_indices(db)
            self.assertEqual(r1["total_indices"], 7)
            self.assertEqual(r2["indices_inseridos"], 0)
            self.assertEqual(r2["vinculos_inseridos"], 0)
        finally:
            db.close()

        def override_get_db():
            session = TestingSessionLocal()
            try:
                yield session
            finally:
                session.close()

        app.dependency_overrides[get_db] = override_get_db
        try:
            client = TestClient(app)
            resp = client.get("/api/v1/indices")
            self.assertEqual(resp.status_code, 200)
            payload = resp.json()
            self.assertEqual(payload["total_indices"], 7)
            self.assertEqual(payload["total_indicadores_unicos"], 15)
            self.assertEqual(payload["total_sobrepostos"], 15)
            self.assertEqual(len(payload["indices"]), 7)
            self.assertEqual(len(payload["indicadores"]), 15)
        finally:
            app.dependency_overrides.clear()


if __name__ == "__main__":
    unittest.main()
