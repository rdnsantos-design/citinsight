"""Testes automatizados do PR E — Catálogo Nacional IBGE + correção Juiz de Fora/MG."""

from __future__ import annotations

import importlib.util
import sqlite3
import sys
import types
import unittest
from pathlib import Path
from typing import Any

from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _carregar_modulos_pr_e() -> tuple[Any, Any, Any]:
    try:
        from backend.services.etl import ibge_localidades, ingestao_lote, snis_parser

        return ibge_localidades, ingestao_lote, snis_parser
    except ModuleNotFoundError:
        pkg_name = "backend.services.etl"
        if pkg_name not in sys.modules:
            pkg = types.ModuleType(pkg_name)
            pkg.__path__ = [str(PROJECT_ROOT / "backend" / "services" / "etl")]
            sys.modules[pkg_name] = pkg

        ordem = (
            "inep_ideb_parser",
            "snis_parser",
            "datasus_parser",
            "anatel_parser",
            "ibge_localidades",
            "ingestao_lote",
        )
        carregados: dict[str, Any] = {}
        for nome in ordem:
            full_name = f"{pkg_name}.{nome}"
            if full_name in sys.modules:
                carregados[nome] = sys.modules[full_name]
                continue
            mod_path = PROJECT_ROOT / "backend" / "services" / "etl" / f"{nome}.py"
            spec = importlib.util.spec_from_file_location(full_name, mod_path)
            assert spec is not None and spec.loader is not None
            mod = importlib.util.module_from_spec(spec)
            sys.modules[full_name] = mod
            spec.loader.exec_module(mod)
            carregados[nome] = mod

        return (
            carregados["ibge_localidades"],
            carregados["ingestao_lote"],
            carregados["snis_parser"],
        )


ibge_localidades, ingestao_lote, snis_parser = _carregar_modulos_pr_e()

try:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from backend.database import Base
    from backend.models import Municipio

    HAS_SQLALCHEMY = True
except ImportError:
    HAS_SQLALCHEMY = False


# Amostra JSON no formato oficial da API de Localidades do IBGE (cobrindo tanto
# microrregiao.mesorregiao.UF quanto o fallback regiao-imediata.regiao-intermediaria.UF).
AMOSTRA_PAYLOAD_IBGE_LOCALIDADES: list[dict[str, Any]] = [
    {
        "id": 4209102,
        "nome": "Joinville",
        "microrregiao": {
            "mesorregiao": {
                "UF": {
                    "sigla": "SC",
                    "nome": "Santa Catarina",
                    "regiao": {"sigla": "S", "nome": "Sul"},
                }
            }
        },
    },
    {
        "id": 3136702,
        "nome": "Juiz de Fora",
        "microrregiao": {
            "mesorregiao": {
                "UF": {
                    "sigla": "MG",
                    "nome": "Minas Gerais",
                    "regiao": {"sigla": "SE", "nome": "Sudeste"},
                }
            }
        },
    },
    {
        "id": 3549904,
        "nome": "São José dos Campos",
        "regiao-imediata": {
            "regiao-intermediaria": {
                "UF": {
                    "sigla": "SP",
                    "nome": "São Paulo",
                    "regiao": {"sigla": "SE", "nome": "Sudeste"},
                }
            }
        },
    },
    {
        "id": 2704302,
        "nome": "Maceió",
        "microrregiao": {
            "mesorregiao": {
                "UF": {
                    "sigla": "AL",
                    "nome": "Alagoas",
                    "regiao": {"sigla": "NE", "nome": "Nordeste"},
                }
            }
        },
    },
    {
        "id": 1302603,
        "nome": "Manaus",
        "microrregiao": {
            "mesorregiao": {
                "UF": {
                    "sigla": "AM",
                    "nome": "Amazonas",
                    "regiao": {"sigla": "N", "nome": "Norte"},
                }
            }
        },
    },
]


def _criar_schema_municipios_sqlite() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.execute(
        """
        CREATE TABLE municipios (
            codigo_ibge VARCHAR(7) PRIMARY KEY,
            nome VARCHAR(120) NOT NULL,
            uf VARCHAR(2) NOT NULL,
            is_principal INTEGER NOT NULL DEFAULT 0
        )
        """
    )
    return conn


