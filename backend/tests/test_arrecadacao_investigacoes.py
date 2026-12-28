"""Investigações de Arrecadação: taxas por tipo, casos e alíquotas no estado e no país."""

from __future__ import annotations

import json
import unittest
from unittest.mock import patch

from backend.arrecadacao_investigacoes import CAMINHO_CASOS, casos_para_ia
from backend.services.arrecadacao_complementos import ler
from backend.services.arrecadacao_investigacoes import (
    CAMINHO_SIMPLES,
    CAMINHO_TAXAS,
    extrair_taxas_do_ano,
    extrair_taxas_do_mes,
)
from backend.services.clausula_cp01 import conferir_lote
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi

JOINVILLE = "4209102"


class TestExtracao(unittest.TestCase):
    def test_ano_desconta_deducoes_e_mantem_ausente_nulo(self) -> None:
        def linha(conta: str, coluna: str, valor: float) -> dict:
            return {"cod_conta": conta, "coluna": coluna, "valor": valor}

        taxas = extrair_taxas_do_ano(
            [
                linha("RO1.1.2.1.00.0.0", "Receitas Brutas Realizadas", 100.0),
                linha("RO1.1.2.1.00.0.0", "Outras Deduções da Receita", 30.0),
            ]
        )
        self.assertEqual(taxas["fiscalizacao"], 70.0)
        self.assertIsNone(taxas["residuos"])

    def test_mes_soma_receita_e_subtrai_deducao(self) -> None:
        def linha(conta: str, lado: str, natureza: str, valor: float) -> dict:
            return {
                "conta_contabil": conta,
                "natureza_conta": lado,
                "natureza_receita": natureza,
                "valor": valor,
            }

        taxas = extrair_taxas_do_mes(
            [
                linha("621200000", "C", "11210101", 50.0),
                linha("621310100", "D", "11210101", 10.0),
                linha("621200000", "C", "11225301", 7.0),
                linha("522110000", "D", "11210101", 999.0),
            ]
        )
        self.assertEqual((taxas["inspecao"], taxas["fiscalizacao"]), (40.0, 40.0))
        self.assertEqual((taxas["residuos"], taxas["servicos"]), (7.0, 7.0))
        self.assertIsNone(taxas["ambiental"])


