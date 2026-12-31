"""Rodada v3.9: IPTU do mesmo imóvel, perguntas do caso do IPTU, legislação e alerta jurídico.

Os números de referência são os do relatório da pesquisa IPTU04D v0.5. As contas das formas B e C usam
cidades inventadas.
"""

from __future__ import annotations

import re
import unittest

from backend.arrecadacao_investigacoes import casos_para_ia
from backend.arrecadacao_iptu import CAMINHO_IPTU
from backend.arrecadacao_legislacao import CAMINHO_EVENTOS_LEI, CAMINHO_LEGISLACAO, ESTADOS
from backend.services.arrecadacao_complementos import ler
from backend.services.arrecadacao_investigacoes import CAMINHO_CASOS
from backend.services.clausula_cp01 import mudar_situacao
from backend.services.condicoes_iguais_iptu import (
    EXIGENCIAS,
    FORMAS,
    imposto_no_mercado,
    o_que_falta,
    receita_com_a_mesma_regra,
)
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi as _Base

JOINVILLE, BLUMENAU, BRASILIA, PORTO_ALEGRE = "4209102", "4202404", "5300108", "4314902"
MAIS_DE_500_MIL = {"pop_min": 500_000, "pop_max": 50_000_000}


class ComApi(unittest.TestCase):
    """Usa o banco de teste da Arrecadação sem repetir os testes dela."""

    setUpClass = _Base.__dict__["setUpClass"]
    tearDownClass = _Base.__dict__["tearDownClass"]
    setUp = _Base.setUp
    tearDown = _Base.tearDown
    _get = _Base._get


class TestIptuMesmoImovel(ComApi):
    def perfil(self, id_: str, **filtros):
        dados = self._get("iptu-mesmo-imovel", perfil=id_, **filtros)
        return dados, next(p for p in dados["perfis"] if p["id"] == id_)

    def test_medianas_do_relatorio_nos_dois_grupos(self) -> None:
        # Imóvel: Joinville, mediana e cidades com valor sem ela, no grupo de 33 e no de 47.
        for id_, propria, no_33, no_47 in (
            ("C03", 1500.0, (1500.0, 10), (1800.0, 20)),
            ("M01", 15000.0, (6210.34, 10), (12000.0, 20)),
            ("I02", 125000.0, (40679.25, 9), (60000.0, 19)),
        ):
            for filtros, total, (mediana, outras) in (({}, 33, no_33), (MAIS_DE_500_MIL, 47, no_47)):
                with self.subTest(imovel=id_, cidades=total):
                    _, p = self.perfil(id_, **filtros)
                    self.assertEqual(
                        (p["imposto"], p["mediana"], p["n"] - 1, p["N"]), (propria, mediana, outras, total)
                    )

    def test_arquivo_tem_motivo_em_toda_falta_e_zero_so_da_lei(self) -> None:
        documento = ler(CAMINHO_IPTU)
        valores = [v for c in documento["cidades"].values() for v in c["valores"].values()]
        self.assertEqual(len(valores), 720)
        self.assertEqual(sum(v["imposto"] is None for v in valores), 389)
        self.assertTrue(all(v["motivo"] for v in valores if v["imposto"] is None))
        zeros = [
            (codigo, perfil)
            for codigo, c in documento["cidades"].items()
            for perfil, v in c["valores"].items()
            if v["imposto"] == 0
        ]
        self.assertEqual(zeros, [(PORTO_ALEGRE, "C01")])

    def test_sem_posicao_sem_terreno_e_sem_brasilia(self) -> None:
        dados, p = self.perfil("C03", **MAIS_DE_500_MIL)
        self.assertNotIn("posicao", p)
        self.assertTrue(all("posicao" not in linha for linha in dados["escolhido"]["linhas"]))
        self.assertEqual({x["uso"] for x in dados["perfis"]}, {"residencial", "servico", "comercio", "industria"})
        self._get("iptu-mesmo-imovel", status=404, perfil="T01")
        self.assertNotIn(BRASILIA, [x["codigo_ibge"] for x in dados["escolhido"]["linhas"]])
        self.assertEqual(len(dados["escolhido"]["linhas"]) + len(dados["escolhido"]["ausentes"]), 47)

    def test_alerta_so_no_imovel_atingido_e_so_na_cidade(self) -> None:
        casa, _ = self.perfil("C03")
        loja, _ = self.perfil("M01")
        self.assertEqual([a["id"] for a in casa["alertas"]], ["AL01"])
        self.assertEqual(loja["alertas"], [])
        outra, _ = self.perfil("C03", codigo_base="4113700")
        self.assertEqual((outra["cidade"]["nome"], outra["alertas"]), ("Londrina", []))

    def test_cidade_fora_da_pesquisa_fica_sem_valor(self) -> None:
        dados, p = self.perfil("C03", codigo_base=BLUMENAU)
        self.assertIsNone(p["imposto"])
        self.assertEqual(dados["para_estudar"], [])
        self.assertIn("Fora da pesquisa", dados["escolhido"]["ausentes"][0]["motivo"])

    def test_cidade_para_estudar_recebe_mais_sem_cobrar_mais(self) -> None:
        dados, p = self.perfil("M01")
        linhas = {f"{x['nome']} ({x['uf']})": x for x in dados["escolhido"]["linhas"]}
        propria = linhas["Joinville (SC)"]["iptu_por_habitante"]
        self.assertTrue(dados["para_estudar"])
        for nome in dados["para_estudar"]:
            self.assertGreater(linhas[nome]["iptu_por_habitante"], propria)
            self.assertLessEqual(linhas[nome]["imposto"], p["imposto"])


