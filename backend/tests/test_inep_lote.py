"""Testes automatizados do PR B — Motor de ingestão em lote + parser Inep/IDEB."""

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


def _carregar_modulos_pr_b() -> tuple[Any, Any]:
    try:
        from backend.services.etl import inep_ideb_parser, ingestao_lote

        return inep_ideb_parser, ingestao_lote
    except ModuleNotFoundError:
        pkg_name = "backend.services.etl"
        if pkg_name not in sys.modules:
            pkg = types.ModuleType(pkg_name)
            pkg.__path__ = [str(PROJECT_ROOT / "backend" / "services" / "etl")]
            sys.modules[pkg_name] = pkg

        parser_path = PROJECT_ROOT / "backend" / "services" / "etl" / "inep_ideb_parser.py"
        spec_p = importlib.util.spec_from_file_location(f"{pkg_name}.inep_ideb_parser", parser_path)
        assert spec_p is not None and spec_p.loader is not None
        mod_parser = importlib.util.module_from_spec(spec_p)
        sys.modules[spec_p.name] = mod_parser
        spec_p.loader.exec_module(mod_parser)

        lote_path = PROJECT_ROOT / "backend" / "services" / "etl" / "ingestao_lote.py"
        spec_l = importlib.util.spec_from_file_location(f"{pkg_name}.ingestao_lote", lote_path)
        assert spec_l is not None and spec_l.loader is not None
        mod_lote = importlib.util.module_from_spec(spec_l)
        sys.modules[spec_l.name] = mod_lote
        spec_l.loader.exec_module(mod_lote)
        return mod_parser, mod_lote


inep_ideb_parser, ingestao_lote = _carregar_modulos_pr_b()

try:
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    from backend.database import Base
    from backend.models import MedicaoIndicador, Municipio

    HAS_SQLALCHEMY = True
except ImportError:
    HAS_SQLALCHEMY = False


# Amostra CSV em memória no padrão oficial do Inep (com linhas de banner, vírgula decimal,
# anos pares que DEVEM ser ignorados e células '-' / 'ND' que DEVEM ficar None).
AMOSTRA_CSV_ANOS_INICIAIS = """\ufeffMinistério da Educação - Instituto Nacional de Estudos e Pesquisas Educacionais Anísio Teixeira
IDEB - Resultados e Metas (Anos Iniciais do Ensino Fundamental)
SG_UF;CO_MUNICIPIO;NO_MUNICIPIO;REDE;VL_OBSERVADO_2019;VL_OBSERVADO_2020;VL_OBSERVADO_2021;VL_OBSERVADO_2022;VL_OBSERVADO_2023;VL_OBSERVADO_2024;VL_PROJECAO_2023
SC;4209102;Joinville;Municipal;6,6;6,7;6,8;6,85;6,9;7,0;6,7
SC;4209102;Joinville;Estadual;5,4;5,5;5,6;5,65;5,7;5,8;5,5
SC;4209102;Joinville;Pública;6,4;6,5;6,6;6,65;6,7;6,8;6,5
AL;2704302;Maceió;Municipal;4,9;;5,1;-;5,4;5,5;5,2
SP;3552205;Sorocaba;Municipal;6,2;6,3;ND;;6,4;6,5;6,3
"""

