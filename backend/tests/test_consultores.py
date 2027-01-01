"""Cada Pasta fica só nos próprios arquivos (docs/knowledge/consultores)."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.implantacao import PROPOSTAS_DIR
from backend.scripts.prova_consultor import PROVAS
from backend.services import consultores
from backend.services.assistant import CONTEXTO_PASTAS, responder_pergunta_assistente
from backend.services.governanca_seed import SECRETARIAS_JOINVILLE_SEED

BASES = {"clp", "csc", "ips", "recentes"}
CAMPOS = {"notas", "contexto", "busca", "comparacoes", "prova"}


class TestConsultores(unittest.TestCase):
    def test_arquivos_seguem_o_modelo(self) -> None:
        siglas = {s["sigla"] for s in SECRETARIAS_JOINVILLE_SEED}
        for sigla, dados in consultores.ler_consultores().items():
            with self.subTest(sigla):
                self.assertIn(sigla, siglas)
                self.assertLessEqual(set(dados), CAMPOS)
                if "contexto" in dados:
                    self.assertTrue(CONTEXTO_PASTAS[sigla]["nome"])
                    self.assertNotIn("{", json.dumps(list(CONTEXTO_PASTAS[sigla].values())))
                for origem in dados.get("comparacoes", {}).values():
                    self.assertIn(origem["base"], BASES)

    def test_prova_esta_completa(self) -> None:
        for sigla, prova in PROVAS.items():
            with self.subTest(sigla):
                perguntas = {c["pergunta"] for c in prova["com_resposta"]} | set(prova["sem_resposta"])
                self.assertTrue(prova["com_resposta"] and prova["sem_resposta"] and prova["prioridades_da_tela"])
                self.assertTrue(all(c["trechos"] for c in prova["com_resposta"]))
                self.assertLessEqual(set(prova["da_imprensa"]), perguntas)

    def test_complementos_do_ano_ficam_no_arquivo_da_propria_pasta(self) -> None:
        for arquivo in PROPOSTAS_DIR.glob("*/*.json"):
            for item in json.loads(arquivo.read_text(encoding="utf-8")):
                self.assertEqual(item["pasta"], arquivo.stem.upper(), item["id"])

    def test_pasta_nova_so_precisa_do_proprio_arquivo(self) -> None:
        with tempfile.TemporaryDirectory() as pasta:
            (Path(pasta) / "sde.json").write_text(
                json.dumps({"contexto": {"nome": "Economia", "rankings": "Em {clp:X}.", "fepese": None}})
            )
            (Path(pasta) / "sas.json").write_text("{}")
            with patch.object(consultores, "CONSULTORES_DIR", Path(pasta)):
                contextos = consultores.montar_contextos({"clp": lambda nome: f"1º ({nome})"})
        self.assertEqual(contextos, {"SDE": {"nome": "Economia", "rankings": "Em 1º (X).", "fepese": None}})

    def test_sem_ia_nao_nega_a_biblioteca_que_existe(self) -> None:
        with patch.dict("os.environ", {"GEMINI_API_KEY": "", "LLM_API_KEY": ""}), patch.dict(CONTEXTO_PASTAS):
            CONTEXTO_PASTAS.pop("SAS")  # Pasta com fichas e sem contexto, seja qual for o estado dos arquivos.
            com = responder_pergunta_assistente("4209102", "Como estamos?", "SAS")["resposta"]
            sem = responder_pergunta_assistente("4209102", "Como estamos?", "NOVA")["resposta"]
        self.assertRegex(com, r"tem \d+ fichas com fonte")
        self.assertIn("nem playbook documental", sem)


if __name__ == "__main__":
    unittest.main()
