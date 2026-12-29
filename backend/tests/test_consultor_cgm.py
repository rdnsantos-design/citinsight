"""Consultor da CGM: a comparação é de 2025, e os 100% de 2026 ficam separados dela."""

from __future__ import annotations

import unittest

from backend.implantacao import listar_candidatas
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores


class TestConsultorCgm(unittest.TestCase):
    def setUp(self) -> None:
        self.indicador = next(i for i in listar_indicadores("CGM") if i["id"] == "cgm-transparencia")
        self.fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("CGM")}

    def test_valor_comparado_e_o_de_2025(self) -> None:
        # Os 100% de 2026 são só da Prefeitura; as outras cidades têm o dado de 2025, com a Câmara.
        self.assertEqual((self.indicador["valor"], self.indicador["ano"]), (95.86, "2025"))
        self.assertIn("95,86%", self.fichas["CGM-02"])
        self.assertIn("77,57%", self.fichas["CGM-02"])
        self.assertEqual(self.indicador["comparacao"]["mediana"], 77.57)

    def test_observacao_avisa_que_a_prefeitura_ja_chegou_ao_teto(self) -> None:
        self.assertIn("100% em 2026", self.indicador["observacao"])
        self.assertIn("100%", self.fichas["CGM-01"])

    def test_nao_entra_nas_sugeridas(self) -> None:
        sugeridas = [c["id"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertEqual(len(sugeridas), 5)
        self.assertNotIn("cgm-transparencia", sugeridas)


if __name__ == "__main__":
    unittest.main()
