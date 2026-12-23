"""Testes do endpoint POST /api/v1/assistant/chat, especialistas por Pasta e Orquestrador da Prefeita (Fase 2.2)."""

from __future__ import annotations

import os
import pathlib
import unittest
from unittest import mock

from backend.services.assistant import (
    MUNICIPIO_IBGE_JOINVILLE,
    SYSTEM_PROMPT,
    _montar_contexto_e_fontes,
    _sanitizar_pasta_sigla,
    responder_pergunta_assistente,
)

try:
    from fastapi.testclient import TestClient

    from backend.main import app

    HAS_FASTAPI_STACK = True
except ImportError:
    HAS_FASTAPI_STACK = False


def _env_sem_chaves_llm() -> dict[str, str]:
    return {
        k: v
        for k, v in os.environ.items()
        if k not in ("GEMINI_API_KEY", "LLM_API_KEY")
    }


class TestAssistantServiceFallback(unittest.TestCase):
    def test_sem_pasta_sigla_ativa_orquestrador_da_prefeita(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            resultado = responder_pergunta_assistente(
                cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                pasta_sigla=None,
                pergunta="Qual o melhor caminho executivo intersetorial para a Prefeita hoje?",
            )

        self.assertEqual(resultado["modo"], "FALLBACK_DETERMINISTICO")
        self.assertIn("Agente Orquestrador da Prefeita", resultado["resposta"])
        self.assertIn("65,9%", resultado["resposta"])
        self.assertIn("75.577", resultado["resposta"])
        self.assertIn("null", resultado["resposta"].lower())
        self.assertNotIn("Secretarias", resultado["resposta"])

        for doc in (
            "docs/knowledge/sama.md",
            "docs/knowledge/seinfra.md",
            "docs/knowledge/sitec.md",
        ):
            self.assertIn(doc, resultado["fontes_usadas"])

        contexto, fontes_ctx = _montar_contexto_e_fontes(MUNICIPIO_IBGE_JOINVILLE, None)
        self.assertEqual(contexto["modo_agente"], "AGENTE_ORQUESTRADOR_PREFEITA")
        self.assertIsNone(contexto["orquestrador_prefeita"]["ouvidoria_2025_resumo"]["recortePorBairro"])
        self.assertIn("docs/knowledge/sama.md", fontes_ctx)
        self.assertIn("docs/knowledge/seinfra.md", fontes_ctx)
        self.assertIn("docs/knowledge/sitec.md", fontes_ctx)

    def test_especialistas_sama_seinfra_sitec_carregam_knowledge_em_fontes_usadas(self) -> None:
        casos = [
            ("SAMA", "docs/knowledge/sama.md", "17.492"),
            ("SEINFRA", "docs/knowledge/seinfra.md", "21.871"),
            ("SITEC", "docs/knowledge/sitec.md", "277"),
        ]
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            for sigla, arquivo_esperado, trecho_esperado in casos:
                with self.subTest(pasta=sigla):
                    resultado = responder_pergunta_assistente(
                        cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                        pasta_sigla=sigla,
                        pergunta=f"Quais as prioridades e playbook oficial da Pasta {sigla}?",
                    )
                    self.assertEqual(resultado["modo"], "FALLBACK_DETERMINISTICO")
                    self.assertIn("Agente Especialista", resultado["resposta"])
                    self.assertIn(sigla, resultado["resposta"])
                    self.assertIn(trecho_esperado, resultado["resposta"])
                    self.assertIn("null", resultado["resposta"].lower())
                    self.assertNotIn("Secretarias", resultado["resposta"])
                    self.assertIn(arquivo_esperado, resultado["fontes_usadas"])

                    contexto, fontes_ctx = _montar_contexto_e_fontes(MUNICIPIO_IBGE_JOINVILLE, sigla)
                    self.assertEqual(contexto["modo_agente"], "AGENTE_ESPECIALISTA_PASTA")
                    self.assertEqual(contexto["playbook_documental"]["arquivo"], arquivo_esperado)
                    self.assertIn(arquivo_esperado, fontes_ctx)

    def test_sanitizacao_bloqueia_path_traversal_em_pasta_sigla(self) -> None:
        self.assertIsNone(_sanitizar_pasta_sigla("../README"))
        self.assertIsNone(_sanitizar_pasta_sigla("sama/../../etc/passwd"))
        self.assertEqual(_sanitizar_pasta_sigla(" sama "), "SAMA")

    def test_system_prompt_exige_pastas_e_transparencia_null(self) -> None:
        self.assertIn("Pastas", SYSTEM_PROMPT)
        self.assertIn("null", SYSTEM_PROMPT)

    def test_rota_assistant_chat_registrada_em_main(self) -> None:
        main_path = pathlib.Path(__file__).resolve().parents[1] / "main.py"
        conteudo = main_path.read_text(encoding="utf-8")
        self.assertIn('"/api/v1/assistant/chat"', conteudo)


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI/TestClient não instalado neste ambiente")
class TestAssistantApiEndpoint(unittest.TestCase):
    def test_post_assistant_chat_especialista_e_orquestrador(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            client = TestClient(app)

            resp_sitec = client.post(
                "/api/v1/assistant/chat",
                json={
                    "cidade_ibge": MUNICIPIO_IBGE_JOINVILLE,
                    "pasta_sigla": "SITEC",
                    "pergunta": "Como está a Pasta SITEC no CLP 2025 e no IEGM?",
                },
            )
            self.assertEqual(resp_sitec.status_code, 200)
            body_sitec = resp_sitec.json()
            self.assertEqual(body_sitec["modo"], "FALLBACK_DETERMINISTICO")
            self.assertIn("277", body_sitec["resposta"])
            self.assertIn("docs/knowledge/sitec.md", body_sitec["fontes_usadas"])

            resp_prefeita = client.post(
                "/api/v1/assistant/chat",
                json={
                    "cidade_ibge": MUNICIPIO_IBGE_JOINVILLE,
                    "pergunta": "Qual deve ser o foco intersetorial das Pastas piloto?",
                },
            )
            self.assertEqual(resp_prefeita.status_code, 200)
            body_prefeita = resp_prefeita.json()
            self.assertEqual(body_prefeita["modo"], "FALLBACK_DETERMINISTICO")
            self.assertIn("Agente Orquestrador da Prefeita", body_prefeita["resposta"])
            self.assertIn("docs/knowledge/sama.md", body_prefeita["fontes_usadas"])
            self.assertIn("docs/knowledge/seinfra.md", body_prefeita["fontes_usadas"])
            self.assertIn("docs/knowledge/sitec.md", body_prefeita["fontes_usadas"])


if __name__ == "__main__":
    unittest.main()