class TestIbgeLocalidadesEJuizDeFora(unittest.TestCase):
    """Valida catálogo nacional IBGE, busca sob demanda, upsert idempotente e Juiz de Fora."""

    def test_juiz_de_fora_corrigido_para_3136702_e_todos_codigos_seed_validos(self) -> None:
        por_nome = {m["nome"]: m for m in MUNICIPIOS_PUBLICOS_SEED}
        self.assertIn("Juiz de Fora", por_nome)
        self.assertEqual(por_nome["Juiz de Fora"]["codigo_ibge"], "3136702")
        self.assertEqual(por_nome["Juiz de Fora"]["uf"], "MG")

        codigos_seed = {m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED}
        self.assertNotIn("3136700", codigos_seed)

        # Todos os 34 municípios do seed agora batem 100% com o DV oficial do IBGE
        for mun in MUNICIPIOS_PUBLICOS_SEED:
            cod7 = mun["codigo_ibge"]
            calc7, foi_6 = snis_parser.converter_ibge_6_para_7(cod7[:6])
            self.assertTrue(foi_6)
            self.assertEqual(
                calc7,
                cod7,
                f"DV inconsistente para {mun['nome']} ({cod7})",
            )

        # Também garante consistência no espelho offline de dados do frontend
        ts_seed = (PROJECT_ROOT / "frontend" / "src" / "data" / "citinsightData.ts").read_text(
            encoding="utf-8"
        )
        self.assertNotIn("3136700", ts_seed)
        self.assertIn("3136702", ts_seed)

    def test_parse_payload_oficial_ibge_localidades_e_busca_sob_demanda(self) -> None:
        municipios = ibge_localidades.parse_localidades_ibge_payload(
            AMOSTRA_PAYLOAD_IBGE_LOCALIDADES
        )
        self.assertEqual(len(municipios), 5)

        por_cod = {m["codigo_ibge"]: m for m in municipios}
        self.assertEqual(por_cod["4209102"]["regiao"], "Sul")
        self.assertTrue(por_cod["4209102"]["is_principal"])
        self.assertEqual(por_cod["3136702"]["nome"], "Juiz de Fora")
        self.assertEqual(por_cod["3136702"]["uf"], "MG")
        self.assertEqual(por_cod["3136702"]["regiao"], "Sudeste")
        self.assertFalse(por_cod["3136702"]["is_principal"])
        # Fallback regiao-imediata -> São José dos Campos
        self.assertEqual(por_cod["3549904"]["uf"], "SP")
        self.assertEqual(por_cod["3549904"]["regiao"], "Sudeste")

        # Busca por código IBGE exato
        res_cod = ibge_localidades.buscar_municipios_localidades(municipios, "3136702")
        self.assertEqual(len(res_cod), 1)
        self.assertEqual(res_cod[0]["nome"], "Juiz de Fora")

        # Busca por nome insensível a acentos e maiúsculas
        res_nome = ibge_localidades.buscar_municipios_localidades(municipios, "sao jose")
        self.assertEqual(len(res_nome), 1)
        self.assertEqual(res_nome[0]["codigo_ibge"], "3549904")

        # Busca com filtro de UF
        res_uf = ibge_localidades.buscar_municipios_localidades(municipios, "m", uf="AM")
        self.assertEqual([m["nome"] for m in res_uf], ["Manaus"])

    def test_upsert_municipios_idempotente_duas_execucoes_sqlite(self) -> None:
        municipios = ibge_localidades.parse_localidades_ibge_payload(
            AMOSTRA_PAYLOAD_IBGE_LOCALIDADES
        )
        conn = _criar_schema_municipios_sqlite()
        try:
            # 1ª execução em blocos de 2 -> 3 lotes, 5 inseridos
            r1 = ibge_localidades.upsert_municipios_em_lote_sqlite(
                conn,
                municipios,
                tamanho_lote=2,
            )
            self.assertEqual(r1["lotes_processados"], 3)
            self.assertEqual(r1["inseridos"], 5)
            self.assertEqual(r1["atualizados"], 0)

            # 2ª execução idêntica -> 0 inseridos, 5 atualizados, 0 duplicatas
            r2 = ibge_localidades.upsert_municipios_em_lote_sqlite(
                conn,
                municipios,
                tamanho_lote=2,
            )
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 5)

            total = conn.execute("SELECT COUNT(*) FROM municipios").fetchone()[0]
            self.assertEqual(total, 5)
            jvl_principal = conn.execute(
                "SELECT is_principal FROM municipios WHERE codigo_ibge = ?",
                ("4209102",),
            ).fetchone()[0]
            self.assertEqual(jvl_principal, 1)
        finally:
            conn.close()

    def test_cli_aceita_ibge_localidades_sem_arquivo_e_exige_arquivo_para_csv(self) -> None:
        parser = ingestao_lote.construir_parser_cli()
        args = parser.parse_args(
            [
                "--fonte",
                "ibge_localidades",
                "--uf",
                "SC",
                "--tamanho-lote",
                "500",
                "--dry-run",
            ]
        )
        self.assertEqual(args.fonte, "ibge_localidades")
        self.assertIsNone(args.arquivo)
        self.assertEqual(args.uf, "SC")
        self.assertTrue(args.dry_run)

        # Dry-run em memória via sincronizar_localidades_ibge (sem internet e sem banco)
        res_dry = ibge_localidades.sincronizar_localidades_ibge(
            payload=AMOSTRA_PAYLOAD_IBGE_LOCALIDADES,
            uf_filtro="MG",
            dry_run=True,
        )
        self.assertEqual(res_dry["fonte"], "ibge_localidades")
        self.assertTrue(res_dry["dry_run"])
        self.assertEqual(res_dry["resumo_parse"]["municipios_validos"], 1)

        # Fontes CSV continuam exigindo --arquivo
        with self.assertRaises(ValueError):
            ingestao_lote.executar_ingestao_lote(fonte="snis_esgoto", arquivo=None, dry_run=True)

    @unittest.skipUnless(HAS_SQLALCHEMY, "SQLAlchemy não instalado neste ambiente")
    def test_upsert_localidades_idempotente_sqlalchemy_orm(self) -> None:
        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=engine)
        SessionLocalTest = sessionmaker(bind=engine)

        with SessionLocalTest() as db:
            r1 = ibge_localidades.sincronizar_localidades_ibge(
                db=db,
                payload=AMOSTRA_PAYLOAD_IBGE_LOCALIDADES,
                tamanho_lote=2,
            )
            r2 = ibge_localidades.sincronizar_localidades_ibge(
                db=db,
                payload=AMOSTRA_PAYLOAD_IBGE_LOCALIDADES,
                tamanho_lote=2,
            )
            self.assertEqual(r1["persistencia"]["inseridos"], 5)
            self.assertEqual(r2["persistencia"]["inseridos"], 0)
            self.assertEqual(r2["persistencia"]["atualizados"], 5)
            self.assertEqual(db.query(Municipio).count(), 5)
            encontrados = ibge_localidades.buscar_municipios_no_banco(db, "juiz de fora")
            self.assertEqual(len(encontrados), 1)
            self.assertEqual(encontrados[0]["codigo_ibge"], "3136702")


if __name__ == "__main__":
    unittest.main()
