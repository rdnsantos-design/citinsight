"""O que a equipe descobre volta para o caso de Arrecadação, dentro da CP-01."""

from __future__ import annotations

import os
from unittest.mock import patch

from backend.arrecadacao_investigacoes import casos_para_ia
from backend.models import AchadoArrecadacao
from backend.services.clausula_cp01 import validar_caso
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi

CONTINUA = {"conclusao": "continua", "texto": "As notas não explicam.", "fonte": "Balanço de 2025"}
CONFIRMA = {
    "conclusao": "causa_confirmada",
    "texto": "Em 200 processos, 60 estavam sem cobrança.",
    "fonte": "Amostra do sistema da dívida ativa, janeiro de 2027",
    "conferidoPor": "Gerência da dívida ativa",
    "mecanismo": "O processo parado não gera cobrança, e a dívida acumula.",
    "proximoPasso": "Comparar três formas de avisar quando o processo para.",
}
DESCARTA = {
    "conclusao": "descartado",
    "texto": "A alta foi só de registro.",
    "fonte": "Notas do balanço de 2025",
    "conferidoPor": "Contabilidade",
}


class TestAchados(TestArrecadacaoApi):
    def setUp(self) -> None:
        super().setUp()
        # O banco é o mesmo para a classe toda.
        with self.Sessao() as db:
            db.query(AchadoArrecadacao).delete()
            db.commit()

    def _registrar(self, dados, chave="a1", caso="divida_ativa", status=200, headers=None):
        resposta = self.client.put(
            f"/api/v1/metas/investigacoes/{caso}/achados/{chave}", json=dados, headers=headers or {}
        )
        self.assertEqual(resposta.status_code, status, resposta.text)
        return resposta.json()

    def _caso(self, id_="divida_ativa"):
        return next(c for c in self._get("investigacoes")["casos"] if c["id"] == id_)

    def test_continua_guarda_o_achado_e_troca_o_proximo_passo(self) -> None:
        antes = self._caso()
        self.assertEqual(antes["achados"], [])
        self._registrar({**CONTINUA, "proximoPasso": "Pedir a lista por ano."})
        depois = self._caso()
        self.assertEqual(depois["situacao"], antes["situacao"])
        self.assertEqual(depois["cp01"]["evidencia"], "E1")
        self.assertEqual(depois["proximo_passo"], "Pedir a lista por ano.")
        self.assertEqual(depois["achados"][0]["texto"], CONTINUA["texto"])
        self.assertEqual(depois["cp01"]["historico"][-1]["motivo"], CONTINUA["texto"])

    def test_causa_confirmada_exige_quem_conferiu_e_como_acontece(self) -> None:
        for campo in ("conferidoPor", "mecanismo", "proximoPasso", "fonte"):
            incompleto = {k: v for k, v in CONFIRMA.items() if k != campo}
            self._registrar(incompleto, status=422)
            self._registrar({**CONFIRMA, campo: "  "}, status=422)
        self._registrar(CONFIRMA)
        caso = self._caso()
        self.assertEqual((caso["situacao"], caso["cp01"]["evidencia"]), ("causa_confirmada", "E3"))
        self.assertEqual(caso["cp01"]["mecanismo"]["validado_por"], CONFIRMA["conferidoPor"])
        # Causa confirmada ainda não é plano: faltam as alternativas.
        self.assertEqual(caso["cp01"]["encaminhamento"], "BUSCAR_DADOS")
        self.assertEqual(validar_caso(caso), [])

    def test_descartado_sai_da_frente_e_reabre_sem_perder_o_historico(self) -> None:
        self._registrar({**DESCARTA, "conferidoPor": None}, status=422)
        self._registrar(DESCARTA)
        caso = self._caso()
        self.assertEqual((caso["situacao"], caso["falta"]), ("descartado", []))
        self.assertEqual(caso["cp01"]["encaminhamento"], "SEM_ACAO")

        self._registrar(CONTINUA, chave="a2")
        caso = self._caso()
        self.assertEqual(caso["situacao"], "em_investigacao")
        self.assertIn("notas explicativas", caso["proximo_passo"])
        self.assertTrue(caso["falta"])
        self.assertEqual([a["id"] for a in caso["achados"]], ["a2", "a1"])
        self.assertEqual(len(caso["cp01"]["historico"]), 3)

    def test_todo_caso_aceita_as_tres_conclusoes_em_sequencia(self) -> None:
        ids = [c["id"] for c in self._get("investigacoes")["casos"]]
        self.assertEqual(len(ids), 19)
        for id_ in ids:
            for n, dados in enumerate((CONFIRMA, DESCARTA, CONTINUA)):
                self._registrar(dados, chave=f"{id_}-{n}", caso=id_)
                caso = self._caso(id_)
                self.assertNotEqual(caso["cp01"]["conformidade"], "PARCIAL")
                if dados is not CONTINUA:
                    self.assertEqual(caso["situacao"], dados["conclusao"])
            self.assertNotIn(caso["situacao"], ("descartado", "causa_confirmada"))

    def test_reenvio_nao_duplica_e_caso_desconhecido_e_recusado(self) -> None:
        for _ in range(2):
            self._registrar(CONTINUA)
        self.assertEqual(len(self._caso()["achados"]), 1)
        self._registrar(CONTINUA, caso="outro", status=404)

    def test_com_codigos_o_registro_da_equipe_fica_oculto(self) -> None:
        self._registrar(DESCARTA)
        codigo = {"X-Metas-Codigo": "codigo-de-teste-123"}
        ambiente = {"EXIGIR_CODIGOS": "sim", "METAS_CODIGO": codigo["X-Metas-Codigo"]}
        with patch.dict(os.environ, {**ambiente, "ASSISTENTE_CODIGO": "leitura-de-teste"}):
            self._registrar(CONTINUA, chave="a2", status=401)
            fechado = self._get("investigacoes")
            self.assertTrue(fechado["achados_ocultos"])
            self.assertNotIn(DESCARTA["texto"], str(fechado))
            aberto = self.client.get("/api/v1/arrecadacao/investigacoes", headers=codigo).json()
            self.assertIn(DESCARTA["texto"], str(aberto))
            self.assertFalse(aberto["achados_ocultos"])

    def test_ia_recebe_o_achado(self) -> None:
        self._registrar(CONFIRMA)
        with self.Sessao() as db:
            caso = next(c for c in casos_para_ia(db)["casos"] if c["id"] == "divida_ativa")
        self.assertEqual(caso["situacao"], "causa_confirmada")
        self.assertEqual(caso["achados"][0]["conferido_por"], CONFIRMA["conferidoPor"])

    def test_achado_de_uma_cidade_nao_aparece_em_outra(self) -> None:
        self._registrar(CONFIRMA)
        outra = self._get("investigacoes", codigo_base="3549904")
        self.assertEqual((outra["casos"], outra["achados_ocultos"]), ([], False))
        with self.Sessao() as db:
            self.assertNotIn(CONFIRMA["texto"], str(casos_para_ia(db, "3549904")))
