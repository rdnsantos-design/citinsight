"""Testes do endpoint POST /api/v1/assistant/chat, especialistas por Pasta e Orquestrador da Prefeita (Fase 2.2)."""

from __future__ import annotations

import json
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
    def test_sem_ia_avisa_que_o_resumo_nao_responde_a_pergunta(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            for sigla, alvo in ((None, "da cidade"), ("SES", "da Pasta SES"), ("PGM", "da Pasta PGM")):
                with self.subTest(sigla=sigla):
                    primeira_linha = responder_pergunta_assistente(
                        cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                        pasta_sigla=sigla,
                        pergunta="Quantas pessoas estão na fila de consultas?",
                    )["resposta"].split("\n")[0]
                    self.assertIn("não consigo responder a esta pergunta", primeira_linha)
                    self.assertIn(alvo, primeira_linha)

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
        self.assertNotIn("null", resultado["resposta"].lower())
        self.assertNotIn("Secretarias", resultado["resposta"])

        for doc in (
            "docs/knowledge/sama.md",
            "docs/knowledge/sed.md",
            "docs/knowledge/seinfra.md",
            "docs/knowledge/ses.md",
            "docs/knowledge/sitec.md",
        ):
            self.assertIn(doc, resultado["fontes_usadas"])

        contexto, fontes_ctx = _montar_contexto_e_fontes(MUNICIPIO_IBGE_JOINVILLE, None)
        self.assertEqual(contexto["modo_agente"], "AGENTE_ORQUESTRADOR_PREFEITA")
        self.assertIsNone(contexto["orquestrador_prefeita"]["ouvidoria_2025_resumo"]["recortePorBairro"])
        pastas_piloto = [
            item["pasta_sigla"]
            for item in contexto["orquestrador_prefeita"]["base_documental_pastas_piloto"]
        ]
        self.assertEqual(pastas_piloto, ["SAMA", "SED", "SEINFRA", "SES", "SITEC"])
        for doc in (
            "docs/knowledge/sama.md",
            "docs/knowledge/sed.md",
            "docs/knowledge/seinfra.md",
            "docs/knowledge/ses.md",
            "docs/knowledge/sitec.md",
        ):
            self.assertIn(doc, fontes_ctx)

    def test_especialistas_pastas_piloto_carregam_knowledge_em_fontes_usadas(self) -> None:
        casos = [
            ("SAMA", "docs/knowledge/sama.md", "17.492"),
            ("SED", "docs/knowledge/sed.md", "254"),
            ("SEINFRA", "docs/knowledge/seinfra.md", "21.871"),
            ("SES", "docs/knowledge/ses.md", "71º"),
            ("SITEC", "docs/knowledge/sitec.md", "253"),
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
                    self.assertNotIn("null", resultado["resposta"].lower())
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
        self.assertIn('NUNCA escreva a palavra "null"', SYSTEM_PROMPT)
        self.assertIn("dado não disponível", SYSTEM_PROMPT)

    def test_rota_assistant_chat_registrada_em_main(self) -> None:
        main_path = pathlib.Path(__file__).resolve().parents[1] / "main.py"
        conteudo = main_path.read_text(encoding="utf-8")
        self.assertIn('"/api/v1/assistant/chat"', conteudo)

    def test_gemini_generate_content_usa_modelo_padrao_e_retorna_modo_llm(self) -> None:
        import io
        import json

        chamada_capturada: dict[str, object] = {}

        class _FakeResp:
            def __enter__(self) -> "_FakeResp":
                return self

            def __exit__(self, *args: object) -> None:
                return None

            def read(self) -> bytes:
                return json.dumps(
                    {
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {"text": "Síntese oficial das Pastas piloto para Joinville."}
                                    ]
                                }
                            }
                        ]
                    }
                ).encode("utf-8")

        def _fake_urlopen(req: object, timeout: int = 12) -> _FakeResp:
            chamada_capturada["url"] = getattr(req, "full_url", "")
            chamada_capturada["body"] = json.loads(getattr(req, "data", b"{}").decode("utf-8"))
            chamada_capturada["timeout"] = timeout
            chamada_capturada["chave"] = req.get_header("X-goog-api-key")
            return _FakeResp()

        env_com_chave = {**_env_sem_chaves_llm(), "GEMINI_API_KEY": "chave-teste-local"}
        with mock.patch.dict(os.environ, env_com_chave, clear=True):
            with mock.patch("backend.services.assistant.urllib.request.urlopen", side_effect=_fake_urlopen):
                resultado = responder_pergunta_assistente(
                    cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                    pasta_sigla="SAMA",
                    pergunta="Qual a prioridade imediata da Pasta SAMA?",
                )

        self.assertEqual(resultado["modo"], "LLM")
        self.assertEqual(resultado["resposta"], "Síntese oficial das Pastas piloto para Joinville.")
        self.assertIn("docs/knowledge/sama.md", resultado["fontes_usadas"])
        self.assertEqual(
            chamada_capturada["url"],
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        )
        self.assertEqual(chamada_capturada["chave"], "chave-teste-local")
        body = chamada_capturada["body"]
        assert isinstance(body, dict)
        self.assertIn("contents", body)
        self.assertIn("parts", body["contents"][0])
        self.assertIn("text", body["contents"][0]["parts"][0])
        _ = io.BytesIO()

    def test_gemini_erro_http_loga_warning_e_aciona_fallback(self) -> None:
        import io
        import urllib.error

        erro_http = urllib.error.HTTPError(
            url="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
            code=404,
            msg="Not Found",
            hdrs=None,
            fp=io.BytesIO(b'{\n  "error": {\n    "message": "model not found"\n  }\n}'),
        )
        env_com_chave = {**_env_sem_chaves_llm(), "GEMINI_API_KEY": "segredo"}
        with mock.patch.dict(os.environ, env_com_chave, clear=True):
            with mock.patch("backend.services.assistant.urllib.request.urlopen", side_effect=erro_http):
                with self.assertLogs("backend.services.assistant", level="WARNING") as logs:
                    resultado = responder_pergunta_assistente(
                        cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                        pasta_sigla="SITEC",
                        pergunta="Como está a Pasta SITEC?",
                    )

        self.assertEqual(resultado["modo"], "FALLBACK_DETERMINISTICO")
        self.assertTrue(any("Erro HTTP 404" in msg and "segredo" not in msg for msg in logs.output))

    def test_proximo_passo_da_pagina_vale_no_lugar_da_nota_de_prioridade(self) -> None:
        passo = {"titulo": "Criar a meta sobre prevenção do suicídio", "texto": "Joinville está em 26º entre 33 cidades."}
        nota = [{"indicador": "Atenção básica", "pasta": "SES", "score_final": 69.5}]
        enviado: dict[str, str] = {}

        class Resposta:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return False

            def read(self) -> bytes:
                return json.dumps({"candidates": [{"content": {"parts": [{"text": "ok"}]}}]}).encode()

        def abrir(req, timeout=None):
            enviado["corpo"] = json.loads(req.data)
            return Resposta()

        def perguntar(pasta: str | None) -> dict:
            return responder_pergunta_assistente(
                "4209102", "Por onde começar?", pasta_sigla=pasta, prioridades_contexto=nota, proximo_passo=passo
            )

        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}), mock.patch("urllib.request.urlopen", abrir):
            resposta = perguntar("SES")
            instrucao = enviado["corpo"]["system_instruction"]["parts"][0]["text"]
            material = enviado["corpo"]["contents"][-1]["parts"][0]["text"]
            self.assertIn("prevenção do suicídio. Joinville está em 26º", instrucao)
            self.assertNotIn("69,5", instrucao)
            self.assertNotIn("prioridades_score_ipa", material)
            self.assertNotIn("Consolidar Acesso à Saúde", material)
            self.assertNotIn("Score de Prioridade IPA (45/30/25)", resposta["fontes_usadas"])

            # Sem Pasta, na Visão da Prefeita, não há próximo passo de página nenhuma.
            perguntar(None)
            instrucao = enviado["corpo"]["system_instruction"]["parts"][0]["text"]
            self.assertNotIn("Próximo passo da Pasta", instrucao)
            self.assertIn("69,5", instrucao)

            lista = {"titulo": "Prioridades sugeridas para 2027", "situacao": "São sugestões.", "itens": ["Suicídio (SES)"]}
            responder_pergunta_assistente(
                "4209102", "Quais as prioridades?", prioridades_contexto=nota, prioridades_da_tela=lista
            )
            instrucao = enviado["corpo"]["system_instruction"]["parts"][0]["text"]
            self.assertIn("1. Suicídio (SES)", instrucao)
            self.assertNotIn("69,5", instrucao)

        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "", "LLM_API_KEY": ""}):
            self.assertIn("Próximo passo da Pasta: Criar a meta sobre prevenção", perguntar("SES")["resposta"])

    def test_proximo_passo_so_vai_a_ia_quando_a_pergunta_pede(self) -> None:
        """Com o passo na instrução, a IA abria com ele respostas sobre faltas, fila da habitação e radar."""
        pedem = (
            "Por onde começar?", "O que devo fazer primeiro?", "Qual é a prioridade da Pasta?", "O que é mais urgente?",
            "Onde focar?", "E depois?", "O que devemos fazer agora?", "Como está a Pasta?", "Como está a SES?",
            "Qual o maior problema da Pasta?", "Quais os próximos passos?", "Qual o nosso pior indicador?",
            "Qual meta devo criar?", "Me dê um resumo da Pasta",
        )
        nao_pedem = (
            "Como reduzir as faltas dos servidores?", "Como está a vacinação?", "Radar reduz acidentes?",
            "Quantas famílias estão na fila da habitação?", "O que fazer para reduzir a fila de exames?",
            "Como está a atenção primária?", "Onde está o foco de dengue?", "Quantos atendimentos de urgência houve?",
            "Qual bairro tem o pior sinal de celular?", "O que é o plano de ação da dengue?",
        )
        passo = {"titulo": "Criar a meta sobre suicídio", "texto": "O assunto ainda não tem meta."}
        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}), mock.patch(
            "backend.services.assistant._chamar_gemini", return_value="ok"
        ) as chamada:
            for pergunta in (*pedem, *nao_pedem):
                with self.subTest(pergunta=pergunta):
                    responder_pergunta_assistente("4209102", pergunta, pasta_sigla="SES", proximo_passo=passo)
                    self.assertEqual(chamada.call_args.kwargs["proximo_passo"], passo if pergunta in pedem else None)
                    # O texto fixo de prioridades contradiz a página e continua fora.
                    self.assertNotIn("prioridades", chamada.call_args.args[1]["pasta_foco"])

    def test_cor_da_pasta_so_vai_a_ia_quando_a_pergunta_pede(self) -> None:
        cor = [{"pasta": "CAJ", "cor": "Vermelho", "motivos": ["Abaixo do alvo: coleta de esgoto"]}]
        casos = (
            ("CAJ", "Nossa perda de água é maior que a das outras cidades?", False),
            ("CAJ", "Quanto custa a tarifa?", False),
            ("CAJ", "Por que a Pasta está vermelha?", True),
            ("CAJ", "Como está o esgoto?", True),
            ("CAJ", "Qual indicador ficou abaixo do alvo?", True),
            ("CAJ", "Por onde começar?", True),
            (None, "Quanto custa a tarifa?", True),
        )
        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}), mock.patch(
            "backend.services.assistant._chamar_gemini", return_value="ok"
        ) as chamada:
            for pasta, pergunta, vai in casos:
                with self.subTest(pergunta=pergunta, pasta=pasta):
                    responder_pergunta_assistente("4209102", pergunta, pasta_sigla=pasta, semaforo_contexto=cor)
                    self.assertEqual(bool(chamada.call_args.kwargs["semaforo_contexto"]), vai)

    def test_resumo_sem_ia_nao_mostra_none(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            resposta = responder_pergunta_assistente("4209102", "As aulas estão cheias?", pasta_sigla="SESPORTE")["resposta"]
        self.assertNotIn("None", resposta)

    def test_prioridades_contexto_injetadas_no_prompt_gemini_e_no_fallback(self) -> None:
        import json

        prioridades_amostra = [
            {
                "indicador": "Acesso à educação — Creche (0–3 anos)",
                "pasta": "SED",
                "score_final": 78.0,
                "faixa": "Crítica",
                "pesos_aplicados": "45/30/25",
                "posicao_oficial": "CLP 2026: 254º",
            },
            {
                "indicador": "Capital humano (Ensino Médio)",
                "pasta": "SED",
                "score_final": 77.0,
                "faixa": "Crítica",
                "pesos_aplicados": "60/40 · ouvidoria null",
                "posicao_oficial": "CLP 2026: 197º",
            },
        ]

        # 1. Fallback determinístico com prioridades_contexto (Orquestrador)
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            res_det = responder_pergunta_assistente(
                cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                pasta_sigla=None,
                pergunta="Quais são as maiores prioridades da cidade hoje?",
                prioridades_contexto=prioridades_amostra,
            )
            res_sem_prio = responder_pergunta_assistente(
                cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                pasta_sigla=None,
                pergunta="Quais são as maiores prioridades da cidade hoje?",
            )

        self.assertEqual(res_det["modo"], "FALLBACK_DETERMINISTICO")
        self.assertIn("78,0", res_det["resposta"])
        self.assertIn("77,0", res_det["resposta"])
        self.assertIn("60/40 · sem dado da Ouvidoria", res_det["resposta"])
        self.assertIn("45% Performance / 30% IPA / 25% Ouvidoria", res_det["resposta"])
        self.assertIn("Score de Prioridade IPA (45/30/25)", res_det["fontes_usadas"])
        self.assertLess(res_det["resposta"].index("78,0"), res_det["resposta"].index("77,0"))

        # Sem prioridades_contexto continua operando normalmente
        self.assertEqual(res_sem_prio["modo"], "FALLBACK_DETERMINISTICO")
        self.assertIn("Agente Orquestrador da Prefeita", res_sem_prio["resposta"])

        # 2. Prompt do sistema do Gemini recebe o ranking exato quando LLM está ativo
        capturado: dict[str, object] = {}

        class _FakeResp:
            def __enter__(self) -> "_FakeResp":
                return self

            def __exit__(self, *args: object) -> None:
                return None

            def read(self) -> bytes:
                return json.dumps(
                    {
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {"text": "Prioridade 1: SED Creche (78,0 · 45/30/25)."}
                                    ]
                                }
                            }
                        ]
                    }
                ).encode("utf-8")

        def _fake_urlopen(req: object, timeout: int = 12) -> _FakeResp:
            capturado["body"] = json.loads(getattr(req, "data", b"{}").decode("utf-8"))
            return _FakeResp()

        env_com_chave = {**_env_sem_chaves_llm(), "GEMINI_API_KEY": "chave-teste-prio"}
        with mock.patch.dict(os.environ, env_com_chave, clear=True):
            with mock.patch("backend.services.assistant.urllib.request.urlopen", side_effect=_fake_urlopen):
                res_llm = responder_pergunta_assistente(
                    cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                    pasta_sigla="SED",
                    pergunta="Por onde a Pasta SED deve começar?",
                    prioridades_contexto=prioridades_amostra,
                )

        self.assertEqual(res_llm["modo"], "LLM")
        self.assertIn("Score de Prioridade IPA (45/30/25)", res_llm["fontes_usadas"])
        body = capturado["body"]
        assert isinstance(body, dict)
        sys_text = body["system_instruction"]["parts"][0]["text"]
        self.assertIn("78,0", sys_text)
        self.assertIn("77,0", sys_text)
        self.assertIn("60/40 · ouvidoria null", sys_text)
        self.assertIn("RESPEITE EXATAMENTE a ordem numérica", sys_text)

        # 3. Contrato da rota em backend/main.py inclui prioridades_contexto opcional
        main_path = pathlib.Path(__file__).resolve().parents[1] / "main.py"
        main_src = main_path.read_text(encoding="utf-8")
        self.assertIn("prioridades_contexto", main_src)

    def test_colegiado_okrs_e_comparativo_contexto_no_prompt_e_fallback(self) -> None:
        """Valida injeção de OKRs/Congress e comparativo no prompt de colegiado e no fallback."""
        okrs_amostra = [
            {
                "titulo": "Ampliar cobertura de creches (0–3 anos) nos bairros críticos",
                "pasta": "SED",
                "status": "EM_ANDAMENTO",
                "congress_id": "CG-2026-014",
            },
            {
                "titulo": "Acelerar licenciamento de antenas 5G e infraestrutura digital",
                "pasta": "SITEC",
                "status": "PLANEJADO",
                "congress_id": None,
            },
        ]
        comparativo_amostra = {
            "cidade_referencia": "Joinville (SC)",
            "escopo_comparacao": "Média de 32 cidades brasileiras (500 mil a 1 milhão hab.)",
            "eixos": [
                {
                    "eixo": "Saúde e Bem-estar",
                    "valor_cidade": 74.2,
                    "valor_referencia": 68.5,
                    "referencia_label": "Média 500k–1M",
                },
                {
                    "eixo": "Conectividade e Telecom",
                    "valor_cidade": 61.0,
                    "valor_referencia": None,
                    "referencia_label": "Média 500k–1M",
                },
            ],
        }

        # 1. Fallback determinístico com contexto completo de colegiado
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            res_colegiado = responder_pergunta_assistente(
                cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                pasta_sigla=None,
                pergunta="Prepare a pauta da reunião de colegiado com nossos OKRs e comparativo de cidades.",
                okrs_contexto=okrs_amostra,
                comparativo_contexto=comparativo_amostra,
            )

        self.assertEqual(res_colegiado["modo"], "FALLBACK_DETERMINISTICO")
        self.assertIn("CG-2026-014", res_colegiado["resposta"])
        self.assertIn("Congress: sem vínculo", res_colegiado["resposta"])
        self.assertIn("Ampliar cobertura de creches", res_colegiado["resposta"])
        self.assertIn("Joinville (SC)", res_colegiado["resposta"])
        self.assertIn("74,2", res_colegiado["resposta"])
        self.assertIn("sem dado", res_colegiado["resposta"])
        self.assertIn("Carteira de OKRs / Congress", res_colegiado["fontes_usadas"])
        self.assertIn("Comparativo de Cidades (Radar 0–100)", res_colegiado["fontes_usadas"])

        # 2. Retrocompatibilidade quando okrs_contexto e comparativo_contexto são omitidos
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            res_sem_extras = responder_pergunta_assistente(
                cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                pasta_sigla=None,
                pergunta="Qual é o panorama das Pastas piloto?",
            )
        self.assertEqual(res_sem_extras["modo"], "FALLBACK_DETERMINISTICO")
        self.assertNotIn("Carteira de OKRs / Congress", res_sem_extras["fontes_usadas"])

        # 3. Injeção no system prompt do Gemini (tom de colegiado + regra anti-invenção + null explícito)
        capturado: dict[str, object] = {}

        class _FakeResp:
            def __enter__(self) -> "_FakeResp":
                return self

            def __exit__(self, *args: object) -> bool:
                return False

            def read(self) -> bytes:
                return json.dumps(
                    {
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {"text": "Pauta de colegiado consolidada com OKR CG-2026-014."}
                                    ]
                                }
                            }
                        ]
                    }
                ).encode("utf-8")

        def _fake_urlopen(req: object, timeout: int = 12) -> _FakeResp:
            capturado["body"] = json.loads(getattr(req, "data", b"{}").decode("utf-8"))
            return _FakeResp()

        env_com_chave = {**_env_sem_chaves_llm(), "GEMINI_API_KEY": "chave-teste-colegiado"}
        with mock.patch.dict(os.environ, env_com_chave, clear=True):
            with mock.patch("backend.services.assistant.urllib.request.urlopen", side_effect=_fake_urlopen):
                res_llm = responder_pergunta_assistente(
                    cidade_ibge=MUNICIPIO_IBGE_JOINVILLE,
                    pasta_sigla=None,
                    pergunta="Resuma os pontos críticos para o colegiado.",
                    okrs_contexto=okrs_amostra,
                    comparativo_contexto=comparativo_amostra,
                )

        self.assertEqual(res_llm["modo"], "LLM")
        self.assertIn("Carteira de OKRs / Congress", res_llm["fontes_usadas"])
        self.assertIn("Comparativo de Cidades (Radar 0–100)", res_llm["fontes_usadas"])
        body = capturado["body"]
        assert isinstance(body, dict)
        sys_text = body["system_instruction"]["parts"][0]["text"]
        self.assertIn("reunião de colegiado", sys_text)
        self.assertIn("NUNCA invente OKRs", sys_text)
        self.assertIn("CG-2026-014", sys_text)
        self.assertIn("Congress: null (sem vínculo)", sys_text)
        self.assertIn("Saúde e Bem-estar: Cidade = 74,2 · Referência = 68,5", sys_text)
        self.assertIn("Conectividade e Telecom: Cidade = 61,0 · Referência = null (Sem dados)", sys_text)

        # 4. Contrato da rota em backend/main.py inclui os campos opcionais
        main_path = pathlib.Path(__file__).resolve().parents[1] / "main.py"
        main_src = main_path.read_text(encoding="utf-8")
        self.assertIn("okrs_contexto", main_src)
        self.assertIn("comparativo_contexto", main_src)


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI/TestClient não instalado neste ambiente")
class TestAssistantApiEndpoint(unittest.TestCase):
    def test_metas_semaforo_e_conversa_chegam_a_ia(self) -> None:
        corpo_enviado: dict[str, object] = {}

        def _urlopen(req: object, timeout: int = 12) -> mock.MagicMock:
            corpo_enviado.update(json.loads(getattr(req, "data", b"{}")))
            resposta = mock.MagicMock()
            resposta.__enter__.return_value.read.return_value = json.dumps(
                {"candidates": [{"content": {"parts": [{"text": "Resposta."}]}}]}
            ).encode()
            return resposta

        meta = {
            "titulo": "Reduzir a fila de creche",
            "pasta": "SED",
            "status": "EM_ANDAMENTO",
            "prazo": "2026-12-20",
            "vencida": True,
            "responsavel": "Coordenação de vagas",
            "avanco_pct": 34,
            "resultados": ["Crianças na fila, alvo 3.500 crianças"],
        }
        sem_dados = {"titulo": "Outra meta", "pasta": "SED", "status": "PLANEJADO"}
        env = {**_env_sem_chaves_llm(), "GEMINI_API_KEY": "chave-de-teste"}
        with (
            mock.patch.dict(os.environ, env, clear=True),
            mock.patch("backend.services.assistant.urllib.request.urlopen", side_effect=_urlopen),
        ):
            resp = TestClient(app).post(
                "/api/v1/assistant/chat",
                json={
                    "pasta_sigla": "SED",
                    "pergunta": "E quem responde por ela?",
                    "okrs_contexto": [meta, sem_dados],
                    "semaforo_contexto": [
                        {"pasta": "SED", "cor": "Amarelo", "motivos": ["1 meta com prazo vencido", "No alvo: Ideb"]}
                    ],
                    "historico": [{"pergunta": "Qual meta venceu?", "resposta": "A da fila [1]."}],
                },
            )
        self.assertEqual(resp.json()["modo"], "LLM")
        instrucoes = corpo_enviado["system_instruction"]["parts"][0]["text"]
        self.assertIn(
            "Prazo: 20/12/2026 (VENCIDO) · Responsável: Coordenação de vagas · Avanço: 34%", instrucoes
        )
        self.assertIn("Resultado: Crianças na fila, alvo 3.500 crianças", instrucoes)
        self.assertIn(
            "Prazo: não informado · Responsável: não informado · Avanço: ainda sem medição", instrucoes
        )
        self.assertIn("Pasta SED: Amarelo. Motivos: 1 meta com prazo vencido\n  Vai bem: No alvo: Ideb", instrucoes)
        mensagens = [(m["role"], m["parts"][0]["text"]) for m in corpo_enviado["contents"]]
        self.assertEqual(mensagens[:2], [("user", "Qual meta venceu?"), ("model", "A da fila.")])
        self.assertIn("E quem responde por ela?", mensagens[2][1])

    def test_post_assistant_chat_especialista_e_orquestrador(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            client = TestClient(app)

            resp_sitec = client.post(
                "/api/v1/assistant/chat",
                json={
                    "cidade_ibge": MUNICIPIO_IBGE_JOINVILLE,
                    "pasta_sigla": "SITEC",
                    "pergunta": "Como está a Pasta SITEC no CLP 2026 e no IEGM?",
                },
            )
            self.assertEqual(resp_sitec.status_code, 200)
            body_sitec = resp_sitec.json()
            self.assertEqual(body_sitec["modo"], "FALLBACK_DETERMINISTICO")
            self.assertIn("253", body_sitec["resposta"])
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

    def test_post_assistant_chat_aceita_prioridades_contexto_e_omissao(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            client = TestClient(app)

            resp_com_prio = client.post(
                "/api/v1/assistant/chat",
                json={
                    "cidade_ibge": MUNICIPIO_IBGE_JOINVILLE,
                    "pergunta": "Quais são as Top prioridades da cidade?",
                    "prioridades_contexto": [
                        {
                            "indicador": "Acesso à educação — Creche (0–3 anos)",
                            "pasta": "SED",
                            "score_final": 78.0,
                            "faixa": "Crítica",
                            "pesos_aplicados": "45/30/25",
                            "posicao_oficial": "CLP 2026: 254º",
                        },
                        {
                            "indicador": "Capital humano (Ensino Médio)",
                            "pasta": "SED",
                            "score_final": 77.0,
                            "faixa": "Crítica",
                            "pesos_aplicados": "60/40 · ouvidoria null",
                            "posicao_oficial": "CLP 2026: 197º",
                        },
                    ],
                },
            )
            self.assertEqual(resp_com_prio.status_code, 200)
            body_com_prio = resp_com_prio.json()
            self.assertIn("78,0", body_com_prio["resposta"])
            self.assertIn("60/40 · sem dado da Ouvidoria", body_com_prio["resposta"])
            self.assertIn("Score de Prioridade IPA (45/30/25)", body_com_prio["fontes_usadas"])

            resp_sem_prio = client.post(
                "/api/v1/assistant/chat",
                json={
                    "cidade_ibge": MUNICIPIO_IBGE_JOINVILLE,
                    "pergunta": "Quais são as Top prioridades da cidade?",
                },
            )
            self.assertEqual(resp_sem_prio.status_code, 200)
            self.assertIn("Agente Orquestrador da Prefeita", resp_sem_prio.json()["resposta"])

    def test_post_assistant_chat_aceita_okrs_e_comparativo_contexto(self) -> None:
        with mock.patch.dict(os.environ, _env_sem_chaves_llm(), clear=True):
            client = TestClient(app)
            resp = client.post(
                "/api/v1/assistant/chat",
                json={
                    "cidade_ibge": MUNICIPIO_IBGE_JOINVILLE,
                    "pergunta": "Como estão os OKRs e o comparativo para o colegiado?",
                    "okrs_contexto": [
                        {
                            "titulo": "Reduzir fila de creches",
                            "pasta": "SED",
                            "status": "EM_ANDAMENTO",
                            "congress_id": "CG-2026-014",
                        }
                    ],
                    "comparativo_contexto": {
                        "cidade_referencia": "Joinville (SC)",
                        "escopo_comparacao": "Média 500k–1M",
                        "eixos": [
                            {
                                "eixo": "Saúde e Bem-estar",
                                "valor_cidade": 74.2,
                                "valor_referencia": 68.5,
                            }
                        ],
                    },
                },
            )
            self.assertEqual(resp.status_code, 200)
            body = resp.json()
            self.assertIn("CG-2026-014", body["resposta"])
            self.assertIn("Carteira de OKRs / Congress", body["fontes_usadas"])
            self.assertIn("Comparativo de Cidades (Radar 0–100)", body["fontes_usadas"])


if __name__ == "__main__":
    unittest.main()
