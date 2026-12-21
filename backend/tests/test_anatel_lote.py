"""Testes automatizados do PR D — Anatel SCM + SMP em modo streaming/chunks."""

from __future__ import annotations

import importlib.util
import io
import sqlite3
import sys
import types
import unittest
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _carregar_modulos_pr_d() -> tuple[Any, Any]:
    try:
        from backend.services.etl import anatel_parser, ingestao_lote

        return anatel_parser, ingestao_lote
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

        return carregados["anatel_parser"], carregados["ingestao_lote"]


anatel_parser, ingestao_lote = _carregar_modulos_pr_d()

try:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from backend.database import Base
    from backend.models import MedicaoIndicador, Municipio

    HAS_SQLALCHEMY = True
except ImportError:
    HAS_SQLALCHEMY = False


class _StreamSemReadIntegral(io.StringIO):
    """Stream de teste que falha imediatamente se alguém tentar carregar o arquivo inteiro com `.read()`."""

    def read(self, _size: int | None = -1) -> str:  # type: ignore[override]
        raise AssertionError("Parser Anatel não deve chamar .read(); deve operar em streaming!")


# Amostra CSV oficial simplificada da Anatel (SCM — Banda Larga Fixa) com várias operadoras
# e duas competências (junho e dezembro/2024). Joinville e Maceió têm população; Cuiabá fica sem.
AMOSTRA_ANATEL_SCM_CSV = """\ufeffAno;Mês;UF;Município;Código IBGE Município;Empresa;Tecnologia;Acessos
2024;6;SC;Joinville;4209102;Operadora A;Fibra;110000
2024;6;SC;Joinville;4209102;Operadora B;Cabo;120000
2024;12;SC;Joinville;4209102;Operadora A;Fibra;150000
2024;12;SC;Joinville;4209102;Operadora B;Cabo;98600
2024;12;AL;Maceió;2704302;Operadora A;Fibra;215000
2024;12;AL;Maceió;2704302;Operadora C;Rádio;15000
2024;12;MT;Cuiabá;5103403;Operadora A;Fibra;190000
"""

# Amostra TSV Anatel (SMP — Banda Larga Móvel) usando coluna Competência (`2024-12` vs `2024-03`)
AMOSTRA_ANATEL_SMP_TSV = """\
Competência\tUF\tMunicípio\tCódigo IBGE Município\tTecnologia\tAcessos
2024-03\tSC\tJoinville\t4209102\t4G\t750000
2024-12\tSC\tJoinville\t4209102\t4G\t598400
2024-12\tSC\tJoinville\t4209102\t5G\t200000
2024-12\tAL\tMaceió\t2704302\t4G\t994464
2024-12\tMT\tCuiabá\t5103403\t5G\t720000
"""


def _criar_schema_sqlite_memoria() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.executescript(
        """
        CREATE TABLE municipios (
            codigo_ibge VARCHAR(7) PRIMARY KEY,
            nome VARCHAR(120) NOT NULL,
            uf VARCHAR(2) NOT NULL,
            is_principal INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE medicoes_indicadores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo_ibge VARCHAR(7) NOT NULL,
            indicador_codigo VARCHAR(80) NOT NULL,
            ano_referencia INTEGER NOT NULL,
            valor REAL NOT NULL,
            fonte VARCHAR(160) NOT NULL,
            status_workflow VARCHAR(40) NOT NULL DEFAULT 'validado',
            atualizado_em TEXT NOT NULL,
            UNIQUE (codigo_ibge, indicador_codigo, ano_referencia)
        );
        """
    )
    return conn


