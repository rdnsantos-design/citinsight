"""Tributos por mais de um ângulo e o antes e depois das reduções do ISS."""

from __future__ import annotations

import unittest

from backend.arrecadacao_angulos import _conclusao, cidades_sem_reducao, ler_angulos, situar
from backend.arrecadacao_aliquotas import uma_aliquota
from backend.arrecadacao_investigacoes import casos_para_ia
from backend.services.arrecadacao_aliquotas import CAMINHO_ALIQUOTAS, CAMINHO_MUDANCAS
from backend.services.arrecadacao_angulos import CAMINHO_EMPRESAS
from backend.services.arrecadacao_complementos import ler
from backend.services.cidades_arrecadacao import codigos_do_modulo
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi as _Base

JOINVILLE = "4209102"


class TestRegras(unittest.TestCase):
    def test_leitura_diz_o_que_falta_quando_nao_ha_pagadores(self) -> None:
        self.assertIn("Falta saber", ler_angulos(None, None, 5))
        self.assertIn("a base cresceu, e cada um paga menos", ler_angulos(10, -5, 4))

    def test_poucas_cidades_nao_dao_lugar(self) -> None:
        self.assertIsNone(situar(5.0, [1.0] * 9)["lugar"])
        self.assertEqual(situar(50.0, [float(x) for x in range(20)])["lugar"], "acima")
        self.assertEqual(situar(10.0, [float(x) for x in range(20)])["lugar"], "no_meio")

    def test_conclusao_mostra_o_resultado_contra_e_a_favor(self) -> None:
        def c(depois: str, antes: str = "no_meio", anos: int = 4) -> str:
            return _conclusao({"lugar": depois}, {"lugar": antes}, anos)["id"]

        self.assertEqual(c("acima"), "cresceu_mais")
        self.assertEqual(c("abaixo"), "cresceu_menos")
        self.assertEqual(c("no_meio"), "sem_diferenca")
        self.assertEqual(c("acima", "acima"), "ja_era_assim")
        self.assertEqual(c("acima", anos=1), "cedo")

    def test_cidades_de_comparacao_seguem_na_aliquota_antiga(self) -> None:
        registro = ler(CAMINHO_MUDANCAS)[JOINVILLE]
        aliquotas = ler(CAMINHO_ALIQUOTAS)["cidades"]
        for m in registro["mudancas"]:
            # Todos os serviços comparados partiram da mesma alíquota, e são parte da lei.
            self.assertEqual({registro["aliquotas_anteriores"][s] for s in m["servicos_comparados"]}, {5})
            self.assertLessEqual(set(m["servicos_comparados"]), set(m["servicos"]))
            grupo = cidades_sem_reducao(JOINVILLE, m["servicos_comparados"], 5)
            self.assertNotIn(JOINVILLE, grupo)
            for c in grupo:
                self.assertEqual({uma_aliquota(aliquotas[c][s]) for s in m["servicos_comparados"]}, {5})

    def test_atividade_entra_em_um_setor_so(self) -> None:
        atividades = [a for m in ler(CAMINHO_MUDANCAS)[JOINVILLE]["mudancas"] for a in m["atividades"]]
        self.assertEqual(len(atividades), len(set(atividades)))
        # Teatro, circo e cinema já pagavam 2%.
        self.assertFalse({"9001901", "9001904", "5914600"} & set(atividades))

    def test_arquivo_so_tem_totais_das_cidades_do_modulo(self) -> None:
        cidades = ler(CAMINHO_EMPRESAS)["cidades"]
        self.assertEqual(set(cidades), set(codigos_do_modulo()))
        for setores in cidades.values():
            for anos in setores.values():
                self.assertEqual({len(v) for v in anos.values()}, {3})


class TestRotas(_Base):
    def test_quatro_angulos_de_joinville(self) -> None:
        linhas = {x["tipo"]: x for x in self._get("angulos")["linhas"]}
        iss, iptu = linhas["ISS"], linhas["IPTU"]
        # A receita por pagador vezes os pagadores é a mesma por habitante vezes a população.
        self.assertEqual((iss["ano_fim"], iss["pagadores"]["fim"]), (2024, 52554))
        self.assertEqual((iptu["pagadores"]["variacao"], iptu["por_habitante"]["valor"]), (6.4, 1.9))
        self.assertIn("22 dos 200 serviços", iss["mudanca"])
        for tipo in ("ITBI", "fiscalizacao", "sanitaria", "COSIP"):
            self.assertIsNone(linhas[tipo]["pagadores"])
            self.assertIsNone(linhas[tipo]["por_pagador"])
            self.assertTrue(linhas[tipo]["falta"])

    def test_receita_por_habitante_e_a_mesma_da_secao_da_base(self) -> None:
        base = {x["tipo"]: x for x in self._get("base")["linhas"]}
        for x in self._get("angulos")["linhas"]:
            if x["ano_fim"] == 2025:
                for campo in ("inicio", "fim", "valor", "mediana", "posicao", "n"):
                    self.assertEqual(x["por_habitante"][campo], base[x["tipo"]][campo], (x["tipo"], campo))

    def test_reducoes_de_joinville(self) -> None:
        reducoes = {r["id"]: r for r in self._get("reducoes")["reducoes"]}
        self.assertEqual(
            {k: r["conclusao"]["id"] for k, r in reducoes.items()},
            {"lazer": "sem_diferenca", "festas": "sem_diferenca", "logistica": "cedo"},
        )
        lazer = reducoes["lazer"]
        self.assertTrue(all(r["firme"] for r in reducoes.values()))
        self.assertEqual((lazer["depois"]["inicio"], lazer["depois"]["fim"]), (119, 97))
        self.assertEqual(lazer["equilibrio_pct"], 150)
        self.assertGreater(lazer["receita"]["servicos_variacao"], lazer["equilibrio_pct"])
        self.assertIsNone(reducoes["festas"]["receita"])

    def test_outra_cidade_nao_recebe_regra_nem_reducao_de_joinville(self) -> None:
        linhas = {x["tipo"]: x for x in self._get("angulos", codigo_base="4205407")["linhas"]}
        self.assertTrue(all(x["regra"] is None for x in linhas.values()))
        self.assertIsNotNone(linhas["ISS"]["pagadores"])
        self.assertIsNone(linhas["IPTU"]["pagadores"])
        self.assertEqual(self._get("reducoes", codigo_base="4205407")["reducoes"], [])

    def test_ia_recebe_os_angulos_com_o_limite(self) -> None:
        with self.Sessao() as db:
            angulos = casos_para_ia(db)["angulos"]
        self.assertIn("Não recomendar", angulos["aviso"])
        self.assertTrue(all(r["limite"] for r in angulos["reducoes_do_iss"]))
        # Por extenso: com campos soltos, a IA já leu percentual como reais e trocou de taxa.
        frases = {t["nome"]: t["quatro_angulos"] for t in angulos["tributos"]}
        self.assertIn("de R$ 9,33 para R$ 5,99 (-35,8%)", frases["Vigilância sanitária"])
        self.assertIn("Quem paga: sem dado", frases["Vigilância sanitária"])
        self.assertIn("Valor por pagador: +3,2%", frases["IPTU"])
        # O grupo de comparação vai com o nome certo: a IA já o chamou de "mesmo porte".
        self.assertTrue(
            all(r["empresas_fora_do_simples"]["cidades_que_seguem_em_5_pct"]["quantas"] >= 10
                for r in angulos["reducoes_do_iss"])
        )


del _Base

if __name__ == "__main__":
    unittest.main()
