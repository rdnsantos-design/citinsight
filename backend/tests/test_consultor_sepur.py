"""Consultor da SEPUR: a Pasta ganha metas sem ganhar cor, porque o dado de praças é antigo."""

from __future__ import annotations

import unittest
from datetime import date

from backend.implantacao import listar_candidatas
from backend.services.dados_desatualizados import dado_congelado
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import montar_painel_visao_prefeita

SEPUR = {"id": 1, "sigla": "SEPUR", "nome": "Planejamento Urbano", "tipo": "DIRETA", "ativa": True}


class TestConsultorSepur(unittest.TestCase):
    def test_segue_sem_cor_e_com_metas_possiveis(self) -> None:
        painel = montar_painel_visao_prefeita(
            secretarias=[SEPUR], governancas=[], okrs=[], hoje=date(2027, 1, 4), usar_indicadores_com_fonte=True
        )
        self.assertEqual(painel["semaforo_pastas"][0]["semaforo_status"], "SEM_DADOS")
        medidos = listar_indicadores("SEPUR")
        self.assertEqual(len(medidos), 2)
        for item in medidos:
            self.assertIsNone(item["comparacao"], item["id"])
            self.assertIsNone(dado_congelado(item["id"], *item["arvore"]), item["id"])

    def test_nao_muda_as_cinco_sugeridas(self) -> None:
        candidatas = listar_candidatas("2027")
        self.assertTrue(candidatas["nota-sepur-pracas-e-parques-em-areas-urbanas"]["congelado"])
        self.assertFalse([c["id"] for c in candidatas.values() if c["pastaSigla"] == "SEPUR" and c["sugerida"]])


if __name__ == "__main__":
    unittest.main()
