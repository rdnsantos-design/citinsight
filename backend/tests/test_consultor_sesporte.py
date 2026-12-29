"""Consultor da SESPORTE: a Pasta segue sem cor, e as metas usam os números das fichas."""

from __future__ import annotations

import unittest

from backend.implantacao import listar_candidatas
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores


class TestConsultorSesporte(unittest.TestCase):
    def test_indicadores_sem_comparacao_explicam_o_motivo(self) -> None:
        # Não há número atual que compare cidades. Com `comparacao`, a Pasta ganharia cor sem base.
        for indicador in listar_indicadores("SESPORTE"):
            with self.subTest(indicador["id"]):
                self.assertIsNone(indicador["comparacao"])
                self.assertTrue(indicador["sem_comparacao"])

    def test_valores_estao_nas_fichas(self) -> None:
        fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("SESPORTE")}
        for chave, valor, trechos in (
            ("sesporte-iniciacao-vagas-ocupadas", round(3.7 / 5.2 * 100, 1), ("5,2 mil vagas", "3,7 mil alunos")),
            ("sesporte-adultos-vagas-ocupadas", round(1.6 / 3.2 * 100, 1), ("3,2 mil vagas", "1,6 mil alunos")),
            ("sesporte-jiti-inscritos", 877, ("877 inscritos",)),
        ):
            indicador = next(i for i in listar_indicadores("SESPORTE") if i["id"] == chave)
            self.assertEqual(indicador["valor"], valor)
            for trecho in trechos:
                self.assertIn(trecho, fichas[indicador["ficha"]])

    def test_temas_da_sesporte_nao_entram_nas_sugeridas(self) -> None:
        sugeridas = [c["id"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertFalse([i for i in sugeridas if "sesporte" in i])


if __name__ == "__main__":
    unittest.main()