class TestInvestigacoesApi(TestArrecadacaoApi):
    def test_taxas_por_tipo_em_2025(self) -> None:
        dados = self._get("taxas")
        tipos = {t["tipo"]: t for t in dados["tipos"]}
        fiscalizacao, servicos = tipos["fiscalizacao"], tipos["servicos"]
        self.assertEqual(
            (fiscalizacao["valor"], fiscalizacao["mediana"], fiscalizacao["posicao"]),
            (32.8, 46.16, 21),
        )
        self.assertEqual((servicos["valor"], servicos["posicao"], servicos["n"]), (5.8, 30, 31))
        # O lixo é tarifa em Joinville: sem dado, e não zero.
        self.assertIsNone(tipos["residuos"]["valor"])
        self.assertIsNone(tipos["residuos"]["posicao"])
        self.assertEqual((dados["lixo"]["cidades"], dados["lixo"]["cidade_informa"]), (11, False))

    def test_tipos_somam_o_total_de_taxas(self) -> None:
        tipos = {t["tipo"]: t["valor"] for t in self._get("taxas")["tipos"]}
        total = next(t for t in self._get("resumo")["tributos"] if t["tributo"] == "TAXAS")
        self.assertAlmostEqual(
            tipos["fiscalizacao"] + tipos["servicos"], total["por_habitante"], delta=0.02
        )

    def test_semestres_somam_o_ano(self) -> None:
        dados = self._get("taxas")
        de_2025 = [s for s in dados["semestres"] if s["ano"] == 2025]
        anual = next(t["total"] for t in dados["tipos"] if t["tipo"] == "fiscalizacao")
        self.assertAlmostEqual(sum(s["fiscalizacao"] for s in de_2025), anual, delta=1)
        self.assertGreater(de_2025[1]["inspecao"], 4 * de_2025[0]["inspecao"])

    def test_ano_sem_taxas_por_tipo(self) -> None:
        self._get("taxas", status=422, ano=2021)

    def test_todas_as_cidades_tem_os_quatro_anos(self) -> None:
        for anos in ler(CAMINHO_TAXAS)["cidades"].values():
            self.assertEqual(list(anos), ["2022", "2023", "2024", "2025"])

    def test_todo_caso_tem_numeros_e_fonte_dos_caminhos(self) -> None:
        dados = self._get("investigacoes")
        self.assertEqual(len(dados["casos"]), 7)
        for caso in dados["casos"]:
            with self.subTest(caso["id"]):
                self.assertTrue(caso["numeros"])
                self.assertTrue(all(n["n"] and n["N"] == 33 for n in caso["numeros"]))
                self.assertIn(
                    caso["situacao"],
                    {"em_investigacao", "falta_dado", "causa_confirmada", "descartado"},
                )
                # Número de outra cidade só entra com fonte.
                for caminho in caso["caminhos"]:
                    if any(c.isdigit() for c in caminho["texto"]):
                        self.assertTrue(caminho["url"].startswith("https://"))

    def test_poucas_cidades_nao_geram_posicao(self) -> None:
        casos = {c["id"]: c for c in self._get("investigacoes")["casos"]}
        for numero in casos["divida_ativa"]["numeros"]:
            self.assertLess(numero["n"], 17)
            self.assertIsNone(numero["posicao"])

    def test_textos_seguem_de_acordo_com_os_numeros(self) -> None:
        """Se o dado mudar, o texto do caso precisa ser revisto."""
        numeros = {
            n["nome"]: (n["valor"], n["mediana"])
            for c in self._get("investigacoes")["casos"]
            for n in c["numeros"]
        }
        acima = (
            "ITBI por habitante",
            "Peso da indústria na economia",
            "Recebido no ano sobre o saldo inicial",
            "COSIP por habitante antes do desconto",
            "Empresas de construção por mil habitantes",
            "Empresas de atividades imobiliárias por mil habitantes",
        )
        abaixo = (
            "Taxas por habitante",
            "ISS por empresa, de todos os setores",
            "ISS sobre o valor produzido pelos serviços privados",
            "COSIP por habitante",
        )
        for nome in acima:
            self.assertGreater(*numeros[nome], nome)
        for nome in abaixo:
            self.assertLess(*numeros[nome], nome)

    def test_aliquotas_a_rever(self) -> None:
        dados = self._get("investigacoes")["aliquotas_a_rever"]
        codigos = [s["codigo"] for s in dados["servicos"]]
        self.assertEqual(
            codigos,
            ["07.02", "07.04", "07.05", "10.01", "10.02", "10.03", "10.04", "10.05", "21.01"],
        )
        for servico in dados["servicos"]:
            self.assertGreaterEqual(servico["mediana_pais"] - servico["aliquota"], 2)
            self.assertLess(servico["aliquota"], servico["mediana_estado"])
            self.assertLess(servico["aliquota"], servico["mediana_grupo"])

    def test_outra_cidade_nao_recebe_os_casos_de_joinville(self) -> None:
        dados = self._get("investigacoes", codigo_base="4205407")
        self.assertEqual((dados["casos"], dados["aliquotas_a_rever"]), ([], None))

    def test_aliquota_no_estado_e_no_pais(self) -> None:
        estado, pais = self._get("aliquotas", servico="07.02", incluir_repetidas="false")["regioes"]
        self.assertEqual((estado["sigla"], estado["cidades"], estado["mediana"]), ("SC", 262, 3))
        self.assertEqual((pais["sigla"], pais["cidades"], pais["mediana"]), ("BR", 2848, 4))
        self.assertEqual(sum(p["cidades"] for p in pais["por_aliquota"]), pais["n"])
        self.assertEqual(sum(pais["resumo"].values()), 199)
        # Só há contagem estadual de Santa Catarina.
        self.assertEqual(
            [r["sigla"] for r in self._get("aliquotas", codigo_base="3549805")["regioes"]], ["BR"]
        )

    def test_base_separa_empresas_de_valor_no_iss(self) -> None:
        dados = self._get("base")
        linhas = {linha["tipo"]: linha for linha in dados["linhas"]}
        self.assertEqual((dados["ano_inicio"], dados["ano_fim"]), (2022, 2025))
        self.assertEqual((linhas["ISS"]["valor"], linhas["ISS"]["mediana"]), (24.6, 19.9))
        self.assertEqual((linhas["IPTU"]["valor"], linhas["IPTU"]["n"]), (1.9, 33))
        self.assertEqual(linhas["sanitaria"]["valor"], -35.8)
        self.assertNotIn("residuos", linhas)

        iss = dados["iss"]
        self.assertEqual(iss["ano_fim"], 2024)
        self.assertEqual((iss["empresas"]["inicio"], iss["empresas"]["fim"]), (44425, 52554))
        partes = (1 + iss["empresas"]["valor"] / 100) * (1 + iss["por_empresa"]["valor"] / 100)
        self.assertAlmostEqual(partes, 1 + iss["receita"]["valor"] / 100, places=2)

    def test_base_sem_dado_fica_nula(self) -> None:
        linhas = self._get("base", codigo_base="3306305")["linhas"]
        self.assertTrue(all(linha["fim"] is None and linha["valor"] is None for linha in linhas))

    def test_simples_nacional_compara_seis_cidades_sem_posicao(self) -> None:
        simples = self._get("investigacoes")["simples_nacional"]
        por_cidade = {c["codigo_ibge"]: c for c in simples["cidades"]}
        self.assertEqual((simples["ano"], len(por_cidade)), (2025, 6))
        joinville = por_cidade.pop(JOINVILLE)
        self.assertEqual(joinville["repasse"], 167424002.47)
        self.assertEqual(joinville["repasse_por_habitante"], 251.94)
        self.assertNotIn("posicao", joinville)
        # O texto do caso do ISS depende destas duas leituras.
        self.assertTrue(
            all(c["repasse_por_habitante"] < 251.94 for c in por_cidade.values())
        )
        acima = [
            c for c in por_cidade.values() if c["iss_por_habitante"] > joinville["iss_por_habitante"]
        ]
        self.assertEqual(len(acima), 3)

    def test_simples_nacional_tem_doze_meses_sem_repeticao(self) -> None:
        documento = ler(CAMINHO_SIMPLES)
        self.assertTrue(documento["limites"])
        registros = [
            {
                "periodo": f"{codigo}/{mes}",
                "ano": int(mes[:4]),
                "conteudo": valor,
                "fonte": documento["fontes"]["BB_DAF"]["url"],
            }
            for codigo, meses in documento["cidades"].items()
            for mes, valor in meses.items()
        ]
        periodos = [f"{c}/2025-{m:02d}" for c in documento["cidades"] for m in range(1, 13)]
        self.assertEqual(conferir_lote(registros, 2025, periodos), [])

    def test_textos_dizem_pastas_e_nao_recomendam(self) -> None:
        textos = json.dumps(ler(CAMINHO_CASOS), ensure_ascii=False).lower()
        for termo in ("secretaria", "recomend", "deve aumentar", "deve reduzir"):
            self.assertNotIn(termo, textos)

    def test_ia_da_sefaz_recebe_os_casos_sem_a_meta(self) -> None:
        with self.Sessao() as db:
            casos = casos_para_ia(db)
        self.assertEqual(len(casos["casos"]), 7)
        self.assertTrue(all("meta" not in c for c in casos["casos"]))
        self.assertEqual(len(casos["simples_nacional"]["cidades"]), 6)

        pergunta = {"cidade_ibge": JOINVILLE, "pergunta": "Explique o caso das taxas"}
        with (
            patch("backend.services.assistant._obter_chave_llm", return_value="chave"),
            patch("backend.services.assistant._chamar_gemini", return_value="ok") as gemini,
        ):
            for pasta, recebe in (("SEFAZ", True), ("SED", False)):
                self.client.post("/api/v1/assistant/chat", json={**pergunta, "pasta_sigla": pasta})
                contexto = gemini.call_args.args[1]
                self.assertEqual("investigacoes_arrecadacao" in contexto, recebe)


if __name__ == "__main__":
    unittest.main()