class TestCondicoesIguaisIptu(unittest.TestCase):
    def test_o_que_nao_foi_informado_conta_como_falta(self) -> None:
        self.assertEqual(o_que_falta("A", {"regra_da_cidade": True}), [])
        self.assertEqual(o_que_falta("A", {}), ["regra_da_cidade"])
        self.assertEqual(len(o_que_falta("C", {"regra_da_cidade": True})), 6)
        self.assertEqual({e for f in FORMAS.values() for e in f["exige"]}, set(EXIGENCIAS))

    def test_mesmo_imovel_no_mercado(self) -> None:
        # Alíquota maior com cadastro defasado pode dar imposto menor: por isso a forma A não basta.
        a = imposto_no_mercado(1_000_000, 0.25, 2.5)
        b = imposto_no_mercado(1_000_000, 1.0, 1.0)
        self.assertEqual((a["imposto"], b["imposto"]), (6250.0, 10000.0))
        for falta in ((None, 1, 1), (1000, None, 1), (1000, 0, 1), (1000, 1, 101)):
            r = imposto_no_mercado(*falta)
            self.assertEqual((r["estado"], r["imposto"]), ("BLOQUEADO_DADOS", None))

    def test_receita_com_a_mesma_regra_bloqueia_em_vez_de_estimar(self) -> None:
        pronto = {"regra_conferida": True, "mesmo_lancamento": True}
        self.assertEqual(receita_com_a_mesma_regra(200, 100, 80, **pronto)["imposto"], 160)
        self.assertEqual(receita_com_a_mesma_regra(200, 100, 0, **pronto)["imposto"], 0)
        bloqueados = [
            receita_com_a_mesma_regra(200, 100, 80, regra_conferida=False, mesmo_lancamento=True),
            receita_com_a_mesma_regra(200, 100, 80, regra_conferida=True, mesmo_lancamento=False),
            receita_com_a_mesma_regra(200, None, 80, **pronto),
            receita_com_a_mesma_regra(200, 0, 0, **pronto),
            receita_com_a_mesma_regra(200, 100, 120, **pronto),
        ]
        for r in bloqueados:
            self.assertEqual((r["estado"], r["imposto"]), ("BLOQUEADO_DADOS", None))
            self.assertTrue(r["motivo"])

    def test_nenhuma_rota_devolve_receita_igualada(self) -> None:
        import backend.arrecadacao_iptu as rotas

        self.assertFalse(hasattr(rotas, "receita_com_a_mesma_regra"))
        self.assertFalse(hasattr(rotas, "imposto_no_mercado"))


