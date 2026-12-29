"""Consultor da SECULT: a Pasta segue sem cor, e as metas usam os números das fichas."""

from __future__ import annotations

import unittest

from backend.implantacao import listar_candidatas
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores


class TestConsultorSecult(unittest.TestCase):
    def test_indicadores_sem_comparacao_explicam_o_motivo(self) -> None:
        # Não há número atual que compare cidades. Com `comparacao`, a Pasta ganharia cor sem base.
        for indicador in listar_indicadores("SECULT"):
            with self.subTest(indicador["id"]):
                self.assertIsNone(indicador["comparacao"])
                self.assertTrue(indicador["sem_comparacao"])

    def test_valores_estao_nas_fichas(self) -> None:
        fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("SECULT")}
        for chave, trecho in (
            ("secult-visitas-museus", "86.240"),
            ("secult-casa-cultura-ocupacao", "49,31%"),
            ("secult-ocupacao-hoteleira", "63,75%"),
        ):
            indicador = next(i for i in listar_indicadores("SECULT") if i["id"] == chave)
            numero = float(trecho.rstrip("%").replace(".", "").replace(",", "."))
            self.assertEqual(indicador["valor"], numero)
            self.assertIn(trecho, fichas[indicador["ficha"]])

    def test_temas_da_secult_nao_entram_nas_sugeridas(self) -> None:
        sugeridas = [c["id"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertFalse([i for i in sugeridas if "secult" in i])


if __name__ == "__main__":
    unittest.main()
