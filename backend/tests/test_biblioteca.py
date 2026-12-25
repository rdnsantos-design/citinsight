"""Testes da biblioteca de fichas por Pasta."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from backend.services.biblioteca import (
    BIBLIOTECA_DIR,
    FichaInvalida,
    carregar_fichas,
    ler_ficha,
)


class TestFichas(unittest.TestCase):
    def test_todas_as_fichas_seguem_o_modelo(self) -> None:
        for pasta in (p for p in BIBLIOTECA_DIR.iterdir() if p.is_dir()):
            sigla = pasta.name.upper()
            fichas = carregar_fichas(sigla)
            self.assertTrue(fichas, sigla)
            ids = [ficha.id for ficha in fichas]
            self.assertEqual(len(ids), len(set(ids)))
            for ficha in fichas:
                self.assertTrue(ficha.id.startswith(f"{sigla}-"), ficha.id)

    def test_boa_pratica_declara_resultado_medido(self) -> None:
        for ficha in carregar_fichas("SED"):
            if ficha.prateleira == "boa_pratica":
                acao = dict(ficha.secoes)["Ação executada + Resultado medido"]
                self.assertIn("**Resultado medido:**", acao, ficha.id)

    def test_fichas_nao_usam_secretarias(self) -> None:
        for ficha in carregar_fichas("SED"):
            texto = " ".join([ficha.titulo, *(corpo for _, corpo in ficha.secoes)])
            self.assertNotIn("Secretarias", texto, ficha.id)

    def test_pasta_sem_biblioteca_ou_sigla_invalida(self) -> None:
        self.assertEqual(carregar_fichas("PGM"), ())
        self.assertEqual(carregar_fichas("../SED"), ())

    def test_recusa_ficha_sem_fonte(self) -> None:
        original = next((BIBLIOTECA_DIR / "sed").glob("*.md")).read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as pasta:
            caminho = Path(pasta) / "x.md"
            for campo in ("fonte", "url"):
                linhas = [l for l in original.splitlines() if not l.startswith(f"{campo}:")]
                caminho.write_text("\n".join(linhas), encoding="utf-8")
                with self.assertRaises(FichaInvalida):
                    ler_ficha(caminho)


if __name__ == "__main__":
    unittest.main()
