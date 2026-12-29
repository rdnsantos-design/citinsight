"""Testes da biblioteca de fichas por Pasta."""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from backend.services import assistant

from backend.services.biblioteca import (
    BIBLIOTECA_DIR,
    FichaInvalida,
    buscar_fichas,
    carregar_fichas,
    conferir_citacoes,
    ler_ficha,
)
from backend.services.consultores import ler_consultores


PASTAS_COM_BIBLIOTECA = tuple(sorted(p.name.upper() for p in BIBLIOTECA_DIR.iterdir() if p.is_dir()))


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
        for ficha in (f for pasta in PASTAS_COM_BIBLIOTECA for f in carregar_fichas(pasta)):
            if ficha.prateleira == "boa_pratica":
                acao = dict(ficha.secoes)["Ação executada + Resultado medido"]
                self.assertIn("**Resultado medido:**", acao, ficha.id)

    def test_fichas_nao_usam_secretarias(self) -> None:
        for ficha in (f for pasta in PASTAS_COM_BIBLIOTECA for f in carregar_fichas(pasta)):
            texto = " ".join([ficha.titulo, *(corpo for _, corpo in ficha.secoes)])
            self.assertNotIn("Secretarias", texto, ficha.id)

    def test_pasta_sem_biblioteca_ou_sigla_invalida(self) -> None:
        self.assertEqual(carregar_fichas("NOVA"), ())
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


class TestBusca(unittest.TestCase):
    def test_encontra_a_ficha_certa_com_palavras_do_dia_a_dia(self) -> None:
        """As perguntas de cada Pasta ficam em "busca", em docs/knowledge/consultores/<pasta>.json."""
        consultores = ler_consultores()
        for sigla in PASTAS_COM_BIBLIOTECA:
            self.assertTrue(consultores.get(sigla, {}).get("busca"), f"{sigla} sem perguntas de busca")
        for sigla, dados in consultores.items():
            for item in dados.get("busca", []):
                with self.subTest(pasta=sigla, pergunta=item["pergunta"]):
                    self.assertIn(item["ficha"], [f.id for f in buscar_fichas(item["pergunta"], sigla)])

    def test_pergunta_sem_assunto_ou_pasta_sem_biblioteca(self) -> None:
        self.assertEqual(buscar_fichas("bom dia", "SED"), [])
        self.assertEqual(buscar_fichas("fila de creche", "NOVA"), [])

    def test_sem_pasta_procura_em_todas(self) -> None:
        self.assertTrue(buscar_fichas("fila de creche", None))


class TestCitacoes(unittest.TestCase):
    def test_retira_citacao_inexistente_e_lista_so_as_usadas(self) -> None:
        fichas = buscar_fichas("fila de creche", "SED")[:2]
        texto, citacoes = conferir_citacoes("A fila caiu [2]. Outra frase [1, 9]. Fim [7].", fichas)
        self.assertEqual(texto, "A fila caiu [2]. Outra frase [1]. Fim.")
        self.assertEqual([c["numero"] for c in citacoes], [1, 2])
        self.assertEqual(citacoes[0]["url"], fichas[0].url)

    def test_retira_a_diretriz_citada_como_fonte(self) -> None:
        texto, citacoes = conferir_citacoes("Melhorar o trabalho vem antes [CP-01 v1.0].", [])
        self.assertEqual((texto, citacoes), ("Melhorar o trabalho vem antes.", []))

    def test_retira_nome_tecnico_e_indice_citados_como_ficha(self) -> None:
        for escrito, esperado in (
            ("Em 38º (nota 55,52) [Pasta SEFAZ]. Fim [Pasta SEFAZ, ouvidoria_2025].", "Em 38º (nota 55,52). Fim."),
            ("Em 1º no Ideb [SED, IDGM 2024]. [CLP 2026] Na Ouvidoria, 5 [1].", "Em 1º no Ideb. Na Ouvidoria, 5."),
            ("1. [Pasta SED] Mais creches\n- **[Pasta SES]** Filas", "1. Pasta SED Mais creches\n- **Pasta SES** Filas"),
            ("Veja [o painel](https://x.br).", "Veja [o painel](https://x.br)."),
        ):
            with self.subTest(escrito):
                self.assertEqual(conferir_citacoes(escrito, []), (esperado, []))

    def test_aproveita_o_numero_da_ficha_escrito_junto_do_nome(self) -> None:
        texto, citacoes = conferir_citacoes("Subiu 38,9% [Pasta SEFAZ, 1].", carregar_fichas("SEFAZ")[:1])
        self.assertEqual((texto, [c["numero"] for c in citacoes]), ("Subiu 38,9% [1].", [1]))

    def _perguntar(self, sigla: str, resposta_ia: str) -> tuple[dict, dict]:
        enviado: dict = {}

        class _Resp:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            def read(self):
                corpo = {"candidates": [{"content": {"parts": [{"text": resposta_ia}]}}]}
                return json.dumps(corpo).encode()

        def _abrir(req, timeout=0):
            enviado.update(json.loads(req.data))
            return _Resp()

        with (
            mock.patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}),
            mock.patch.object(assistant.urllib.request, "urlopen", _abrir),
        ):
            saida = assistant.responder_pergunta_assistente(
                assistant.MUNICIPIO_IBGE_JOINVILLE, "Como reduzir a fila de creche?", pasta_sigla=sigla
            )
        return saida, enviado

    def test_assistente_envia_fichas_e_devolve_citacoes(self) -> None:
        saida, enviado = self._perguntar("SED", "Criar fila única [1] e outra coisa [40].")
        self.assertEqual(saida["resposta"], "Criar fila única [1] e outra coisa.")
        self.assertEqual(len(saida["citacoes"]), 1)
        self.assertIn('"biblioteca"', enviado["contents"][0]["parts"][0]["text"])
        self.assertIn("cite o número dela", enviado["system_instruction"]["parts"][0]["text"])

    def test_material_leva_a_fonte_e_nao_e_chamado_de_oficial(self) -> None:
        with mock.patch.object(assistant, "buscar_fichas", return_value=[carregar_fichas("SES")[1]]):
            _, enviado = self._perguntar("SES", "Resposta.")
        material = enviado["contents"][0]["parts"][0]["text"]
        self.assertIn('"fonte": "Notícia do site', material)
        self.assertNotIn("Contexto oficial", material)
        self.assertIn("segundo a imprensa", enviado["system_instruction"]["parts"][0]["text"])
        # Decisão sobre a folha não é da IA, em nenhuma Pasta.
        self.assertIn("decisões sobre a folha são da prefeita", enviado["system_instruction"]["parts"][0]["text"])

    def test_pasta_sem_biblioteca_continua_igual(self) -> None:
        saida, enviado = self._perguntar("NOVA", "Resposta [1].")
        self.assertEqual(saida["resposta"], "Resposta [1].")
        saida, _ = self._perguntar("NOVA", "Resposta [Pasta PGM, ouvidoria_2025].")
        self.assertEqual(saida["resposta"], "Resposta.")
        self.assertEqual(saida["citacoes"], [])
        self.assertNotIn('"biblioteca"', enviado["contents"][0]["parts"][0]["text"])


if __name__ == "__main__":
    unittest.main()