AMOSTRA_TSV_ANOS_FINAIS = """\
SG_UF\tCO_MUNICIPIO\tNO_MUNICIPIO\tREDE\tVL_OBSERVADO_2019\tVL_OBSERVADO_2021\tVL_OBSERVADO_2023
SC\t4209102\tJoinville\tMunicipal\t5,6\t5,7\t5,9
AL\t2704302\tMaceió\tMunicipal\t4,2\t4,4\t4,6
SP\t3552205\tSorocaba\tMunicipal\t5,1\t-\tND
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


class TestInepParserEIngestaoLote(unittest.TestCase):
    """Testa parser oficial Inep/IDEB e upsert em lote idempotente em memória."""

    def test_parse_anos_iniciais_e_finais_ciclos_bienais_sem_interpolacao(self) -> None:
        res_ai = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(AMOSTRA_CSV_ANOS_INICIAIS),
            etapa="anos_iniciais",
        )
        res_af = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(AMOSTRA_TSV_ANOS_FINAIS),
            etapa="anos_finais",
        )
        combinado = inep_ideb_parser.mesclar_resultados_inep(res_ai, res_af)

        linhas = combinado["linhas_onda1"]
        anos_presentes = sorted({r["ano_referencia"] for r in linhas})

        # Apenas ciclos bienais oficiais (2019, 2021, 2023) — jamais 2020, 2022 ou 2024
        self.assertEqual(anos_presentes, [2019, 2021, 2023])
        for ano_par in (2020, 2022, 2024):
            self.assertNotIn(ano_par, anos_presentes)

        por_chave = {(r["codigo_ibge"], r["ano_referencia"]): r for r in linhas}

        # Joinville: rede Municipal prevalece sobre Pública e ignora Estadual
        self.assertEqual(por_chave[("4209102", 2019)]["ideb_anos_iniciais"], 6.6)
        self.assertEqual(por_chave[("4209102", 2021)]["ideb_anos_iniciais"], 6.8)
        self.assertEqual(por_chave[("4209102", 2023)]["ideb_anos_iniciais"], 6.9)
        self.assertEqual(por_chave[("4209102", 2019)]["ideb_anos_finais"], 5.6)
        self.assertEqual(por_chave[("4209102", 2021)]["ideb_anos_finais"], 5.7)
        self.assertEqual(por_chave[("4209102", 2023)]["ideb_anos_finais"], 5.9)

        # Maceió (fora dos 5 antigos, parte das 32 cidades 500k–1M)
        self.assertEqual(por_chave[("2704302", 2023)]["ideb_anos_iniciais"], 5.4)
        self.assertEqual(por_chave[("2704302", 2023)]["ideb_anos_finais"], 4.6)

        # Sorocaba: células 'ND' e '-' permanecem estritamente None (zero interpolação/chute)
        self.assertIsNone(por_chave[("3552205", 2021)]["ideb_anos_iniciais"])
        self.assertIsNone(por_chave[("3552205", 2021)]["ideb_anos_finais"])
        self.assertIsNone(por_chave[("3552205", 2023)]["ideb_anos_finais"])
        self.assertEqual(por_chave[("3552205", 2019)]["ideb_anos_iniciais"], 6.2)
        self.assertEqual(por_chave[("3552205", 2019)]["ideb_anos_finais"], 5.1)
        self.assertEqual(por_chave[("3552205", 2023)]["ideb_anos_iniciais"], 6.4)

        # Medições normalizadas contêm apenas notas reais (nenhuma medição nula ou de ano par)
        # 3 cidades x 3 anos x 2 etapas = 18 slots; 3 são lacunas (Sorocaba 2021 AI/AF e 2023 AF) => 15 medições válidas
        self.assertEqual(len(combinado["medicoes"]), 15)
        self.assertEqual(combinado["resumo"]["lacunas_preservadas"], 3)
        for med in combinado["medicoes"]:
            self.assertIn(med["ano_referencia"], {2019, 2021, 2023})
            self.assertIn(med["indicador_codigo"], {"IDEB_ANOS_INICIAIS", "IDEB_ANOS_FINAIS"})
            self.assertIsNotNone(med["valor"])

    def test_formato_consolidado_ignora_anos_pares_e_filtra_codigos_ibge(self) -> None:
        csv_consolidado = """\
