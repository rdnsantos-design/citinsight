"""Testes da S2 de Arrecadação: mês a mês, dívida ativa, economia e visão da prefeita."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from backend.arrecadacao_s2 import TOLERANCIA_REAIS
from backend.services.arrecadacao_complementos import (
    CAMINHO_DIVIDA,
    CAMINHO_ECONOMIA,
    CAMINHO_MENSAL,
    extrair_divida,
    extrair_mes,
    ler,
)
from backend.services.benchmark import MUNICIPIOS_PUBLICOS_SEED
from backend.tests.test_arrecadacao_api import ROTA, TestArrecadacaoApi

JOINVILLE = "4209102"


def _linha(conta: str, natureza: str, valor: float, sinal: str = "C"):
    return {
        "conta_contabil": conta,
        "natureza_receita": natureza,
        "valor": valor,
        "natureza_conta": sinal,
    }


class TestLeituraDaFonte(unittest.TestCase):
    def test_origem_estorno_e_deducao(self) -> None:
        mes = extrair_mes(
            [
                _linha("621200000", "11145111", 100.0),
                _linha("621200000", "11145111", 10.0, "D"),
                _linha("621300000", "11145111", 5.0, "D"),
                _linha("621200000", "11145112", 2.0),
                _linha("621200000", "11145113", 3.0),
                _linha("621200000", "11145114", 4.0),
                # Previsão da receita e despesa não são arrecadação.
                _linha("621100000", "11145111", 999.0),
                _linha("622130400", None, 999.0),
            ]
        )
        self.assertEqual(mes["ISS"], [85.0, 2.0, 7.0])
        self.assertEqual(mes["TOTAL_IMPOSTOS_TAXAS"], [85.0, 2.0, 7.0])
        self.assertIsNone(mes["COSIP"])

    def test_cosip_fica_fora_do_total(self) -> None:
        mes = extrair_mes([_linha("621200000", "12415001", 50.0)])
        self.assertEqual(mes["COSIP"], [50.0, 0.0, 0.0])
        self.assertIsNone(mes["TOTAL_IMPOSTOS_TAXAS"])

    def test_divida_sem_conta_fica_nula(self) -> None:
        self.assertEqual(
            extrair_divida([{"cod_conta": "P1.2.1.1.1.04.00", "valor": 0}]),
            {"curto_prazo": None, "longo_prazo": 0},
        )

    def test_arquivos_tem_as_cidades_do_modulo(self) -> None:
        codigos = {m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED}
        for caminho in (CAMINHO_MENSAL, CAMINHO_DIVIDA, CAMINHO_ECONOMIA):
            self.assertLessEqual(codigos, ler(caminho)["cidades"].keys(), caminho.name)


class TestConsultasS2(TestArrecadacaoApi):
    """Herda a base de teste com a carga oficial da S1."""

    def test_economia_usa_o_mesmo_ano_nos_dois_numeros(self) -> None:
        medidas = {m["id"]: m for m in self._get("economia")["medidas"]}
        iss = medidas["iss_estabelecimento"]
        # Relatório E02-C.2B: 21º do maior para o menor. Pela CP-03, a ordem é do menor para o maior.
        self.assertEqual((iss["valor"], iss["posicao"], iss["n"], iss["ano"]), (9681, 13, 33, 2024))
        mil = medidas["estabelecimentos_mil"]
        self.assertEqual((mil["valor"], mil["posicao"]), (80.2, 7))
        self.assertEqual(iss["natureza"], "aproximacao")
        self.assertEqual(medidas["receita_pib"]["ano"], 2023)

    def test_meses_somam_a_declaracao_anual(self) -> None:
        dados = self._get("mensal", tributo="ISS")
        self.assertTrue(dados["confere_com_anual"])
        meses = ler(CAMINHO_MENSAL)["cidades"][JOINVILLE]
        soma = sum(sum(meses[f"2025-{m:02d}"]["ISS"]) for m in range(1, 13))
        self.assertAlmostEqual(soma, 575645834.37, delta=TOLERANCIA_REAIS)

    def test_acumulado_compara_os_mesmos_meses(self) -> None:
        dados = self._get("mensal")
        ate = dados["ultimo_mes"]["mes"]
        total = dados["acumulado"]
        for campo, serie in (("acumulado", "atual"), ("acumulado_anterior", "anterior")):
            soma = sum(m[serie] for m in dados["meses"][:ate])
            self.assertAlmostEqual(total[campo], soma, places=0)
        self.assertTrue(all(m["atual"] is None for m in dados["meses"][ate:]))
        self.assertLess(total["variacao_real"]["valor"], total["variacao_nominal_pct"])

    def test_cidades_sao_comparadas_ate_o_mes_que_quase_todas_enviaram(self) -> None:
        dados = self._get("mensal")
        comparacao = dados["comparacao"]
        self.assertEqual((dados["ultimo_mes"]["mes"], comparacao["ate"]), (11, 10))
        real = comparacao["tributos"][0]["variacao_real"]
        self.assertEqual((real["n"], real["N"]), (30, 33))
        self.assertIsNotNone(real["posicao"])
        self.assertEqual(
            {a["cidade"] for a in comparacao["ausentes"]},
            {"Belford Roxo (RJ)", "Londrina (PR)", "Niterói (RJ)"},
        )
        self.assertEqual(self._get("prefeita")["comparacao"]["variacao_real"], real)

    def test_divida_ativa_de_joinville(self) -> None:
        divida = self._get("mensal")["divida"]
        por_ano = {a["ano"]: a for a in divida["anos"]}
        self.assertAlmostEqual(por_ano[2025]["saldo"] / 1e6, 832.2, delta=0.1)
        self.assertIsNone(por_ano[2019]["recebido"])
        self.assertEqual([a for a, d in por_ano.items() if d["variacao_atipica"]], [2021])
        parte = {t["tributo"]: t for t in divida["parte_da_receita"]["tributos"]}
        self.assertEqual(parte["TOTAL_IMPOSTOS_TAXAS"]["valor"], 5.6)
        self.assertEqual((divida["cidades_com_saldo"], divida["N"]), (12, 33))

    def test_mes_que_falta_anula_o_acumulado(self) -> None:
        doc = ler(CAMINHO_MENSAL)
        sem_marco = {**doc["cidades"][JOINVILLE], "2025-03": None}
        falso = {**doc, "cidades": {**doc["cidades"], JOINVILLE: sem_marco}}
        with patch("backend.arrecadacao_s2.ler", side_effect=lambda c: falso if c == CAMINHO_MENSAL else ler(c)):
            total = self._get("mensal")["acumulado"]
        self.assertIsNone(total["acumulado_anterior"])
        self.assertIsNone(total["variacao_real"]["valor"])
        self.assertIsNone(total["variacao_real"]["posicao"])

    def test_prefeita_ordena_diferencas_e_deixa_irrf_e_cosip_de_fora(self) -> None:
        dados = self._get("prefeita")
        self.assertEqual(dados["por_habitante"]["posicao"], 13)
        valores = [d["diferenca_total"] for d in dados["diferencas"]]
        self.assertEqual(valores, sorted(valores))
        self.assertEqual(dados["diferencas"][0]["tributo"], "TAXAS")
        self.assertEqual({d["tributo"] for d in dados["diferencas"]}, {"ISS", "IPTU", "ITBI", "TAXAS"})

    def test_s2_sem_alvo_nem_recomendacao(self) -> None:
        for rota in ("mensal", "economia", "prefeita"):
            texto = self.client.get(f"{ROTA}/{rota}").text.lower()
            for proibido in ("status_alvo", "p80", "recomend", "secretaria"):
                self.assertNotIn(proibido, texto, rota)


del TestArrecadacaoApi

if __name__ == "__main__":
    unittest.main()
