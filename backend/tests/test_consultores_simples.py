"""SECOM, PGM, GAP, GVP e IPREVILLE em versão simples: sem cor, e meta com a IA só onde há número público."""

from __future__ import annotations

import unittest
from datetime import date

from backend.implantacao import listar_candidatas
from backend.services import proposta_okr
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import montar_painel_visao_prefeita

SEM_INDICADOR = ("SECOM", "PGM", "GAP", "GVP")


def _textos(sigla: str) -> dict[str, str]:
    return {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas(sigla)}


class TestConsultoresSimples(unittest.TestCase):
    def test_ficam_sem_cor(self) -> None:
        for sigla in (*SEM_INDICADOR, "IPREVILLE"):
            with self.subTest(sigla):
                painel = montar_painel_visao_prefeita(
                    secretarias=[{"id": 1, "sigla": sigla, "nome": sigla, "tipo": "DIRETA", "ativa": True}],
                    governancas=[],
                    okrs=[],
                    hoje=date(2027, 1, 4),
                    usar_indicadores_com_fonte=True,
                )
                self.assertEqual(painel["semaforo_pastas"][0]["semaforo_status"], "SEM_DADOS")

    def test_sem_indicador_a_ia_nao_propoe_meta(self) -> None:
        for sigla in SEM_INDICADOR:
            with self.subTest(sigla):
                self.assertEqual(listar_indicadores(sigla), ())
                with self.assertRaises(proposta_okr.IndicadorDesconhecido):
                    proposta_okr.propor_okr(sigla, "qualquer", "2027")

    def test_ipreville_explica_por_que_nao_compara(self) -> None:
        for indicador in listar_indicadores("IPREVILLE"):
            with self.subTest(indicador["id"]):
                self.assertIsNone(indicador["comparacao"])
                self.assertIn("cortes diferentes", indicador["sem_comparacao"])

    def test_numeros_do_ipreville_conferem_com_as_fichas(self) -> None:
        fichas = _textos("IPREVILLE")
        for chave, exato, anterior, corte in (
            ("ipreville-suficiencia-financeira", 1.6259, 1.4959, 1.6955),
            ("ipreville-acumulacao-de-recursos", 1.1932, 0.6062, 1.3396),
        ):
            indicador = next(i for i in listar_indicadores("IPREVILLE") if i["id"] == chave)
            with self.subTest(chave):
                na_tela = [indicador["valor"], *(r["valor"] for r in indicador["referencias"][:2])]
                for reais, indice in zip(na_tela, (exato, corte, anterior), strict=True):
                    self.assertAlmostEqual(reais, indice * 100, delta=0.051)
                for numero in (exato, anterior, corte):
                    self.assertIn(f"{numero:.4f}".replace(".", ","), fichas["IPREVILLE-04"])
                # Melhorou, mas segue abaixo do corte: é o que explica a nota B.
                self.assertTrue(anterior < exato < corte)

    def test_nota_atual_do_ipreville_e_b(self) -> None:
        nota = _textos("IPREVILLE")["IPREVILLE-02"]
        self.assertIn("passou a B", nota)
        self.assertIn("Não apresentar o IPREVILLE como nota A hoje", nota)

    def test_temas_do_ipreville_nao_entram_nas_sugeridas(self) -> None:
        sugeridas = [c["id"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertFalse([i for i in sugeridas if "ipreville" in i])

    def test_contas_da_ouvidoria(self) -> None:
        fichas = _textos("SECOM")
        self.assertIn(f"{71958 / 75577 * 100:.2f}".replace(".", ","), fichas["SECOM-03"])
        self.assertIn(f"{(4708 + 2242 + 1715) / 75577 * 100:.1f}".replace(".", ","), fichas["SECOM-04"])


if __name__ == "__main__":
    unittest.main()
