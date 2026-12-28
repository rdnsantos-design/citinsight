"""Cidades com mais de 200 mil habitantes que só o módulo de Arrecadação usa."""

from __future__ import annotations

import unittest

from backend.models import Municipio
from backend.services.arrecadacao_complementos import ler
from backend.services.cidades_arrecadacao import (
    CAMINHO_CIDADES_MAIORES,
    CODIGOS_CADASTRO,
    codigos_do_modulo,
)
from backend.tests.test_arrecadacao_api import JOINVILLE_2025, TestArrecadacaoApi

SAO_PAULO, VOLTA_REDONDA, BRASILIA = "3550308", "3306305", "5300108"


class TestCidadesMaiores(TestArrecadacaoApi):
    def test_modulo_tem_157_cidades_sem_brasilia(self) -> None:
        cidades = {c["codigo_ibge"]: c for c in self._get("cidades")}
        self.assertEqual(len(cidades), 157)
        self.assertNotIn(BRASILIA, cidades)
        self.assertEqual(sum(c["is_principal"] for c in cidades.values()), 1)
        novas = ler(CAMINHO_CIDADES_MAIORES)["cidades"].keys()
        self.assertFalse(novas & set(CODIGOS_CADASTRO))
        self.assertTrue(all(cidades[c]["populacao"] > 200_000 for c in novas))

    def test_nao_entram_no_cadastro_do_banco(self) -> None:
        self._get("resumo")
        with self.Sessao() as db:
            self.assertIsNone(db.get(Municipio, SAO_PAULO))

    def test_grupo_padrao_nao_muda(self) -> None:
        total = self._get("resumo")["total"]
        esperado = JOINVILLE_2025["TOTAL_IMPOSTOS_TAXAS"]
        self.assertEqual(
            (total["por_habitante"], total["posicao"], total["mediana"], total["n"]), esperado
        )

    def test_comparacao_com_todas(self) -> None:
        dados = self._get("comparacao", pop_min=0, pop_max=50_000_000, tributo="ISS")
        self.assertEqual(dados["N"], 157)
        self.assertEqual(len(dados["linhas"]) + len(dados["ausentes"]), 157)

    def test_cidade_que_nao_declarou_fica_sem_dado(self) -> None:
        dados = self._get("resumo", codigo_base=VOLTA_REDONDA, ano=2025)
        self.assertIsNone(dados["total"]["valor"])
        self.assertIn("não enviou", dados["total"]["motivo_ausencia"])

    def test_receita_mensal_ainda_nao_coletada_diz_o_motivo(self) -> None:
        dados = self._get("mensal", codigos_pares=f"{SAO_PAULO},4205407")
        self.assertEqual(dados["divida"]["N"], 2)
        self.assertIn(
            "ainda não foi coletada",
            next(
                a["motivo"] for a in dados["comparacao"]["ausentes"] if "São Paulo" in a["cidade"]
            ),
        )
        self.assertIsNone(self._get("mensal", codigo_base=SAO_PAULO)["ultimo_mes"])

    def test_todas_as_consultas_aceitam_cidade_nova_e_grupo_inteiro(self) -> None:
        for rota in (
            "resumo", "serie", "comparacao", "qualidade", "economia",
            "mensal", "prefeita", "aliquotas", "taxas", "investigacoes",
        ):
            with self.subTest(rota):
                self._get(rota, codigo_base=SAO_PAULO, pop_min=0, pop_max=50_000_000)
                self._get(rota, pop_min=0, pop_max=50_000_000)

    def test_economia_e_aliquotas_cobrem_as_novas(self) -> None:
        economia = self._get("economia", pop_min=0, pop_max=50_000_000)
        self.assertTrue(all(m["n"] >= 150 for m in economia["medidas"]))
        self.assertEqual(len(codigos_do_modulo()), 157)


if __name__ == "__main__":
    unittest.main()
