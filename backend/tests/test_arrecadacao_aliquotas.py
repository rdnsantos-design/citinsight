"""Alíquotas de ISS por serviço, do cadastro nacional da NFS-e."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from backend.services.arrecadacao_aliquotas import (
    CAMINHO_ALIQUOTAS,
    CAMINHO_MUDANCAS,
    CAMINHO_SERVICOS,
    extrair_vigentes,
)
from backend.services.arrecadacao_complementos import ler
from backend.tests.test_arrecadacao_api import ROTA, TestArrecadacaoApi

JOINVILLE = "4209102"

CABECALHO = "codigo_ibge;uf;nome_municipio;codigo_servico;incidencia;aliquota;dt_ini;dt_fim"


class TestExtracao(unittest.TestCase):
    def _extrair(self, *linhas: str) -> dict:
        texto = [CABECALHO, *(f"{JOINVILLE};SC;Joinville;{linha}" for linha in linhas)]
        return extrair_vigentes(texto, {JOINVILLE}, "2026-09-03").get(JOINVILLE, {})

    def test_usa_so_a_aliquota_em_vigor_na_data(self) -> None:
        vigentes = self._extrair(
            "11.04.01.000;11.04.01.000;5;2025-05-28T00:00:00;2025-12-31T00:00:00",
            "11.04.01.000;11.04.01.000;2,5;2026-01-01T00:00:00;",
            "11.04.01.000;11.04.01.000;3;2027-01-01T00:00:00;",
        )
        self.assertEqual(vigentes, {"11.04": [2.5]})

    def test_aliquota_em_branco_nao_vira_zero(self) -> None:
        self.assertEqual(self._extrair("01.01.01.000;01.01.01.000;;2025-05-28T00:00:00;"), {})

    def test_codigos_com_aliquotas_diferentes_ficam_todos(self) -> None:
        vigentes = self._extrair(
            "07.02.01.000;07.02.01.000;5;2025-05-28T00:00:00;",
            "07.02.02.000;07.02.02.000;3;2025-05-28T00:00:00;",
        )
        self.assertEqual(vigentes, {"07.02": [3.0, 5.0]})
        # Início no ano 26 é erro: a linha não entra.
        self.assertEqual(self._extrair("04.02.05.003;04.02.05.003;4;0026-11-01T00:00:00;"), {})


class TestAliquotasApi(TestArrecadacaoApi):
    def _aliquotas(self, **filtros: str) -> dict:
        resposta = self.client.get(f"{ROTA}/aliquotas", params=filtros)
        self.assertEqual(resposta.status_code, 200, resposta.text)
        return resposta.json()

    def test_consultoria_em_joinville_e_no_grupo(self) -> None:
        dados = self._aliquotas()
        servico = next(s for s in dados["servicos"] if s["codigo"] == "17.01")
        self.assertEqual((servico["aliquota"], servico["mediana"], servico["n"]), (5, 5, 32))
        escolhido = dados["escolhido"]
        com_dado = sum(len(p["cidades"]) for p in escolhido["por_aliquota"])
        self.assertEqual((com_dado, com_dado + len(escolhido["ausentes"])), (32, dados["N"]))

    def test_as_duas_leituras_aparecem_juntas(self) -> None:
        dados = self._aliquotas(incluir_repetidas="false")
        self.assertEqual(len(dados["cidades_repetidas"]), 9)
        self.assertEqual(dados["resumo"]["todas"]["acima"], 0)
        self.assertEqual(dados["resumo"]["sem_repetidas"]["acima"], 24)
        self.assertEqual(sum(s["situacao"] == "acima" for s in dados["servicos"]), 24)
        self.assertEqual(max(s["n"] for s in dados["servicos"]), 24)

    def test_cidade_sem_cadastro_nao_recebe_aliquota(self) -> None:
        documento = ler(CAMINHO_ALIQUOTAS)
        sem = {c: v for c, v in documento["cidades"].items() if c != "5002704"}
        with patch("backend.arrecadacao_aliquotas.ler") as falso:
            falso.side_effect = lambda c: {**documento, "cidades": sem} if c == CAMINHO_ALIQUOTAS else ler(c)
            dados = self._aliquotas(codigo_base="5002704")
        self.assertTrue(all(s["aliquota"] is None for s in dados["servicos"]))
        self.assertEqual(dados["resumo"]["todas"]["sem_comparacao"], len(dados["servicos"]))
        self.assertIsNone(dados["historico"])

    def test_duas_cidades(self) -> None:
        rota = f"{ROTA}/aliquotas/duas-cidades"
        vazia = self.client.get(rota).json()
        self.assertIsNone(vazia["comparacao"])
        self.assertEqual(len(vazia["opcoes"]), 32)
        c = self.client.get(rota, params={"outra": "3548708"}).json()["comparacao"]
        self.assertEqual(c["resumo"], {"menor": 72, "igual": 79, "maior": 22})
        self.assertEqual((sum(c["resumo"].values()), len(c["servicos"]), c["N"]), (c["n"], c["n"], 200))
        iss = c["iss_por_habitante"]
        self.assertEqual((iss["ano"], iss["cidade"], iss["outra"]), (2025, 866.23, 1117.64))
        # A própria cidade e cidade fora do grupo não servem.
        for codigo in (JOINVILLE, "3550308"):
            self.assertEqual(self.client.get(rota, params={"outra": codigo}).status_code, 404)

    def test_mudancas_batem_com_o_cadastro(self) -> None:
        mudancas = self._aliquotas()["historico"]["mudancas"]
        servicos = [s for m in mudancas for s in m["servicos"]]
        self.assertEqual(len(servicos), 22)
        self.assertEqual({s["depois"] for s in servicos}, {2})
        self.assertEqual({s["codigo"] for s in servicos if s["antes"] == 3}, {"17.24"})

    def test_servico_desconhecido(self) -> None:
        self.assertEqual(self.client.get(f"{ROTA}/aliquotas?servico=99.99").status_code, 404)

    def test_dentro_dos_limites_da_lei_federal(self) -> None:
        nomes = ler(CAMINHO_SERVICOS)
        for cidade in ler(CAMINHO_ALIQUOTAS)["cidades"].values():
            self.assertLessEqual(cidade.keys(), nomes.keys())
            self.assertTrue(all(2 <= a <= 5 for lista in cidade.values() for a in lista))
        self.assertIn(JOINVILLE, ler(CAMINHO_MUDANCAS))

    def test_sem_recomendacao(self) -> None:
        texto = self.client.get(f"{ROTA}/aliquotas").text.lower()
        for proibido in ("status_alvo", "p80", "recomend", "secretaria de"):
            self.assertNotIn(proibido, texto)


del TestArrecadacaoApi
