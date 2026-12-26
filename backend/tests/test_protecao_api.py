"""Proteção da carga de dados (ETL) e do consumo da chave do assistente."""

import os
import unittest
from unittest import mock
from urllib.parse import quote

from fastapi.testclient import TestClient

from backend import acesso, main
from backend.services.limite_uso import LimiteUso

POSTGRES = "postgresql+psycopg://servidor/citinsight"
SQLITE = "sqlite:///./teste.db"


class ProtecaoEtlTest(unittest.TestCase):
    def _executar(self, banco: str, token_servidor: str, token_enviado: str | None = None) -> int:
        headers = {"X-ETL-Token": token_enviado} if token_enviado else {}
        with (
            mock.patch.dict(os.environ, {"ETL_ADMIN_TOKEN": token_servidor}),
            mock.patch.object(acesso, "DATABASE_URL", banco),
            mock.patch.object(main, "_executar_pipeline_background"),
        ):
            # Lista vazia de códigos: passa pela autorização e para na validação (422),
            # sem criar execução nem acionar coletor.
            return TestClient(main.app).post(
                "/api/v1/etl/executar", json={"codigos_ibge": []}, headers=headers
            ).status_code

    def test_banco_publicado_sem_token_configurado_bloqueia(self) -> None:
        self.assertEqual(self._executar(POSTGRES, ""), 503)
        self.assertEqual(self._executar(POSTGRES, "", "qualquer"), 503)

    def test_token_errado_ou_ausente_bloqueia_em_qualquer_banco(self) -> None:
        for banco in (POSTGRES, SQLITE):
            self.assertEqual(self._executar(banco, "certo"), 401)
            self.assertEqual(self._executar(banco, "certo", "errado"), 401)

    def test_token_certo_e_uso_local_seguem_liberados(self) -> None:
        self.assertEqual(self._executar(POSTGRES, "certo", "certo"), 422)
        self.assertEqual(self._executar(SQLITE, ""), 422)

    def test_token_com_acento_nao_derruba_a_rota(self) -> None:
        self.assertEqual(self._executar(POSTGRES, "çerto", "errado"), 401)

    def test_health_informa_token_requerido_no_banco_publicado(self) -> None:
        with (
            mock.patch.dict(os.environ, {"ETL_ADMIN_TOKEN": ""}),
            mock.patch.object(acesso, "DATABASE_URL", POSTGRES),
        ):
            corpo = TestClient(main.app).get("/").json()
        self.assertTrue(corpo["etl_token_requerido"])
        self.assertFalse(corpo["etl_disponivel"])


class CodigoAssistenteTest(unittest.TestCase):
    CODIGO = "código-de-teste-ç"

    def _perguntar(
        self, banco: str, configurado: str, enviado: str | None = None, exigir: str = "sim"
    ):
        headers = {"X-Assistente-Codigo": quote(enviado)} if enviado else {}
        with (
            mock.patch.dict(
                os.environ,
                {
                    "ASSISTENTE_CODIGO": configurado,
                    "GEMINI_API_KEY": "x",
                    "EXIGIR_CODIGOS": exigir,
                },
            ),
            mock.patch.object(acesso, "DATABASE_URL", banco),
            mock.patch("backend.services.assistant._chamar_gemini", return_value="ok") as gemini,
        ):
            status = TestClient(main.app).post(
                "/api/v1/assistant/chat", json={"pergunta": "Como está?"}, headers=headers
            ).status_code
        return status, gemini.called

    def test_sem_codigo_valido_nao_responde_nem_chama_o_gemini(self) -> None:
        for banco in (POSTGRES, SQLITE):
            self.assertEqual(self._perguntar(banco, self.CODIGO), (401, False))
            self.assertEqual(self._perguntar(banco, self.CODIGO, "errado"), (401, False))

    def test_codigo_certo_responde_mesmo_com_acento(self) -> None:
        self.assertEqual(self._perguntar(POSTGRES, self.CODIGO, self.CODIGO), (200, True))

    def test_servidor_publicado_sem_codigo_ou_com_codigo_curto_desativa(self) -> None:
        self.assertEqual(self._perguntar(POSTGRES, ""), (503, False))
        self.assertEqual(self._perguntar(POSTGRES, "curto", "curto"), (503, False))

    def test_interruptor_desligado_libera_o_consultor_mas_nao_a_carga_de_dados(self) -> None:
        self.assertEqual(self._perguntar(POSTGRES, self.CODIGO, exigir=""), (200, True))
        with (
            mock.patch.dict(os.environ, {"ETL_ADMIN_TOKEN": "certo", "EXIGIR_CODIGOS": ""}),
            mock.patch.object(acesso, "DATABASE_URL", POSTGRES),
        ):
            resposta = TestClient(main.app).post(
                "/api/v1/etl/executar", json={"codigos_ibge": []}
            )
        self.assertEqual(resposta.status_code, 401)

    def test_uso_local_sem_codigo_segue_livre(self) -> None:
        self.assertEqual(self._perguntar(SQLITE, ""), (200, True))


class LimiteAssistenteTest(unittest.TestCase):
    def test_limites_por_visitante_e_total_com_liberacao_apos_a_janela(self) -> None:
        agora = [0.0]
        limite = LimiteUso(relogio=lambda: agora[0])
        with mock.patch.dict(
            os.environ,
            {"ASSISTENTE_LIMITE_POR_MINUTO": "2", "ASSISTENTE_LIMITE_POR_HORA": "3"},
        ):
            self.assertEqual([limite.permitir("a") for _ in range(3)], [True, True, False])
            self.assertTrue(limite.permitir("b"))
            self.assertFalse(limite.permitir("c"))
            agora[0] = 61
            self.assertFalse(limite.permitir("a"))
            agora[0] = 3601
            self.assertTrue(limite.permitir("a"))

    def test_acima_do_limite_responde_sem_chamar_o_gemini(self) -> None:
        with (
            mock.patch.dict(os.environ, {"GEMINI_API_KEY": "chave-teste"}),
            mock.patch.object(main.limite_assistente, "permitir", return_value=False),
            mock.patch("backend.services.assistant._chamar_gemini") as gemini,
        ):
            resp = TestClient(main.app).post(
                "/api/v1/assistant/chat", json={"pergunta": "O que cobrar da saúde?"}
            )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["modo"], "FALLBACK_DETERMINISTICO")
        gemini.assert_not_called()


if __name__ == "__main__":
    unittest.main()
