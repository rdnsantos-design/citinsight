"""Consultor da CGM: a nota do portal, já no teto, e a da CGU, que tem espaço para meta."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from backend.implantacao import listar_candidatas
from backend.scripts.gerar_transparencia import do_portal, notas_do_portal
from backend.services import proposta_okr
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores


class TestConsultorCgm(unittest.TestCase):
    def setUp(self) -> None:
        self.medidos = {i["id"]: i for i in listar_indicadores("CGM")}
        self.fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("CGM")}

    def test_portal_e_so_da_prefeitura_e_as_fichas_dizem_o_mesmo(self) -> None:
        portal = self.medidos["cgm-transparencia"]
        self.assertEqual((portal["valor"], portal["ano"], portal["comparacao"]["posicao"]), (100, "2026", 1))
        self.assertIn("89,13%", self.fichas["CGM-02"])
        self.assertIn("95,86%", self.fichas["CGM-02"])

    def test_nota_da_cgu_e_as_fichas_dizem_o_mesmo(self) -> None:
        cgu = self.medidos["cgm-resposta-cidadao"]
        self.assertEqual((cgu["valor"], cgu["comparacao"]["posicao"]), (8.85, 13))
        self.assertIn("8,85", self.fichas["CGM-10"])
        self.assertIn("13ª entre 33", self.fichas["CGM-10"])

    def test_no_teto_a_ia_nem_e_chamada(self) -> None:
        with patch.object(proposta_okr, "_chamar_ia") as ia:
            with self.assertRaisesRegex(proposta_okr.PropostaIndisponivel, "máximo"):
                proposta_okr.propor_okr("CGM", "cgm-transparencia", "2027")
        ia.assert_not_called()

    def test_leitura_da_planilha_nao_confunde_cidades(self) -> None:
        linhas = [
            ("nome", "uf", "poder", "esfera", "indice_final"),
            ("Prefeitura Municipal de Londrina", "PR", "Executivo", "Municipal", "97.15"),
            ("Prefeitura Municipal de Nova Londrina", "PR", "Executivo", "Municipal", "50"),
            ("C√¢mara Municipal de Londrina", "PR", "Legislativo", "Municipal", "60"),
        ]
        notas = notas_do_portal(linhas)
        self.assertEqual(do_portal(notas, {"nome": "Londrina", "uf": "PR"}), 97.15)
        self.assertIsNone(do_portal(notas, {"nome": "Maringá", "uf": "PR"}))
        with self.assertRaises(ValueError):
            notas_do_portal([*linhas, linhas[1]])

    def test_nao_entra_nas_sugeridas(self) -> None:
        sugeridas = [c["id"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertEqual(len(sugeridas), 5)
        self.assertFalse(set(self.medidos) & set(sugeridas))


if __name__ == "__main__":
    unittest.main()
