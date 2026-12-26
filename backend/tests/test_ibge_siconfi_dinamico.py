"""Testes automatizados do PR A — ETL dinâmico IBGE + Siconfi (32/32 + modo sem disco)."""

from __future__ import annotations

import ast
import importlib.util
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import patch

from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED

PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _carregar_modulo_ibge_siconfi() -> Any:
    try:
        from backend.services.etl import ibge_siconfi as mod

        return mod
    except ModuleNotFoundError:
        # Permite executar os testes do coletor IBGE/Siconfi mesmo em ambientes sem pandas
        # (exigido apenas pelos coletores legados importados no __init__.py do pacote etl).
        pkg_name = "backend.services.etl"
        if pkg_name not in sys.modules:
            pkg = types.ModuleType(pkg_name)
            pkg.__path__ = [str(PROJECT_ROOT / "backend" / "services" / "etl")]
            sys.modules[pkg_name] = pkg
        mod_path = PROJECT_ROOT / "backend" / "services" / "etl" / "ibge_siconfi.py"
        spec = importlib.util.spec_from_file_location(f"{pkg_name}.ibge_siconfi", mod_path)
        assert spec is not None and spec.loader is not None
        mod = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = mod
        spec.loader.exec_module(mod)
        return mod


ibge_siconfi = _carregar_modulo_ibge_siconfi()


def _payload_siconfi_por_anexo(codigo_ibge: str, anexo: str) -> list[dict[str, Any]]:
    fator = (int(codigo_ibge[-2:]) % 7) + 1
    if anexo == "DCA-Anexo I-C":
        return [
            {
                "coluna": "Receitas Brutas Realizadas",
                "conta": "Receitas (Exceto Intra-Orçamentárias) (I)",
                "valor": 3_000_000_000.0 + fator * 150_000_000.0,
            }
        ]
    if anexo == "DCA-Anexo I-D":
        return [
            {
                "coluna": "Despesas Empenhadas",
                "conta": "Total das Despesas",
                "valor": 2_800_000_000.0 + fator * 120_000_000.0,
            },
            {
                "coluna": "Despesas Empenhadas",
                "conta": "Investimentos",
                "valor": 310_000_000.0 + fator * 15_000_000.0,
            },
        ]
    if anexo == "DCA-Anexo I-E":
        return [
            {
                "coluna": "Despesas Empenhadas",
                "cod_conta": "04.126",
                "conta": "126 - Tecnologia da Informação",
                "valor": 35_000_000.0 + fator * 3_500_000.0,
            }
        ]
    return []


