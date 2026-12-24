"""Testes unitários da Matriz de Impacto (Operacional -> Estratégico)."""

from __future__ import annotations

import importlib.util
import sqlite3
import unittest
from pathlib import Path

from backend.services.benchmark import (
    MUNICIPIOS_PUBLICOS_SEED,
    calcular_benchmark_faixa,
)
from backend.services.governanca_seed import SECRETARIAS_JOINVILLE_SEED
from backend.services.matriz_impacto import (
    CATALOGO_VINCULOS_OPERACIONAIS_SEED,
    calcular_score_prioridade,
    montar_matriz_impacto,
    peso_por_nivel_impacto,
    resolver_codigo_estrategico,
    seed_vinculos_operacionais_sqlite,
)

HAS_SQLALCHEMY_FASTAPI = (
    importlib.util.find_spec("sqlalchemy") is not None
    and importlib.util.find_spec("fastapi") is not None
)


def _criar_tabela_vinculos_sqlite(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE vinculo_operacional_estrategico (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            indicador_operacional VARCHAR(180) NOT NULL,
            origem VARCHAR(120) NOT NULL,
            pasta_sigla VARCHAR(20) NOT NULL,
            status_esteira VARCHAR(24) NOT NULL
                CHECK (status_esteira IN ('Publicado', 'QA', 'Backlog', 'Bloqueado')),
            indicador_estrategico_codigo VARCHAR(80) NOT NULL,
            nivel_impacto VARCHAR(12) NOT NULL
                CHECK (nivel_impacto IN ('ALTO', 'MEDIO', 'BAIXO')),
            peso_impacto INTEGER NOT NULL
                CHECK (peso_impacto IN (1, 2, 3)),
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            UNIQUE (indicador_operacional, pasta_sigla, indicador_estrategico_codigo)
        )
        """
    )
    conn.commit()


def _benchmark_faixa_seed() -> dict:
    municipios_faixa = [
        {
            "codigo_ibge": item["codigo_ibge"],
            "nome": item["nome"],
            "uf": item["uf"],
            "is_principal": item["is_principal"],
            "populacao_ibge": item["populacao_2024"],
        }
        for item in MUNICIPIOS_PUBLICOS_SEED
        if 500_000 <= int(item["populacao_2024"]) <= 1_000_000
    ]
    medicoes_por_indicador: dict[str, dict[str, float | None]] = {}
    for item in MUNICIPIOS_PUBLICOS_SEED:
        cod = item["codigo_ibge"]
        for ind_cod, valor in item["medicoes"].items():
            medicoes_por_indicador.setdefault(ind_cod, {})[cod] = valor

    return calcular_benchmark_faixa(
        municipios_faixa=municipios_faixa,
        medicoes_por_indicador=medicoes_por_indicador,
        codigo_base="4209102",
        pop_min=500_000,
        pop_max=1_000_000,
        ano_base=2024,
        municipio_base_info={
            "codigo_ibge": "4209102",
            "nome": "Joinville",
            "uf": "SC",
            "populacao_ibge": 654888,
        },
    )


class TestMatrizImpactoLogica(unittest.TestCase):
    """Valida pesos, cálculo de prioridade, ordenação e filtros da Matriz de Impacto."""

    def test_pesos_por_nivel_impacto(self) -> None:
        self.assertEqual(peso_por_nivel_impacto("ALTO"), 3)
        self.assertEqual(peso_por_nivel_impacto("MEDIO"), 2)
        self.assertEqual(peso_por_nivel_impacto("médio"), 2)
        self.assertEqual(peso_por_nivel_impacto("BAIXO"), 1)
        with self.assertRaises(ValueError):
            peso_por_nivel_impacto("CRITICO")

    def test_aliases_indicadores_estrategicos(self) -> None:
        self.assertEqual(
            resolver_codigo_estrategico("RECEITA_PER_CAPITA"),
            "RECEITA_ORCAMENTARIA_PER_CAPITA",
        )
        self.assertEqual(
            resolver_codigo_estrategico("DESPESA_TI_PCT"),
            "PCT_DESPESA_TI_SUBFUNCAO_126",
        )
        self.assertEqual(
            resolver_codigo_estrategico("COLETA_ESGOTO_PCT"),
            "COLETA_ESGOTO_PCT",
        )

    def test_score_prioridade_cresce_com_pior_posicao_e_maior_peso(self) -> None:
        atraso_lider, score_lider = calcular_score_prioridade(1, 10, 3)
        self.assertEqual(atraso_lider, 0.0)
        self.assertEqual(score_lider, 0.0)

        atraso_meio, score_meio_medio = calcular_score_prioridade(5, 10, 2)
        _, score_meio_alto = calcular_score_prioridade(5, 10, 3)
        self.assertGreater(atraso_meio, 0.0)
        self.assertGreater(score_meio_alto, score_meio_medio)

        atraso_ultimo, score_ultimo_alto = calcular_score_prioridade(10, 10, 3)
        self.assertEqual(atraso_ultimo, 100.0)
        self.assertEqual(score_ultimo_alto, 300.0)
        self.assertGreater(score_ultimo_alto, score_meio_alto)

        atraso_nulo, score_nulo = calcular_score_prioridade(None, 10, 3)
        self.assertIsNone(atraso_nulo)
        self.assertEqual(score_nulo, 0.0)

    def test_montar_matriz_ordena_por_prioridade_e_destaca_criticos(self) -> None:
        bench = _benchmark_faixa_seed()
        vinculos = [
            {"id": idx + 1, **item}
            for idx, item in enumerate(CATALOGO_VINCULOS_OPERACIONAIS_SEED)
        ]

        res = montar_matriz_impacto(
            vinculos=vinculos,
            benchmark_faixa=bench,
            secretarias=list(SECRETARIAS_JOINVILLE_SEED),
        )

        itens = res["itens"]
        self.assertEqual(len(itens), len(CATALOGO_VINCULOS_OPERACIONAIS_SEED))

        # Ordenação decrescente por score_prioridade
        scores = [i["score_prioridade"] for i in itens]
        self.assertEqual(scores, sorted(scores, reverse=True))

        # Esgoto (Joinville com maior atraso na faixa) + Impacto ALTO deve liderar a prioridade
        primeiro = itens[0]
        self.assertEqual(primeiro["indicador_estrategico_codigo"], "COLETA_ESGOTO_PCT")
        self.assertEqual(primeiro["nivel_impacto"], "ALTO")
        self.assertEqual(primeiro["status_esteira"], "Bloqueado")
        self.assertTrue(primeiro["destaque_destravamento"])
        self.assertGreater(primeiro["score_prioridade"], 200.0)

        # IDEB Anos Iniciais (Joinville 1º lugar na amostra) deve ter score 0.0
        ideb_iniciais = next(
            i for i in itens if i["indicador_estrategico_codigo"] == "IDEB_ANOS_INICIAIS"
        )
        self.assertEqual(ideb_iniciais["posicao_joinville"], 1)
        self.assertEqual(ideb_iniciais["score_prioridade"], 0.0)
        self.assertFalse(ideb_iniciais["destaque_destravamento"])

        # Todas as pastas do seed pertencem ao catálogo oficial de 25 pastas de Joinville
        siglas_oficiais = {s["sigla"] for s in SECRETARIAS_JOINVILLE_SEED}
        for item in itens:
            self.assertIn(item["pasta_sigla"], siglas_oficiais)

    def test_filtros_pasta_impacto_e_status(self) -> None:
        bench = _benchmark_faixa_seed()
        vinculos = [
            {"id": idx + 1, **item}
            for idx, item in enumerate(CATALOGO_VINCULOS_OPERACIONAIS_SEED)
        ]

        res = montar_matriz_impacto(
            vinculos=vinculos,
            benchmark_faixa=bench,
            pasta_sigla="SES",
            nivel_impacto="ALTO",
            status_esteira="Bloqueado",
        )
        self.assertEqual(len(res["itens"]), 1)
        self.assertEqual(res["itens"][0]["pasta_sigla"], "SES")
        self.assertEqual(res["itens"][0]["nivel_impacto"], "ALTO")
        self.assertEqual(res["itens"][0]["status_esteira"], "Bloqueado")

    def test_seed_sqlite_idempotente(self) -> None:
        conn = sqlite3.connect(":memory:")
        try:
            _criar_tabela_vinculos_sqlite(conn)
            r1 = seed_vinculos_operacionais_sqlite(conn)
            self.assertEqual(r1["total"], len(CATALOGO_VINCULOS_OPERACIONAIS_SEED))
            self.assertEqual(r1["inseridos"], len(CATALOGO_VINCULOS_OPERACIONAIS_SEED))

            r2 = seed_vinculos_operacionais_sqlite(conn)
            self.assertEqual(r2["total"], len(CATALOGO_VINCULOS_OPERACIONAIS_SEED))
            self.assertEqual(r2["inseridos"], 0)
            self.assertEqual(r2["existentes"], len(CATALOGO_VINCULOS_OPERACIONAIS_SEED))
        finally:
            conn.close()

    def test_endpoint_matriz_impacto_registrado_somente_leitura(self) -> None:
        main_src = Path("backend/main.py").read_text(encoding="utf-8")
        self.assertIn('@app.get("/api/v1/governanca/matriz-impacto"', main_src)
        self.assertNotIn("seed_vinculos_operacionais(db)", main_src)
        self.assertNotIn('@app.post("/api/v1/governanca/matriz-impacto"', main_src)
        self.assertNotIn('@app.delete("/api/v1/governanca/matriz-impacto"', main_src)


@unittest.skipUnless(
    HAS_SQLALCHEMY_FASTAPI,
    "sqlalchemy/fastapi não instalados neste ambiente enxuto",
)
class TestMatrizImpactoFastApi(unittest.TestCase):
    """Testa integração completa do endpoint GET /api/v1/governanca/matriz-impacto."""

    def test_get_matriz_impacto_http_200(self) -> None:
        from fastapi.testclient import TestClient
        from backend.main import app

        with TestClient(app) as client:
            resp = client.get("/api/v1/governanca/matriz-impacto")
            self.assertEqual(resp.status_code, 200)
            payload = resp.json()
            # Sem alavanca com fonte real, a matriz fica vazia em vez de exibir exemplos.
            self.assertEqual(payload["totais"]["total_vinculos"], 0)
            scores = [i["score_prioridade"] for i in payload["itens"]]
            self.assertEqual(scores, sorted(scores, reverse=True))


if __name__ == "__main__":
    unittest.main()
