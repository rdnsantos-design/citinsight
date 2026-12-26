"""Implantação: prioridades, confirmação das Pastas, regras de cobrança e ativação."""

from __future__ import annotations

import os
from unittest.mock import patch

from backend.implantacao import CASOS_PADRAO, listar_candidatas
from backend.models import Secretaria
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

ROTA = "/api/v1/metas/implantacao/2027"
KR = {
    "id": "kr-1",
    "descricao": "Fila",
    "progressoPct": None,
    "valorInicial": 4713,
    "valorAlvo": 3500,
    "unidadeAlvo": "crianças",
}


class TestImplantacao(BaseMetasTeste):
    def _gravar(self, versao=None, headers=CABECALHO, **extra):
        corpo = {
            "versao": versao,
            "prioridades": [{"id": "sed-fila-creche", "metaId": "m1", "medicao": "Todo mês"}],
            "consultarAntes": CASOS_PADRAO,
            "resumo": "SEGUNDA",
            **extra,
        }
        return self.client.put(ROTA, json=corpo, headers=headers)

    def _acao(self, caminho, **corpo):
        return self.client.post(f"{ROTA}/{caminho}", json=corpo or None, headers=CABECALHO)

    def _responder(self, termos, situacao="CONFIRMADA", **extra):
        caminho = "prioridades/sed-fila-creche/resposta"
        return self._acao(caminho, situacao=situacao, termos=termos, **extra)

    def _meta(self, versao=None, **extra):
        dados = {"pastaSigla": "SED", "prazo": "2027-06-30", "krs": [KR], "versao": versao, **extra}
        self.assertEqual(self._salvar(**dados).status_code, 200)

    def _prioridade(self):
        return self.client.get(ROTA, headers=CABECALHO).json()["prioridades"][0]

    def test_antes_de_comecar_traz_propostas_e_os_cinco_casos(self) -> None:
        lida = self.client.get(ROTA, headers=CABECALHO).json()
        self.assertEqual((lida["versao"], lida["ativadaEm"], lida["prioridades"]), (None, None, []))
        self.assertEqual(lida["consultarAntes"], CASOS_PADRAO)
        self.assertNotIn("PRIMEIRA_COBRANCA", lida["consultarAntes"])

    def test_candidatas_tem_fonte_e_pasta_do_catalogo(self) -> None:
        with self.Sessao() as db:
            siglas = {s.sigla for s in db.query(Secretaria)}
        for item in listar_candidatas("2027").values():
            self.assertTrue(item["fonte"], item["id"])
            self.assertIn(item["pastaSigla"], siglas)
            if item["indicador"] is not None:
                self.assertTrue(item["id"].startswith(item["pastaSigla"].lower()))
        sem_indicador = [i for i in listar_candidatas("2027").values() if i["indicador"] is None]
        self.assertEqual([i["id"] for i in sem_indicador], ["sed-ensino-medio-superior"])

    def test_caminho_completo_ate_ativar(self) -> None:
        self._gravar()
        self.assertEqual(self._prioridade()["falta"], ["meta"])
        self.assertEqual(self._acao("ativar").status_code, 409)
        self._meta(prazo=None)
        self.assertEqual(self._prioridade()["falta"], ["prazo"])
        self._meta(versao=1)
        self.assertEqual(self._prioridade()["situacao"], "PRONTA")
        enviada = self._acao("enviar").json()["prioridades"][0]
        self.assertEqual(enviada["situacao"], "AGUARDANDO_PASTA")
        self.assertEqual(self._responder(enviada["termos"], "AJUSTE").status_code, 422)
        ajuste = self._responder(enviada["termos"], "AJUSTE", texto="Prazo curto").json()
        self.assertEqual(ajuste["prioridades"][0]["resposta"]["texto"], "Prazo curto")
        self.assertEqual(self._acao("ativar").status_code, 409)
        self._responder(enviada["termos"])
        self.assertIsNotNone(self._acao("ativar").json()["ativadaEm"])

    def test_mudar_prazo_depois_de_confirmar_desfaz_a_confirmacao(self) -> None:
        self._gravar()
        self._meta()
        termos = self._acao("enviar").json()["prioridades"][0]["termos"]
        self._responder(termos)
        # Medir não muda o combinado.
        self._meta(versao=1, krs=[{**KR, "valorAtual": 4480, "medidoEm": "2027-03-30"}])
        self.assertEqual(self._prioridade()["situacao"], "CONFIRMADA")
        self._meta(versao=2, prazo="2027-09-30")
        mudou = self._prioridade()
        self.assertEqual(mudou["situacao"], "MUDOU")
        self.assertEqual(mudou["termosEnviados"]["prazo"], "2027-06-30")
        self.assertEqual(self._responder(termos).status_code, 409)

    def test_gravar_de_novo_mantem_a_resposta_e_versao_velha_e_recusada(self) -> None:
        self._gravar()
        self._meta()
        termos = self._acao("enviar").json()["prioridades"][0]["termos"]
        versao = self._responder(termos).json()["versao"]
        regravada = self._gravar(versao, consultarAntes=["JUSTICA"]).json()
        self.assertEqual(regravada["prioridades"][0]["situacao"], "CONFIRMADA")
        self.assertEqual(regravada["consultarAntes"], ["JUSTICA"])
        for velha in (versao, None):
            self.assertEqual(self._gravar(velha).status_code, 409)

    def test_recusa_desconhecida_repetida_e_sem_codigo(self) -> None:
        item = {"id": "sed-fila-creche"}
        for prioridades in ([{"id": "nao-existe"}], [item, item]):
            self.assertEqual(self._gravar(prioridades=prioridades).status_code, 422)
        self.assertEqual(self._gravar(headers={}).status_code, 401)
        with patch.dict(os.environ, {"ASSISTENTE_CODIGO": "leitura-de-teste"}):
            self.assertEqual(self.client.get(ROTA).status_code, 401)

    def test_meta_excluida_volta_a_ficar_pendente(self) -> None:
        self._gravar()
        self._meta()
        self.client.delete("/api/v1/metas/m1?versao=1", headers=CABECALHO)
        self.assertEqual((self._prioridade()["metaId"], self._prioridade()["falta"]), (None, ["meta"]))