class TestAnatelStreamingLote(unittest.TestCase):
    """Valida leitura em streaming, cálculo por 100 hab, lacunas e upsert idempotente Anatel."""

    def test_streaming_scm_em_chunks_agrega_competencia_recente_e_preserva_none_sem_populacao(
        self,
    ) -> None:
        populacoes = {
            "4209102": 654_888,  # Joinville
            "2704302": 994_464,  # Maceió
            # 5103403 (Cuiabá) propositalmente ausente -> taxa DEVE permanecer None
        }
        stream = _StreamSemReadIntegral(AMOSTRA_ANATEL_SCM_CSV)

        res = anatel_parser.parse_anatel_stream(
            stream,
            servico="scm",
            populacoes_por_ibge=populacoes,
            chunk_size=2,  # 7 linhas de dados => 4 chunks
        )

        self.assertEqual(res["resumo"]["linhas_processadas"], 7)
        self.assertEqual(res["resumo"]["chunks_processados"], 4)
        self.assertEqual(res["resumo"]["municipios_encontrados"], 3)
        self.assertEqual(res["resumo"]["medicoes_validas"], 2)
        self.assertEqual(res["resumo"]["lacunas_sem_populacao"], 1)

        por_cod = {row["codigo_ibge"]: row for row in res["linhas_onda1"]}

        # Joinville: deve escolher dezembro (150.000 + 98.600 = 248.600), ignorando junho (230.000)
        jvl = por_cod["4209102"]
        self.assertEqual(jvl["competencia_referencia"], "2024-12")
        self.assertEqual(jvl["acessos_totais"], 248_600.0)
        self.assertAlmostEqual(
            jvl["banda_larga_fixa_scm_por_100_hab"],
            round((248_600.0 / 654_888) * 100.0, 2),
            places=2,
        )

        # Maceió: 215.000 + 15.000 = 230.000
        mcz = por_cod["2704302"]
        self.assertEqual(mcz["acessos_totais"], 230_000.0)
        self.assertAlmostEqual(
            mcz["banda_larga_fixa_scm_por_100_hab"],
            round((230_000.0 / 994_464) * 100.0, 2),
            places=2,
        )

        # Cuiabá sem população no mapa -> preserva acessos_totais, mas taxa por 100 hab é None
        cba = por_cod["5103403"]
        self.assertEqual(cba["acessos_totais"], 190_000.0)
        self.assertIsNone(cba["populacao_referencia"])
        self.assertIsNone(cba["banda_larga_fixa_scm_por_100_hab"])

        # Apenas Joinville e Maceió seguem como medições válidas para o banco
        self.assertEqual(len(res["medicoes"]), 2)
        for med in res["medicoes"]:
            self.assertEqual(med["indicador_codigo"], "ANATEL_SCM_POR_100_HAB")
            self.assertEqual(med["ano_referencia"], 2024)
            self.assertIsNotNone(med["valor"])

    def test_streaming_smp_agrega_4g_5g_dezembro_e_upsert_idempotente_sqlite(self) -> None:
        populacoes = {
            "4209102": 654_888,  # Joinville: 598.400 + 200.000 = 798.400 -> 121.91/100 hab
            "2704302": 994_464,  # Maceió: 994.464 -> 100.00/100 hab
        }
        res_scm = anatel_parser.parse_anatel_stream(
            _StreamSemReadIntegral(AMOSTRA_ANATEL_SCM_CSV),
            servico="scm",
            populacoes_por_ibge=populacoes,
            chunk_size=3,
        )
        res_smp = anatel_parser.parse_anatel_stream(
            _StreamSemReadIntegral(AMOSTRA_ANATEL_SMP_TSV),
            servico="smp",
            populacoes_por_ibge=populacoes,
            chunk_size=2,
        )

        por_cod_smp = {row["codigo_ibge"]: row for row in res_smp["linhas_onda1"]}
        self.assertEqual(por_cod_smp["4209102"]["competencia_referencia"], "2024-12")
        self.assertEqual(por_cod_smp["4209102"]["acessos_totais"], 798_400.0)
        self.assertEqual(por_cod_smp["4209102"]["banda_larga_movel_smp_por_100_hab"], 121.91)
        self.assertEqual(por_cod_smp["2704302"]["banda_larga_movel_smp_por_100_hab"], 100.0)
        self.assertIsNone(por_cod_smp["5103403"]["banda_larga_movel_smp_por_100_hab"])

        todas_medicoes = res_scm["medicoes"] + res_smp["medicoes"]  # 2 SCM + 2 SMP = 4 medições
        self.assertEqual(len(todas_medicoes), 4)

        conn = _criar_schema_sqlite_memoria()
        try:
            r1 = ingestao_lote.upsert_medicoes_em_lote_sqlite(conn, todas_medicoes, tamanho_lote=2)
            self.assertEqual(r1["lotes_processados"], 2)
            self.assertEqual(r1["inseridos"], 4)
            self.assertEqual(r1["atualizados"], 0)

            # 2ª execução idêntica -> 0 inseridos, 4 atualizados, 0 duplicatas
            r2 = ingestao_lote.upsert_medicoes_em_lote_sqlite(conn, todas_medicoes, tamanho_lote=2)
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 4)

            total = conn.execute("SELECT COUNT(*) FROM medicoes_indicadores").fetchone()[0]
            self.assertEqual(total, 4)
        finally:
            conn.close()

    def test_cli_aceita_fontes_anatel_scm_e_anatel_smp_com_chunk_size(self) -> None:
        parser = ingestao_lote.construir_parser_cli()
        args_scm = parser.parse_args(
            [
                "--fonte",
                "anatel_scm",
                "--arquivo",
                "Acessos_Banda_Larga_Fixa_2024.csv",
                "--codigos-ibge",
                "faixa_500k_1m",
                "--chunk-size",
                "2500",
                "--dry-run",
            ]
        )
        self.assertEqual(args_scm.fonte, "anatel_scm")
        self.assertEqual(args_scm.chunk_size, 2500)

        args_smp = parser.parse_args(
            [
                "--fonte",
                "anatel_smp",
                "--arquivo",
                "Acessos_Telefonia_Movel_2024.csv",
            ]
        )
        self.assertEqual(args_smp.fonte, "anatel_smp")
        self.assertEqual(args_smp.chunk_size, anatel_parser.CHUNK_SIZE_PADRAO)

    @unittest.skipUnless(HAS_SQLALCHEMY, "SQLAlchemy não instalado neste ambiente")
    def test_upsert_em_lote_idempotente_sqlalchemy_orm_anatel(self) -> None:
        populacoes = {"4209102": 654_888, "2704302": 994_464}
        medicoes = (
            anatel_parser.parse_anatel_stream(
                _StreamSemReadIntegral(AMOSTRA_ANATEL_SCM_CSV),
                servico="scm",
                populacoes_por_ibge=populacoes,
                chunk_size=2,
            )["medicoes"]
            + anatel_parser.parse_anatel_stream(
                _StreamSemReadIntegral(AMOSTRA_ANATEL_SMP_TSV),
                servico="smp",
                populacoes_por_ibge=populacoes,
                chunk_size=2,
            )["medicoes"]
        )
        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=engine)
        SessionLocalTest = sessionmaker(bind=engine)

        with SessionLocalTest() as db:
            r1 = ingestao_lote.upsert_medicoes_em_lote(db, medicoes, tamanho_lote=2)
            r2 = ingestao_lote.upsert_medicoes_em_lote(db, medicoes, tamanho_lote=2)
            self.assertEqual(r1["inseridos"], 4)
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 4)
            self.assertEqual(db.query(MedicaoIndicador).count(), 4)
            self.assertEqual(db.query(Municipio).count(), 2)


if __name__ == "__main__":
    unittest.main()