codigo_ibge,municipio,uf,ano_referencia,ideb_anos_iniciais,ideb_anos_finais
4209102,Joinville,SC,2020,6.7,5.7
4209102,Joinville,SC,2023,6.9,5.9
2704302,Maceió,AL,2023,5.4,
"""
        res = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(csv_consolidado),
            codigos_ibge=["2704302"],
        )
        self.assertEqual(len(res["linhas_onda1"]), 1)
        row = res["linhas_onda1"][0]
        self.assertEqual(row["codigo_ibge"], "2704302")
        self.assertEqual(row["ano_referencia"], 2023)
        self.assertEqual(row["ideb_anos_iniciais"], 5.4)
        self.assertIsNone(row["ideb_anos_finais"])
        self.assertEqual(len(res["medicoes"]), 1)

    def test_upsert_em_lote_idempotente_duas_execucoes_sem_duplicar_sqlite(self) -> None:
        res_ai = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(AMOSTRA_CSV_ANOS_INICIAIS),
            etapa="anos_iniciais",
        )
        res_af = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(AMOSTRA_TSV_ANOS_FINAIS),
            etapa="anos_finais",
        )
        medicoes = inep_ideb_parser.mesclar_resultados_inep(res_ai, res_af)["medicoes"]

        # Inclui propositalmente um registro nulo que deve ser ignorado sem falhar
        medicoes_com_nulo = list(medicoes) + [
            {
                "codigo_ibge": "3552205",
                "municipio": "Sorocaba",
                "uf": "SP",
                "indicador_codigo": "IDEB_ANOS_FINAIS",
                "ano_referencia": 2023,
                "valor": None,
                "fonte": "Inep / MEC",
            }
        ]

        conn = _criar_schema_sqlite_memoria()
        try:
            # 1ª execução em blocos pequenos (tamanho_lote=4 -> 4 lotes para 15 medições)
            r1 = ingestao_lote.upsert_medicoes_em_lote_sqlite(
                conn,
                medicoes_com_nulo,
                tamanho_lote=4,
            )
            self.assertEqual(r1["lotes_processados"], 4)
            self.assertEqual(r1["inseridos"], 15)
            self.assertEqual(r1["atualizados"], 0)
            self.assertEqual(r1["ignorados_nulos"], 1)
            self.assertEqual(r1["municipios_criados"], 3)

            # 2ª execução com os mesmos dados -> 0 inseridos, 15 atualizados, 0 duplicatas
            r2 = ingestao_lote.upsert_medicoes_em_lote_sqlite(
                conn,
                medicoes_com_nulo,
                tamanho_lote=4,
            )
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 15)
            self.assertEqual(r2["municipios_criados"], 0)

            total_medicoes = conn.execute("SELECT COUNT(*) FROM medicoes_indicadores").fetchone()[0]
            total_municipios = conn.execute("SELECT COUNT(*) FROM municipios").fetchone()[0]
            self.assertEqual(total_medicoes, 15)
            self.assertEqual(total_municipios, 3)
        finally:
            conn.close()

    def test_cli_argumentos_e_filtro_faixa_500k_1m(self) -> None:
        parser = ingestao_lote.construir_parser_cli()
        args = parser.parse_args(
            [
                "--fonte",
                "inep_ideb",
                "--arquivo",
                "ideb_iniciais.csv",
                "--arquivo-finais",
                "ideb_finais.csv",
                "--codigos-ibge",
                "faixa_500k_1m",
                "--tamanho-lote",
                "200",
                "--dry-run",
            ]
        )
        self.assertEqual(args.fonte, "inep_ideb")
        self.assertEqual(args.tamanho_lote, 200)
        self.assertTrue(args.dry_run)

        codigos_32 = ingestao_lote.resolver_filtro_codigos_ibge(args.codigos_ibge)
        self.assertIsNotNone(codigos_32)
        self.assertEqual(len(codigos_32), 32)
        self.assertIn("4209102", codigos_32)
        self.assertIn("2704302", codigos_32)

        self.assertIsNone(ingestao_lote.resolver_filtro_codigos_ibge(None))
        self.assertEqual(
            ingestao_lote.resolver_filtro_codigos_ibge("4209102, 4205407"),
            ["4209102", "4205407"],
        )

    @unittest.skipUnless(HAS_SQLALCHEMY, "SQLAlchemy não instalado neste ambiente")
    def test_upsert_em_lote_idempotente_sqlalchemy_orm(self) -> None:
        res_ai = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(AMOSTRA_CSV_ANOS_INICIAIS),
            etapa="anos_iniciais",
        )
        res_af = inep_ideb_parser.parse_inep_ideb_stream(
            io.StringIO(AMOSTRA_TSV_ANOS_FINAIS),
            etapa="anos_finais",
        )
        medicoes = inep_ideb_parser.mesclar_resultados_inep(res_ai, res_af)["medicoes"]

        engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        Base.metadata.create_all(bind=engine)
        SessionLocalTest = sessionmaker(bind=engine)

        with SessionLocalTest() as db:
            r1 = ingestao_lote.upsert_medicoes_em_lote(db, medicoes, tamanho_lote=5)
            r2 = ingestao_lote.upsert_medicoes_em_lote(db, medicoes, tamanho_lote=5)
            self.assertEqual(r1["inseridos"], 15)
            self.assertEqual(r1["atualizados"], 0)
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["atualizados"], 15)
            self.assertEqual(db.query(MedicaoIndicador).count(), 15)
            self.assertEqual(db.query(Municipio).count(), 3)


if __name__ == "__main__":
    unittest.main()
