"""Testes automatizados do PR C — SNIS/SINISA + DataSUS/e-Gestor AB em lote."""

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


def _carregar_modulos_pr_c() -> tuple[Any, Any, Any]:
    try:
        from backend.services.etl import datasus_parser, ingestao_lote, snis_parser

        return snis_parser, datasus_parser, ingestao_lote
    except ModuleNotFoundError:
        pkg_name = "backend.services.etl"
        if pkg_name not in sys.modules:
            pkg = types.ModuleType(pkg_name)
            pkg.__path__ = [str(PROJECT_ROOT / "backend" / "services" / "etl")]
            sys.modules[pkg_name] = pkg

        ordem = ("inep_ideb_parser", "snis_parser", "datasus_parser", "ingestao_lote")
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

        return carregados["snis_parser"], carregados["datasus_parser"], carregados["ingestao_lote"]


snis_parser, datasus_parser, ingestao_lote = _carregar_modulos_pr_c()

try:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from backend.database import Base
    from backend.models import MedicaoIndicador, Municipio

    HAS_SQLALCHEMY = True
except ImportError:
    HAS_SQLALCHEMY = False


# Amostra CSV SNIS/SINISA em memória misturando códigos IBGE de 6 dígitos (SNIS clássico)
# e 7 dígitos (SINISA), cabeçalho institucional, vírgula decimal e lacuna explícita ('-' / vazio).
AMOSTRA_SNIS_CSV = """\ufeffSistema Nacional de Informações sobre Saneamento - SNIS/SINISA
Série Histórica Municipal - Esgotamento Sanitário
Código do Município;Município;Estado;Ano de Referência;IN056 - Índice de atendimento total de esgoto
420910;Joinville;SC;2023;50,80
270430;Maceió;AL;2023;44,25%
3304904;São Gonçalo;RJ;2023;-
510340;Cuiabá;MT;2023;ND
"""

