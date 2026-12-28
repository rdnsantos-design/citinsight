"""Testes das consultas de Arrecadação, com os valores conferidos em docs/arrecadacao/03."""

from __future__ import annotations

import unittest
from statistics import median

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.database import Base, get_db
from backend.main import app, seed_municipios
from backend.services.receitas_tributarias import carregar_receitas

ROTA = "/api/v1/arrecadacao"
# Tributo: por habitante, posição, mediana e n, em 2025, valor líquido.
JOINVILLE_2025 = {
    "TOTAL_IMPOSTOS_TAXAS": (1998.38, 13, 1663.34, 33),
    "ISS": (866.23, 12, 761.38, 33),
    "IRRF": (473.59, 2, 259.38, 33),
    "IPTU": (441.84, 16, 382.26, 33),
    "ITBI": (178.11, 10, 124.91, 33),
    "COSIP": (89.86, 21, 110.08, 32),
    "TAXAS": (38.60, 31, 115.23, 33),
}
TOTAL_MILHOES = {2019: 612.0, 2020: 647.8, 2021: 766.0, 2022: 872.9, 2023: 1024.6, 2024: 1178.5}
TOTAL_REAL_MILHOES = {2019: 857.0, 2020: 879.0, 2021: 959.6, 2022: 1000.7, 2023: 1123.0}


class TestArrecadacaoApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(bind=cls.engine)
        cls.Sessao = sessionmaker(bind=cls.engine)
        with cls.Sessao() as db:
            seed_municipios(db)
            carregar_receitas(db)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.engine.dispose()

    def setUp(self) -> None:
        def _get_db():
            with self.Sessao() as sessao:
                yield sessao

        app.dependency_overrides[get_db] = _get_db
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def _get(self, rota: str, status: int = 200, **params):
        resposta = self.client.get(f"{ROTA}/{rota}", params=params)
        self.assertEqual(resposta.status_code, status, resposta.text)
        return resposta.json()

    def test_resumo_bate_com_os_valores_conferidos(self) -> None:
        dados = self._get("resumo")
        self.assertEqual(dados["ano"], 2025)
        self.assertEqual(dados["grupo"]["total"], 33)
        quadros = {q["tributo"]: q for q in [dados["total"], dados["cosip"], *dados["tributos"]]}
        for tributo, esperado in JOINVILLE_2025.items():
            q = quadros[tributo]
            self.assertEqual(
                (q["por_habitante"], q["posicao"], q["mediana"], q["n"]), esperado, tributo
            )

    def test_cidades_do_modulo(self) -> None:
        cidades = self._get("cidades")
        self.assertEqual(len(cidades), 157)
        self.assertEqual([c["nome"] for c in cidades if c["is_principal"]], ["Joinville"])

    def test_cosip_fica_fora_do_total_e_mostra_bruto_e_liquido(self) -> None:
        dados = self._get("resumo")
        self.assertNotIn("COSIP", [q["tributo"] for q in dados["tributos"]])
        cosip = dados["cosip"]
        self.assertIsNone(cosip["participacao_pct"])
        self.assertGreater(cosip["valor_bruto"], cosip["valor_liquido"])
        self.assertIn("deducao_alta", [a["tipo"] for a in cosip["alertas"]])

    def test_serie_nominal_e_real(self) -> None:
        nominal = {p["ano"]: p for p in self._get("serie")["pontos"]}
        real = {p["ano"]: p for p in self._get("serie", precos="real")["pontos"]}
        for ano, valor in TOTAL_MILHOES.items():
            self.assertAlmostEqual(nominal[ano]["valor"] / 1e6, valor, delta=0.06)
        for ano, valor in TOTAL_REAL_MILHOES.items():
            self.assertAlmostEqual(real[ano]["valor"] / 1e6, valor, delta=0.06)
        self.assertEqual(real[2025]["valor"], nominal[2025]["valor"])
        self.assertEqual(nominal[2023]["ano_populacao"], 2024)
        self.assertEqual(nominal[2022]["ano_populacao"], 2022)

    def test_cidade_sem_conta_aparece_com_motivo(self) -> None:
        dados = self._get("comparacao", tributo="COSIP")
        self.assertEqual((dados["n"], dados["N"]), (32, 33))
        self.assertEqual([a["nome"] for a in dados["ausentes"]], ["Sorocaba"])
        self.assertTrue(dados["ausentes"][0]["motivo"])

        sorocaba = self._get("resumo", codigo_base="3552205")["cosip"]
        self.assertIsNone(sorocaba["valor"])
        self.assertIsNone(sorocaba["por_habitante"])
        self.assertIsNone(sorocaba["posicao"])
        self.assertTrue(sorocaba["motivo_ausencia"])

    def test_grupo_pequeno_nao_tem_posicao(self) -> None:
        todas = [c["codigo_ibge"] for c in self._get("comparacao")["linhas"]]
        outras = [c for c in todas if c != "4209102"]
        com_16 = self._get("comparacao", codigos_pares=",".join(outras[:15]))
        self.assertEqual(com_16["n"], 16)
        self.assertIsNone(com_16["posicao"])
        self.assertTrue(all(linha["posicao"] is None for linha in com_16["linhas"]))
        com_17 = self._get("comparacao", codigos_pares=",".join(outras[:16]))
        self.assertIsNotNone(com_17["posicao"])

    def test_cidade_fora_da_faixa_nao_entra_na_mediana(self) -> None:
        padrao = self._get("comparacao")
        blumenau = self._get("comparacao", codigo_base="4202404")
        # As 33 do grupo, Joinville entre elas, sem Blumenau.
        do_grupo = [linha["por_habitante"] for linha in padrao["linhas"]]
        self.assertEqual((len(do_grupo), blumenau["mediana"]), (33, median(do_grupo)))
        self.assertEqual((blumenau["n"], blumenau["posicao"]), (33, None))
        self.assertIn("4202404", [linha["codigo_ibge"] for linha in blumenau["linhas"]])

    def test_filtros_invalidos(self) -> None:
        self._get("resumo", 404, codigo_base="9999999")
        self._get("resumo", 422, ano=2018)
        self._get("resumo", 422, pop_min=2, pop_max=1)
        self._get("comparacao", 422, codigos_pares="9999999")
        self._get("comparacao", 422, tributo="OUTRO")

    def test_faixa_sem_cidades_devolve_nulo(self) -> None:
        dados = self._get("resumo", pop_min=1, pop_max=2)
        self.assertEqual(dados["total"]["n"], 0)
        self.assertIsNone(dados["total"]["mediana"])
        self.assertIsNotNone(dados["total"]["valor"])

    def test_alertas_conhecidos(self) -> None:
        alertas = {
            (a["codigo_ibge"], a["tributo"], a["ano"], a["tipo"])
            for a in self._get("qualidade")["alertas"]
        }
        for esperado in [
            ("4113700", "IRRF", 2023, "variacao_atipica"),
            ("5201405", "COSIP", 2025, "variacao_atipica"),
            ("4209102", "TAXAS", 2025, "variacao_atipica"),
            ("4209102", "COSIP", 2025, "deducao_alta"),
            ("2910800", "TOTAL_IMPOSTOS_TAXAS", 2025, "soma_nao_fecha"),
        ]:
            self.assertIn(esperado, alertas)

    def test_sem_alvo_nem_recomendacao(self) -> None:
        for rota in ("resumo", "serie", "comparacao", "qualidade"):
            texto = self.client.get(f"{ROTA}/{rota}").text.lower()
            for proibido in ("status_alvo", "p80", "gap", "recomend", "secretaria"):
                self.assertNotIn(proibido, texto, rota)

    def test_sem_carga_avisa_em_vez_de_inventar(self) -> None:
        vazio = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(bind=vazio)

        def _get_db():
            with sessionmaker(bind=vazio)() as sessao:
                yield sessao

        app.dependency_overrides[get_db] = _get_db
        self._get("resumo", 503)
        vazio.dispose()


if __name__ == "__main__":
    unittest.main()
