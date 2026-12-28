"""Testes da receita por tributo: contas, arquivo oficial e carga no banco."""

from __future__ import annotations

import json
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.database import Base
from backend.main import seed_municipios
from backend.models import ArrecadacaoLote, IndicePreco, PopulacaoIbge, ReceitaTributaria
from backend.services.benchmark import ANO_BASE_POPULACAO_PADRAO
from backend.services.receitas_tributarias import (
    ANOS,
    CAMINHO_RECEITAS,
    TOTAL,
    TRIBUTOS,
    carregar_receitas,
    contas_do_ano,
    extrair_receitas,
)

BRUTA = "Receitas Brutas Realizadas"
DOC = json.loads(CAMINHO_RECEITAS.read_text(encoding="utf-8"))


def _item(conta: str, coluna: str, valor):
    return {"cod_conta": f"RO{conta}", "coluna": coluna, "valor": valor}


class TestContas(unittest.TestCase):
    def test_codigo_do_imposto_muda_em_2022(self) -> None:
        self.assertEqual(contas_do_ano(2019)["IPTU"], "1.1.1.8.01.1.0")
        self.assertEqual(contas_do_ano(2021)["ISS"], "1.1.1.8.02.3.0")
        self.assertEqual(contas_do_ano(2022)["IPTU"], "1.1.1.2.50.0.0")
        self.assertEqual(contas_do_ano(2025)["ITBI"], "1.1.1.2.53.0.0")
        with self.assertRaises(ValueError):
            contas_do_ano(2017)

    def test_conta_ausente_nao_vira_zero_e_zero_continua_zero(self) -> None:
        receitas = extrair_receitas([_item("1.1.1.2.50.0.0", BRUTA, 0)], 2025)
        self.assertEqual(receitas["IPTU"], [0, 0, 0])
        self.assertIsNone(receitas["COSIP"])

    def test_deducoes_separadas_e_em_valor_absoluto(self) -> None:
        conta = "1.1.1.4.51.1.0"
        itens = [
            _item(conta, BRUTA, 100.0),
            _item(conta, "Deduções - FUNDEB", 10.0),
            _item(conta, "Outras Deduções da Receita", -5.0),
            _item(conta, "Deduções - Transferências Constitucionais", 1.0),
        ]
        self.assertEqual(extrair_receitas(itens, 2024)["ISS"], [100.0, 10.0, 6.0])


class TestArquivoOficial(unittest.TestCase):
    def test_35_cidades_todos_os_anos_com_total(self) -> None:
        self.assertEqual(len(DOC["receitas"]), 35)
        for por_ano in DOC["receitas"].values():
            self.assertEqual([int(a) for a in por_ano], list(ANOS))
            for tributos in por_ano.values():
                self.assertEqual(set(tributos), set(TRIBUTOS))
                self.assertIsNotNone(tributos[TOTAL])

    def test_grupo_padrao_tem_33_cidades(self) -> None:
        na_faixa = [c for c, p in DOC["populacao"].items() if 500_000 <= p["2025"] <= 1_000_000]
        self.assertEqual(len(na_faixa), 33)
        self.assertIn("3549805", na_faixa)

    def test_populacao_sem_2023_e_ipca_completo(self) -> None:
        for populacao in DOC["populacao"].values():
            self.assertEqual(set(populacao), {"2019", "2020", "2021", "2022", "2024", "2025"})
        self.assertEqual(len(DOC["ipca"]), 12 * len(ANOS))


class TestCarga(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(bind=self.engine)
        self.db = sessionmaker(bind=self.engine)()
        seed_municipios(self.db)

    def tearDown(self) -> None:
        self.db.close()
        self.engine.dispose()

    def test_repetir_a_carga_nao_duplica(self) -> None:
        self.assertTrue(carregar_receitas(self.db))
        linhas = self.db.query(ReceitaTributaria).count()
        self.assertEqual(linhas, 35 * len(ANOS) * len(TRIBUTOS))
        self.assertFalse(carregar_receitas(self.db))
        self.assertEqual(self.db.query(ReceitaTributaria).count(), linhas)
        self.assertEqual(self.db.query(IndicePreco).count(), 84)

    def test_ausente_fica_nulo_com_motivo(self) -> None:
        carregar_receitas(self.db)
        sorocaba = (
            self.db.query(ReceitaTributaria)
            .filter_by(codigo_ibge="3552205", periodo="2025", tributo="COSIP")
            .one()
        )
        self.assertIsNone(sorocaba.valor_bruto)
        self.assertIsNone(sorocaba.valor_liquido)
        self.assertEqual(sorocaba.situacao_dado, "nao_informado_na_dca")

    def test_arquivo_novo_substitui_o_lote_sem_apagar(self) -> None:
        carregar_receitas(self.db)
        doc = json.loads(json.dumps(DOC))
        doc["receitas"]["4209102"]["2025"]["IPTU"] = [10.0, 0, 1.0]
        with tempfile.TemporaryDirectory() as pasta:
            caminho = Path(pasta) / "receitas.json"
            caminho.write_text(json.dumps(doc), encoding="utf-8")
            self.assertTrue(carregar_receitas(self.db, caminho))
        self.assertEqual(self.db.query(ArrecadacaoLote).filter_by(situacao="publicado").count(), 3)
        self.assertEqual(
            self.db.query(ArrecadacaoLote).filter_by(situacao="substituido").count(), 3
        )
        publicado = (
            self.db.query(ReceitaTributaria)
            .join(ArrecadacaoLote, ArrecadacaoLote.id == ReceitaTributaria.lote_id)
            .filter(
                ArrecadacaoLote.situacao == "publicado",
                ReceitaTributaria.codigo_ibge == "4209102",
                ReceitaTributaria.periodo == "2025",
                ReceitaTributaria.tributo == "IPTU",
            )
            .one()
        )
        self.assertEqual(publicado.valor_liquido, Decimal("9.00"))

    def test_populacao_do_modulo_nao_entra_na_tabela_do_siconfi(self) -> None:
        carregar_receitas(self.db)
        anos = {ano for (ano,) in self.db.query(PopulacaoIbge.ano_base)}
        self.assertEqual(anos, {ANO_BASE_POPULACAO_PADRAO})


if __name__ == "__main__":
    unittest.main()