class TestIbgeSiconfiDinamico(unittest.TestCase):
    """Valida escopo dinâmico, paginação/retry Siconfi, Subfunção 126 e modo sem disco."""

    def test_lista_dinamica_2_cidades_inclui_municipio_fora_benchmark_5_e_subfuncao_126(self) -> None:
        codigos = ["4209102", "2704302"]  # Joinville (SC) + Maceió (AL, fora da lista fixa de 5)

        def fake_pop(cods: list[str], **_kwargs: Any) -> tuple[dict[str, int], dict[str, Any]]:
            pops = {"4209102": 654888, "2704302": 994464}
            return {c: pops[c] for c in cods if c in pops}, {"fonte": "mock"}

        def fake_siconfi(cod: str, _ano: int, anexo: str, **_kwargs: Any) -> list[dict[str, Any]]:
            return _payload_siconfi_por_anexo(cod, anexo)

        with tempfile.TemporaryDirectory() as tmp_dir:
            pasta_inexistente = Path(tmp_dir) / "nao_deve_ser_criada"
            with (
                patch.object(ibge_siconfi, "DADOS_BRUTOS_DIR", pasta_inexistente),
                patch.object(ibge_siconfi, "BRONZE_PATH", pasta_inexistente / "bronze.json"),
                patch.object(ibge_siconfi, "SILVER_ONDA1_PATH", pasta_inexistente / "silver.csv"),
                patch.object(ibge_siconfi, "coletar_populacao_ibge", side_effect=fake_pop),
                patch.object(ibge_siconfi, "coletar_siconfi_dca", side_effect=fake_siconfi),
            ):
                res = ibge_siconfi.executar_coleta_ibge_siconfi(
                    ano_referencia=2023,
                    codigos_ibge=codigos,
                    salvar_em_disco=False,
                    pausa_siconfi_segundos=0.0,
                )

            self.assertEqual(res["registros"], 2)
            self.assertEqual(res["codigos_coletados"], codigos)
            self.assertEqual(res["cobertura_subfuncao_126"], 2)
            self.assertFalse(res["salvou_em_disco"])
            self.assertIsNone(res["bronze_path"])
            self.assertIsNone(res["silver_path"])
            self.assertFalse(
                pasta_inexistente.exists(),
                "Modo salvar_em_disco=False não pode criar nem escrever em dados_brutos/",
            )

            por_cod = {row["codigo_ibge"]: row for row in res["linhas"]}
            self.assertEqual(set(por_cod.keys()), set(codigos))
            self.assertEqual(por_cod["2704302"]["municipio"], "Maceió")
            self.assertGreater(por_cod["2704302"]["despesa_subfuncao_126_ti"], 0)
            self.assertGreater(por_cod["2704302"]["pct_despesa_subfuncao_126_ti"], 0)
            self.assertGreater(por_cod["4209102"]["despesa_ti_per_capita"], 0)

    def test_escopo_padrao_32_cidades_500k_1m_coleta_subfuncao_126_sem_disco_no_render(self) -> None:
        esperados_32 = [
            m["codigo_ibge"]
            for m in MUNICIPIOS_PUBLICOS_SEED
            if 500_000 <= int(m["populacao_2024"]) <= 1_000_000
        ]
        self.assertEqual(len(esperados_32), 32)
        pops_32 = {
            m["codigo_ibge"]: int(m["populacao_2024"])
            for m in MUNICIPIOS_PUBLICOS_SEED
            if 500_000 <= int(m["populacao_2024"]) <= 1_000_000
        }

        def fake_pop(cods: list[str], **_kwargs: Any) -> tuple[dict[str, int], dict[str, Any]]:
            return {c: pops_32[c] for c in cods if c in pops_32}, {"fonte": "mock"}

        def fake_siconfi(cod: str, _ano: int, anexo: str, **_kwargs: Any) -> list[dict[str, Any]]:
            return _payload_siconfi_por_anexo(cod, anexo)

        with tempfile.TemporaryDirectory() as tmp_dir:
            pasta_render = Path(tmp_dir) / "dados_brutos_render"
            with (
                patch.dict(os.environ, {"RENDER": "true"}, clear=False),
                patch.object(ibge_siconfi, "DADOS_BRUTOS_DIR", pasta_render),
                patch.object(ibge_siconfi, "BRONZE_PATH", pasta_render / "bronze.json"),
                patch.object(ibge_siconfi, "SILVER_ONDA1_PATH", pasta_render / "silver.csv"),
                patch.object(ibge_siconfi, "coletar_populacao_ibge", side_effect=fake_pop),
                patch.object(ibge_siconfi, "coletar_siconfi_dca", side_effect=fake_siconfi),
            ):
                os.environ.pop("ETL_SALVAR_DISCO", None)
                self.assertFalse(ibge_siconfi.deve_salvar_em_disco_padrao())

                # Sem passar codigos_ibge -> deve resolver automaticamente as 32 cidades da faixa 500k–1M
                res = ibge_siconfi.executar_coleta_ibge_siconfi(
                    ano_referencia=2023,
                    pausa_siconfi_segundos=0.0,
                )

            self.assertEqual(res["registros"], 32)
            self.assertEqual(res["cobertura_subfuncao_126"], 32)
            self.assertEqual(set(res["codigos_coletados"]), set(esperados_32))
            self.assertFalse(res["salvou_em_disco"])
            self.assertFalse(pasta_render.exists())
            for row in res["linhas"]:
                self.assertIsNotNone(row["despesa_subfuncao_126_ti"])
                self.assertIsNotNone(row["pct_despesa_subfuncao_126_ti"])

    def test_siconfi_paginacao_offset_retry_e_pausa_captura_subfuncao_126_na_pagina_2(self) -> None:
        chamadas: list[dict[str, Any]] = []
        pausas: list[float] = []
        estado = {"falhou_uma_vez": False}

        def fake_http_get(_url: str, params: dict[str, Any], timeout: int = 25) -> dict[str, Any]:
            _ = timeout
            chamadas.append(dict(params))
            offset = int(params.get("offset", 0))
            if offset == 0 and not estado["falhou_uma_vez"]:
                estado["falhou_uma_vez"] = True
                raise ibge_siconfi._HttpRetryableError("HTTP 429 Too Many Requests")

            if offset == 0:
                return {
                    "items": [
                        {
                            "coluna": "Despesas Empenhadas",
                            "cod_conta": "04.122",
                            "conta": "122 - Administração Geral",
                            "valor": 120_000_000.0,
                        }
                    ],
                    "count": 1,
                    "hasMore": True,
                }
            return {
                "items": [
                    {
                        "coluna": "Despesas Empenhadas",
                        "cod_conta": "04.126",
                        "conta": "126 - Tecnologia da Informação",
                        "valor": 42_500_000.0,
                    }
                ],
                "count": 1,
                "hasMore": False,
            }

        with patch.object(ibge_siconfi, "_http_get_json", side_effect=fake_http_get):
            itens = ibge_siconfi.coletar_siconfi_dca(
                "4209102",
                2023,
                "DCA-Anexo I-E",
                pausa_segundos=0.25,
                max_tentativas=3,
                backoff_base=0.1,
                sleep_fn=pausas.append,
            )

        self.assertEqual(len(itens), 2)
        self.assertEqual(len(chamadas), 3)  # 1 falha 429 + página 1 + página 2 (offset=1)
        self.assertEqual(chamadas[-1].get("offset"), 1)
        self.assertGreaterEqual(len(pausas), 2)  # backoff do retry + pausa entre chamadas

        valor_126 = ibge_siconfi._extrair_subfuncao_126_anexo_ie(itens)
        self.assertEqual(valor_126, 42_500_000.0)

    def test_lacunas_permanecem_nulas_sem_inventar_zeros(self) -> None:
        # Município brasileiro qualquer (ex.: São Paulo 3550308) sem Anexo I-E declarado
        def fake_pop(cods: list[str], **_kwargs: Any) -> tuple[dict[str, int], dict[str, Any]]:
            return {c: 11_451_999 for c in cods}, {"fonte": "mock"}

        def fake_siconfi(cod: str, _ano: int, anexo: str, **_kwargs: Any) -> list[dict[str, Any]]:
            if anexo == "DCA-Anexo I-E":
                return []  # Ausente
            return _payload_siconfi_por_anexo(cod, anexo)

        with (
            patch.object(ibge_siconfi, "coletar_populacao_ibge", side_effect=fake_pop),
            patch.object(ibge_siconfi, "coletar_siconfi_dca", side_effect=fake_siconfi),
        ):
            res = ibge_siconfi.executar_coleta_ibge_siconfi(
                ano_referencia=2023,
                codigos_ibge=["3550308"],
                salvar_em_disco=False,
                pausa_siconfi_segundos=0.0,
            )

        self.assertEqual(res["registros"], 1)
        self.assertEqual(res["cobertura_subfuncao_126"], 0)
        row = res["linhas"][0]
        self.assertEqual(row["codigo_ibge"], "3550308")
        self.assertIsNotNone(row["receita_per_capita"])
        self.assertIsNone(row["despesa_subfuncao_126_ti"])
        self.assertIsNone(row["despesa_ti_per_capita"])
        self.assertIsNone(row["pct_despesa_subfuncao_126_ti"])

    def test_endpoints_existentes_e_estrutura_main_py_permanecem_intactos(self) -> None:
        main_src = (PROJECT_ROOT / "backend" / "main.py").read_text(encoding="utf-8")
        # Valida sintaxe Python completa de backend/main.py e ibge_siconfi.py
        ast.parse(main_src)
        ast.parse(
            (PROJECT_ROOT / "backend" / "services" / "etl" / "ibge_siconfi.py").read_text(
                encoding="utf-8"
            )
        )

        rotas_obrigatorias = [
            "/api/v1/municipios",
            "/api/v1/medicoes",
            "/api/v1/benchmark/faixa-populacional",
            "/api/v1/benchmark/comparar",
            "/api/v1/benchmark/serie-historica",
            "/api/v1/auditoria/onda1",
            "/api/v1/etl/executar",
            "/api/v1/etl/status/{job_id}",
            "/api/v1/governanca/secretarias",
            "/api/v1/governanca/prefeita-overview",
            "/api/v1/okrs",
            "/api/v1/okrs/matriz",
        ]
        for rota in rotas_obrigatorias:
            self.assertIn(rota, main_src, f"Rota existente ausente em backend/main.py: {rota}")

        self.assertIn("verificar_token_etl", main_src)
        self.assertIn("_persistir_linhas_onda1", main_src)
        self.assertIn("codigos_ibge", main_src)
        self.assertIn("salvar_em_disco", main_src)


if __name__ == "__main__":
    unittest.main()
