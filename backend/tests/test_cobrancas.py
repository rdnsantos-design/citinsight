"""Cobranças da prefeita: situação, resposta da Pasta, encerramento e acesso."""

from __future__ import annotations

import os
from unittest.mock import patch

from backend.services.assistant import _montar_system_prompt
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

ROTA = "/api/v1/metas/cobrancas"


class TestCobrancas(BaseMetasTeste):
    def _cobrar(self, chave="c1", headers=CABECALHO, **extra):
        dados = {"pastaSigla": "sed", "assunto": "Fila de creche", "texto": "O que falta?", **extra}
        return self.client.put(f"{ROTA}/{chave}", json=dados, headers=headers)

    def _falar(self, autor, texto="Texto", id="m1", **extra):
        dados = {"id": id, "autor": autor, "texto": texto, **extra}
        return self.client.post(f"{ROTA}/c1/mensagens", json=dados, headers=CABECALHO)

    def _ler(self):
        return self.client.get(ROTA, headers=CABECALHO).json()

    def test_conversa_da_cobranca_ate_encerrar_e_reabrir(self) -> None:
        nova = self._cobrar(responderAte="2020-01-10").json()
        self.assertEqual(
            (nova["pastaSigla"], nova["situacao"], nova["atrasada"]),
            ("SED", "AGUARDANDO_PASTA", True),
        )
        respondida = self._falar("PASTA", "Abrimos 200 vagas.").json()
        self.assertEqual((respondida["situacao"], respondida["atrasada"]), ("RESPONDIDA", False))
        encerrar = f"{ROTA}/c1/encerrar"
        self.assertEqual(
            self.client.post(encerrar, headers=CABECALHO).json()["situacao"], "ENCERRADA"
        )
        self.assertEqual(self._falar("PASTA", id="m2").status_code, 409)
        reaberta = self._falar("PREFEITA", "E as outras?", id="m3").json()
        self.assertEqual(
            (reaberta["situacao"], reaberta["responderAte"], reaberta["encerradaEm"]),
            ("AGUARDANDO_PASTA", None, None),
        )
        self.assertEqual(
            [m["autor"] for m in self._ler()[0]["mensagens"]], ["PREFEITA", "PASTA", "PREFEITA"]
        )

    def test_reenvio_nao_duplica(self) -> None:
        for _ in range(2):
            self.assertEqual(self._cobrar().status_code, 200)
        for _ in range(2):
            self.assertEqual(self._falar("PASTA").status_code, 200)
        self.assertEqual([len(c["mensagens"]) for c in self._ler()], [2])

    def test_excluir_apaga_a_conversa(self) -> None:
        self._cobrar()
        for _ in range(2):
            resposta = self.client.delete(f"{ROTA}/c1", headers=CABECALHO)
            self.assertEqual(resposta.status_code, 200)
        self.assertEqual(self._ler(), [])
        self.assertEqual(self._falar("PASTA").status_code, 404)

    def test_acesso_segue_o_das_metas(self) -> None:
        with patch.dict(os.environ, {"ASSISTENTE_CODIGO": "leitura-de-teste"}):
            leitor = {"X-Assistente-Codigo": "leitura-de-teste"}
            self.assertEqual(self.client.get(ROTA).status_code, 401)
            self.assertEqual(self.client.get(ROTA, headers=leitor).status_code, 200)
            self.assertEqual(self._cobrar(headers=leitor).status_code, 401)

    def test_ia_recebe_as_cobrancas_abertas(self) -> None:
        cobranca = 'Pasta SED, assunto "Fila": Pasta respondeu.'
        self.assertIn(cobranca, _montar_system_prompt(None, cobrancas_contexto=[cobranca]))
        self.assertNotIn("Cobranças da prefeita", _montar_system_prompt(None))

    def test_dados_invalidos_sao_recusados(self) -> None:
        self.assertEqual(self._cobrar(texto="  ").status_code, 422)
        self.assertEqual(self._cobrar(pastaSigla="NAOEXISTE").status_code, 422)
        self._cobrar()
        self.assertEqual(self._falar("OUTRO").status_code, 422)