# Amostra TSV e-Gestor AB / DataSUS em memória usando códigos IBGE de 6 dígitos,
# múltiplas competências no mesmo ano (deve prevalecer a mais recente: 202412) e lacunas.
AMOSTRA_DATASUS_TSV = """\
Relatório de Histórico de Cobertura da Atenção Básica - e-Gestor AB
IBGE\tUF\tMunicípio\tCompetência\tCobertura AB (%)
420910\tSC\tJoinville\t202406\t74,50%
420910\tSC\tJoinville\t202412\t76,10%
270430\tAL\tMaceió\tdez/2024\t68,40%
330490\tRJ\tSão Gonçalo\t12/2024\t-
4205407\tSC\tFlorianópolis\t2024-12\t89,40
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


class TestSnisDatasusLote(unittest.TestCase):
    """Valida parsers SNIS/SINISA e DataSUS/e-Gestor AB + upsert idempotente em lote."""

    def test_conversao_ibge_6_para_7_digitos_codigos_oficiais_e_excecoes(self) -> None:
        casos_oficiais = {
            "420910": "4209102",  # Joinville (SC)
            "420540": "4205407",  # Florianópolis (SC)
            "411370": "4113700",  # Londrina (PR)
            "270430": "2704302",  # Maceió (AL)
            "330490": "3304904",  # São Gonçalo (RJ)
            "510340": "5103403",  # Cuiabá (MT)
            "313670": "3136702",  # Juiz de Fora (MG — DV oficial IBGE)
            "355030": "3550308",  # São Paulo (SP)
            "220191": "2201919",  # Bom Princípio do Piauí (PI — exceção histórica IBGE)
        }
        for cod6, cod7_oficial in casos_oficiais.items():
            convertido, foi_6 = snis_parser.converter_ibge_6_para_7(cod6)
            self.assertTrue(foi_6)
            self.assertEqual(convertido, cod7_oficial)

            # Código já com 7 dígitos permanece intacto
            mantido, foi_6_again = snis_parser.converter_ibge_6_para_7(cod7_oficial)
            self.assertFalse(foi_6_again)
            self.assertEqual(mantido, cod7_oficial)

        # Código inválido (muito curto) retorna None
        invalido, foi_inv = snis_parser.converter_ibge_6_para_7("1234")
        self.assertIsNone(invalido)
        self.assertFalse(foi_inv)

    def test_parse_snis_converte_6_para_7_e_preserva_none_sem_estimar(self) -> None:
        res = snis_parser.parse_snis_stream(io.StringIO(AMOSTRA_SNIS_CSV))

        self.assertEqual(res["resumo"]["municipios_encontrados"], 4)
        self.assertEqual(res["resumo"]["convertidos_ibge_6_para_7"], 3)
        self.assertEqual(res["resumo"]["medicoes_validas"], 2)
        self.assertEqual(res["resumo"]["lacunas_preservadas"], 2)

        por_cod = {row["codigo_ibge"]: row for row in res["linhas_onda1"]}
        self.assertEqual(por_cod["4209102"]["cobertura_esgoto_pct"], 50.8)
        self.assertEqual(por_cod["2704302"]["cobertura_esgoto_pct"], 44.25)
        self.assertIsNone(por_cod["3304904"]["cobertura_esgoto_pct"])
        self.assertIsNone(por_cod["5103403"]["cobertura_esgoto_pct"])

        # Apenas medições válidas seguem para o banco (zero valores nulos ou fabricados)
        self.assertEqual(len(res["medicoes"]), 2)
        for med in res["medicoes"]:
            self.assertEqual(med["indicador_codigo"], "COLETA_ESGOTO_PCT")
            self.assertEqual(med["ano_referencia"], 2023)
            self.assertIsNotNone(med["valor"])

    def test_parse_datasus_converte_6_para_7_consolida_dezembro_e_preserva_none(self) -> None:
        res = datasus_parser.parse_datasus_stream(io.StringIO(AMOSTRA_DATASUS_TSV))

        self.assertEqual(res["resumo"]["municipios_encontrados"], 4)
        self.assertEqual(res["resumo"]["convertidos_ibge_6_para_7"], 4)
        self.assertEqual(res["resumo"]["medicoes_validas"], 3)
        self.assertEqual(res["resumo"]["lacunas_preservadas"], 1)

        por_cod = {row["codigo_ibge"]: row for row in res["linhas_onda1"]}
        # Joinville teve 202406 (74,5%) e 202412 (76,1%) -> prevalece a competência mais recente
        self.assertEqual(por_cod["4209102"]["cobertura_atencao_basica_pct"], 76.1)
        self.assertEqual(por_cod["4209102"]["competencia_referencia"], "202412")
        self.assertEqual(por_cod["2704302"]["cobertura_atencao_basica_pct"], 68.4)
        self.assertEqual(por_cod["4205407"]["cobertura_atencao_basica_pct"], 89.4)
        # São Gonçalo com '-' permanece None
        self.assertIsNone(por_cod["3304904"]["cobertura_atencao_basica_pct"])

        self.assertEqual(len(res["medicoes"]), 3)
        for med in res["medicoes"]:
            self.assertEqual(med["indicador_codigo"], "COBERTURA_ATENCAO_BASICA_PCT")
            self.assertEqual(med["ano_referencia"], 2024)
            self.assertIsNotNone(med["valor"])

    def test_upsert_em_lote_idempotente_snis_e_datasus_sem_duplicar_sqlite(self) -> None:
        medicoes_snis = snis_parser.parse_snis_stream(io.StringIO(AMOSTRA_SNIS_CSV))["medicoes"]
        medicoes_datasus = datasus_parser.parse_datasus_stream(
            io.StringIO(AMOSTRA_DATASUS_TSV)
        )["medicoes"]
        todas_medicoes = medicoes_snis + medicoes_datasus  # 2 SNIS + 3 DataSUS = 5 medições

        conn = _criar_schema_sqlite_memoria()
        try:
            # 1ª carga em blocos de 2 registros -> 3 lotes
            r1 = ingestao_lote.upsert_medicoes_em_lote_sqlite(conn, todas_medicoes, tamanho_lote=2)
            self.assertEqual(r1["lotes_processados"], 3)
            self.assertEqual(r1["inseridos"], 5)
            self.assertEqual(r1["atualizados"], 0)
            self.assertEqual(r1["municipios_criados"], 3)  # Joinville, Maceió, Florianópolis

            # 2ª carga idêntica -> 0 inseridos, 5 atualizados, 0 duplicatas
            r2 = ingestao_lote.upsert_medicoes_em_lote_sqlite(conn, todas_medicoes, tamanho_lote=2)
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 5)
            self.assertEqual(r2["municipios_criados"], 0)

            total_meds = conn.execute("SELECT COUNT(*) FROM medicoes_indicadores").fetchone()[0]
            self.assertEqual(total_meds, 5)
        finally:
            conn.close()

    def test_cli_aceita_fontes_snis_esgoto_e_datasus_ab(self) -> None:
        parser = ingestao_lote.construir_parser_cli()
        args_snis = parser.parse_args(
            [
                "--fonte",
                "snis_esgoto",
                "--arquivo",
                "snis_2023.csv",
                "--codigos-ibge",
                "faixa_500k_1m",
                "--ano-referencia",
                "2023",
                "--dry-run",
            ]
        )
        self.assertEqual(args_snis.fonte, "snis_esgoto")
        self.assertEqual(args_snis.ano_referencia, 2023)

        args_ab = parser.parse_args(
            [
                "--fonte",
                "datasus_ab",
                "--arquivo",
                "egestor_ab_2024.tsv",
                "--codigos-ibge",
                "4209102,2704302",
            ]
        )
        self.assertEqual(args_ab.fonte, "datasus_ab")
        self.assertEqual(
            ingestao_lote.resolver_filtro_codigos_ibge(args_ab.codigos_ibge),
            ["4209102", "2704302"],
        )

    @unittest.skipUnless(HAS_SQLALCHEMY, "SQLAlchemy não instalado neste ambiente")
    def test_upsert_em_lote_idempotente_sqlalchemy_orm_snis_e_datasus(self) -> None:
        medicoes = (
            snis_parser.parse_snis_stream(io.StringIO(AMOSTRA_SNIS_CSV))["medicoes"]
            + datasus_parser.parse_datasus_stream(io.StringIO(AMOSTRA_DATASUS_TSV))["medicoes"]
        )
        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=engine)
        SessionLocalTest = sessionmaker(bind=engine)

        with SessionLocalTest() as db:
            r1 = ingestao_lote.upsert_medicoes_em_lote(db, medicoes, tamanho_lote=2)
            r2 = ingestao_lote.upsert_medicoes_em_lote(db, medicoes, tamanho_lote=2)
            self.assertEqual(r1["inseridos"], 5)
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 5)
            self.assertEqual(db.query(MedicaoIndicador).count(), 5)
            self.assertEqual(db.query(Municipio).count(), 3)


if __name__ == "__main__":
    unittest.main()