class TestCasoDoIptu(ComApi):
    def test_perguntas_do_iptu(self) -> None:
        casos = {c["id"]: c for c in self._get("investigacoes")["casos"]}
        linhas = {k: c for k, c in casos.items() if c.get("parte_de") == "iptu"}
        self.assertEqual(
            sorted(c["codigo"] for c in linhas.values()), [f"IPTU-H0{i}" for i in range(1, 7)]
        )
        for id_, caso in linhas.items():
            with self.subTest(id_):
                self.assertTrue(caso["refuta"] and caso["medida"] and caso["falta"] and caso["numeros"])
                self.assertEqual(caso["cp01"]["encaminhamento"], "BUSCAR_DADOS")
                self.assertIn(caso["cp01"]["evidencia"], ("E0", "E1"))
                texto = " ".join([caso["sinal"] or "", caso["pergunta"], *(c["texto"] for c in caso["caminhos"])])
                self.assertNotRegex(texto, r"R\$|milh(ão|ões)")
        # A primeira linha herda o número do IPTU, e não o do ISS.
        self.assertEqual(casos["iptu_area"]["numeros"][0]["nome"], "IPTU por habitante")

    def test_descontos_sao_calculados_das_contas(self) -> None:
        casos = {c["id"]: c for c in self._get("investigacoes")["casos"]}
        em_2025, em_2024 = casos["iptu_deducoes"]["numeros"]
        self.assertEqual((em_2025["ano"], em_2025["valor"], em_2025["mediana"]), (2025, 5.2, 0.0))
        self.assertEqual((em_2024["ano"], em_2024["valor"]), (2024, 0.1))
        # O texto cita os valores em reais: se a conta mudar, o texto precisa mudar junto.
        self.assertIn("R$ 16,1 milhões", casos["iptu_deducoes"]["explicacoes"][0]["texto"])

    def test_causa_nao_se_confirma_sem_prova_local(self) -> None:
        caso = next(c for c in ler(CAMINHO_CASOS)["casos"] if c["id"] == "iptu_deducoes")
        with self.assertRaises(ValueError):
            mudar_situacao({**caso, "numeros": [{}]}, "causa_confirmada", "E1", "Outras cidades", "2027-01-05")

    def test_contagens_com_fonte_e_sem_subtracao(self) -> None:
        contagens = next(c for c in ler(CAMINHO_CASOS)["casos"] if c["id"] == "iptu")["contagens"]
        self.assertEqual([c["valor"] for c in contagens], [285731, 276718, 144183, 142852, 55495])
        for c in contagens:
            self.assertTrue(c["nota"] and c["data"] and c["url"].startswith("https://"))

    def test_ia_recebe_simulacao_com_aviso_e_alerta_sem_conclusao(self) -> None:
        with self.Sessao() as db:
            ia = casos_para_ia(db)
            blumenau = casos_para_ia(db, BLUMENAU)
        self.assertIn("simulação", ia["iptu_mesmo_imovel"]["avisos"][0])
        self.assertEqual(len(ia["iptu_mesmo_imovel"]["imoveis"]), 12)
        leitura = {i["nome"]: i["leitura"] for i in ia["iptu_mesmo_imovel"]["imoveis"]}
        self.assertEqual(leitura["Casa de 100 m²"], "igual à mediana das outras")
        self.assertEqual(leitura["Loja de 250 m²"], "acima da mediana das outras")
        alerta = ia["alertas_juridicos"][0]
        self.assertIn("PGM", alerta["situacao"])
        self.assertTrue(alerta["nao_conclui"] and alerta["na_cidade"]["limite"])
        self.assertEqual((blumenau["alertas_juridicos"], blumenau["iptu_mesmo_imovel"]), ([], None))


class TestLegislacao(ComApi):
    def test_cobertura_dos_dois_grupos_e_nada_conferido(self) -> None:
        for filtros, total, com_texto in (({}, 33, 32), (MAIS_DE_500_MIL, 47, 46)):
            for r in self._get("legislacao", **filtros)["resumo"]:
                self.assertEqual((r["com_texto"], r["n"], r["N"], r["conferidas"]), (com_texto, total, total, 0))

    def test_cidade_escolhida_e_cidade_fora_da_pesquisa(self) -> None:
        dados = self._get("legislacao", cidade="3549904")
        self.assertEqual((dados["cidade"]["nome"], dados["escolhida"]["nome"]), ("Joinville", "São José dos Campos"))
        self.assertEqual(dados["alertas"], [])
        self.assertEqual(len(dados["eventos"]), 3)
        fora = self._get("legislacao", codigo_base=BLUMENAU)
        self.assertEqual((fora["tributos"], fora["eventos"], fora["alertas"]), ([], [], []))
        self._get("legislacao", status=404, cidade="9999999")

    def test_estados_enderecos_e_eventos(self) -> None:
        documento = ler(CAMINHO_LEGISLACAO)
        self.assertEqual(len(documento["cidades"]), 48)
        for id_, d in documento["documentos"].items():
            with self.subTest(id_):
                self.assertIn(d["estado"], ESTADOS)
                self.assertNotEqual(d["estado"], "HOMOLOGADA")
                self.assertRegex(d["url"], r"^https?://")
                # Sem arquivo lido, não há código de conferência.
                self.assertEqual(d["sha256"] is None, d["estado"] == "LOCALIZADA")
        for e in ler(CAMINHO_EVENTOS_LEI)["eventos"]:
            self.assertIn(e["cidade"], documento["cidades"])
            self.assertTrue(e["limite"] and e["url"].startswith("https://"))
            self.assertTrue(e["desde"] is None or re.fullmatch(r"\d{4}-\d{2}-\d{2}", e["desde"]))


if __name__ == "__main__":
    unittest.main()
