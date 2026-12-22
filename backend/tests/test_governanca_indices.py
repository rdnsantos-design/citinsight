"""Testes unitários do PR G — Atribuição dos 15 indicadores canônicos às 25 Pastas de Joinville."""

from __future__ import annotations

import json
import sqlite3
import unittest
from typing import Any

from backend.services.governanca import montar_detalhe_secretaria
from backend.services.governanca_seed import (
    GOVERNANCA_INDICADORES_CANONICOS_SEED,
    SECRETARIAS_JOINVILLE_SEED,
    seed_governanca_indicadores_canonicos_sqlite,
    seed_secretarias_sqlite,
)
from backend.services.indices import (
    CATALOGO_INDICADORES_CANONICOS,
    mapear_indices_por_indicador,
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
    from backend.services.governanca_seed import (
        seed_governanca_indicadores_canonicos,
        seed_secretarias,
    )
    from backend.services.indices import seed_indices

    HAS_FASTAPI_STACK = True
except ImportError:
    HAS_FASTAPI_STACK = False


def _criar_banco_sqlite_completo() -> sqlite3.Connection:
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


def _ler_tabelas_sqlite(
    conn: sqlite3.Connection,
) -> tuple[
    list[dict[str, Any]],
    list[dict[str, Any]],
    list[dict[str, Any]],
    list[dict[str, Any]],
]:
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
    return secretarias, governancas, indices, vinculos


class TestGovernancaIndicadoresCanonicos(unittest.TestCase):
    def test_seed_15_vinculos_idempotente_e_integridade_25_pastas(self) -> None:
        siglas_25_pastas = {s["sigla"] for s in SECRETARIAS_JOINVILLE_SEED}
        codigos_15_canonicos = {c["indicador_codigo"] for c in CATALOGO_INDICADORES_CANONICOS}

        self.assertEqual(len(GOVERNANCA_INDICADORES_CANONICOS_SEED), 15)
        self.assertEqual(
            {item["indicador_codigo"] for item in GOVERNANCA_INDICADORES_CANONICOS_SEED},
            codigos_15_canonicos,
        )

        # Todas as siglas (principal e corresponsáveis) existem nas 25 Pastas oficiais
        for item in GOVERNANCA_INDICADORES_CANONICOS_SEED:
            self.assertIn(item["pasta_principal_sigla"], siglas_25_pastas)
            for corr in item["pastas_corresponsaveis"]:
                self.assertIn(corr, siglas_25_pastas)
                self.assertNotEqual(corr, item["pasta_principal_sigla"])

        conn = _criar_banco_sqlite_completo()
        try:
            seed_secretarias_sqlite(conn)

            r1 = seed_governanca_indicadores_canonicos_sqlite(conn)
            self.assertEqual(r1, {"total": 15, "inseridos": 15, "existentes": 0})

            # Rodar 2x não duplica nenhum registro
            r2 = seed_governanca_indicadores_canonicos_sqlite(conn)
            self.assertEqual(r2, {"total": 15, "inseridos": 0, "existentes": 15})

            cur = conn.cursor()
            cur.execute("SELECT COUNT(*) FROM indicador_governanca WHERE municipio_ibge = '4209102'")
            self.assertEqual(int(cur.fetchone()[0]), 15)
        finally:
            conn.close()

    def test_enriquecimento_indices_com_pasta_principal_e_corresponsaveis(self) -> None:
        conn = _criar_banco_sqlite_completo()
        try:
            seed_secretarias_sqlite(conn)
            seed_indices_sqlite(conn)
            seed_governanca_indicadores_canonicos_sqlite(conn)
            secretarias, governancas, indices, vinculos = _ler_tabelas_sqlite(conn)
        finally:
            conn.close()

        resumo = montar_resumo_indices_sobreposicao(
            indices=indices,
            vinculos=vinculos,
            governancas=governancas,
            secretarias=secretarias,
        )

        self.assertEqual(resumo["total_indicadores_unicos"], 15)
        por_cod = {i["indicador_codigo"]: i for i in resumo["indicadores"]}

        # Confere atribuições exatas do PR G
        esperado_pastas = {
            "agua_tratada": ("CAJ", ["SAMA", "SEINFRA"]),
            "esgoto_tratado": ("CAJ", ["SAMA", "SEINFRA"]),
            "coleta_seletiva": ("SAMA", ["SEINFRA"]),
            "ideb_iniciais": ("SED", ["SITEC"]),
            "cobertura_creche": ("SED", ["SEINFRA", "SAS"]),
            "mortalidade_infantil": ("SES", ["HMSJ"]),
            "investimento_pc": ("SEFAZ", ["SEGOV", "GAP"]),
            "servicos_online": ("SITEC", ["SEGOV", "SECOM"]),
            "protocolos_digitais": ("SITEC", ["SAP", "SEGOV"]),
            "datasets_abertos": ("SITEC", ["CGM", "SECOM"]),
            "led_telegestao": ("SEINFRA", ["SITEC", "SEPROT"]),
            "banda_larga_5g": ("SITEC", ["SDE", "SEPUR"]),
            "prontuario_eletronico": ("SES", ["SITEC", "HMSJ"]),
            "cameras_lpr": ("SEPROT", ["DETRANS", "SITEC"]),
            "tempo_empresas": ("SDE", ["SITEC", "SEFAZ", "SEPUR"]),
        }
        for cod, (principal, corresps) in esperado_pastas.items():
            self.assertEqual(por_cod[cod]["pasta_principal_sigla"], principal)
            self.assertEqual(por_cod[cod]["pastas_corresponsaveis"], corresps)

        # Filtro por pasta_sigla retorna indicadores onde a Pasta é principal ou corresponsável
        filtrado_sitec = montar_resumo_indices_sobreposicao(
            indices=indices,
            vinculos=vinculos,
            pasta_sigla="SITEC",
            governancas=governancas,
            secretarias=secretarias,
        )
        # SITEC é principal em 4 + corresponsável em 5 = 9 indicadores
        self.assertEqual(filtrado_sitec["total_indicadores_unicos"], 9)
        for ind in filtrado_sitec["indicadores"]:
            self.assertTrue(
                ind["pasta_principal_sigla"] == "SITEC"
                or "SITEC" in ind["pastas_corresponsaveis"]
            )

    def test_enriquecimento_detalhe_pasta_com_indices_impactados(self) -> None:
        conn = _criar_banco_sqlite_completo()
        try:
            seed_secretarias_sqlite(conn)
            seed_indices_sqlite(conn)
            seed_governanca_indicadores_canonicos_sqlite(conn)
            secretarias, governancas, indices, vinculos = _ler_tabelas_sqlite(conn)
        finally:
            conn.close()

        mapa_indices = mapear_indices_por_indicador(indices, vinculos)

        detalhe_caj = montar_detalhe_secretaria(
            "CAJ",
            secretarias,
            governancas,
            indices_por_indicador=mapa_indices,
        )
        assert detalhe_caj is not None
        self.assertEqual(detalhe_caj["totais"]["responsavel_principal"], 2)
        self.assertEqual(
            detalhe_caj["indices_impactados"],
            ["IPS", "ISO37120", "IGMA", "CSC", "REMF", "IEGM"],
        )
        for ind in detalhe_caj["indicadores"]:
            self.assertEqual(
                ind["indices_impactados"],
                ["IPS", "ISO37120", "IGMA", "CSC", "REMF", "IEGM"],
            )

        detalhe_sitec = montar_detalhe_secretaria(
            "SITEC",
            secretarias,
            governancas,
            indices_por_indicador=mapa_indices,
        )
        assert detalhe_sitec is not None
        self.assertEqual(detalhe_sitec["totais"]["responsavel_principal"], 4)
        self.assertEqual(detalhe_sitec["totais"]["corresponsavel"], 5)
        self.assertEqual(len(detalhe_sitec["indices_impactados"]), 6)
        self.assertIn("ISO37122", detalhe_sitec["indices_impactados"])
        self.assertIn("IEGM", detalhe_sitec["indices_impactados"])

        # Pasta sem indicadores vinculados permanece transparente (lista vazia)
        detalhe_secult = montar_detalhe_secretaria(
            "SECULT",
            secretarias,
            governancas,
            indices_por_indicador=mapa_indices,
        )
        assert detalhe_secult is not None
        self.assertEqual(detalhe_secult["totais"]["total_vinculados"], 0)
        self.assertEqual(detalhe_secult["indices_impactados"], [])


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI/SQLAlchemy não instalados neste ambiente")
class TestGovernancaIndicesFastAPI(unittest.TestCase):
    def test_endpoints_enriquecidos_retornam_200(self) -> None:
        engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        Base.metadata.create_all(bind=engine)

        db = TestingSessionLocal()
        try:
            seed_secretarias(db)
            seed_indices(db)
            r1 = seed_governanca_indicadores_canonicos(db)
            r2 = seed_governanca_indicadores_canonicos(db)
            self.assertEqual(r1["inseridos"], 15)
            self.assertEqual(r2["inseridos"], 0)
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
            resp_idx = client.get("/api/v1/indices")
            self.assertEqual(resp_idx.status_code, 200)
            por_cod = {i["indicador_codigo"]: i for i in resp_idx.json()["indicadores"]}
            self.assertEqual(por_cod["servicos_online"]["pasta_principal_sigla"], "SITEC")
            self.assertEqual(por_cod["esgoto_tratado"]["pasta_principal_sigla"], "CAJ")

            resp_caj = client.get("/api/v1/governanca/secretarias/CAJ")
            self.assertEqual(resp_caj.status_code, 200)
            self.assertIn("IPS", resp_caj.json()["indices_impactados"])
        finally:
            app.dependency_overrides.clear()


if __name__ == "__main__":
    unittest.main()
