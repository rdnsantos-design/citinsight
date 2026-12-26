"""Testes do ciclo indicador -> proposta da IA -> meta -> evolução."""

from __future__ import annotations

import json
import os
from unittest.mock import patch

from backend.services import proposta_okr
from backend.services.biblioteca import carregar_fichas
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

INDICADOR = "sed-educacao-infantil"


def _resposta(**extra):
    return json.dumps(
        {
            "objetivo": "Garantir vaga para mais crianças",
            "resultados": [
                {"descricao": "Crianças atendidas", "unidade": "x", "valor_alvo": 66, "base_do_alvo": "Hoje são 61,2%."},
                {"descricao": "Vagas ociosas", "unidade": "vagas", "valor_alvo": 800, "base_do_alvo": "A validar."},
            ],
            "acoes": [
                {"acao": "Criar fila única", "fichas": [1, 1, 99]},
                {"acao": "Ação sem apoio", "fichas": []},
            ],
            **extra,
        }
    )


class TestCicloOkr(BaseMetasTeste):
    def _propor(self, texto, indicador=INDICADOR, headers=CABECALHO):
        with patch.object(proposta_okr, "_chamar_ia", return_value=texto):
            return self.client.post(
                "/api/v1/metas/proposta",
                json={"pastaSigla": "sed", "indicadorId": indicador, "cicloReferencia": "2027"},
                headers=headers,
            )

    def test_indicadores_tem_fonte_e_fichas_existentes(self) -> None:
        ids = {f.id for f in carregar_fichas("SED")}
        indicadores = self.client.get("/api/v1/metas/indicadores/SED").json()
        self.assertTrue(indicadores)
        for item in indicadores:
            self.assertTrue(item["fonte"] and item["ano"] and item["valor"] is not None)
            for ficha in [item["ficha"], *(r["ficha"] for r in item["referencias"])]:
                self.assertIn(ficha, ids | {None})
        self.assertEqual(self.client.get("/api/v1/metas/indicadores/SEHAB").json(), [])

    def test_ponto_de_partida_vem_do_arquivo_e_acao_sem_ficha_sai(self) -> None:
        corpo = self._propor(_resposta()).json()
        principal, outro = corpo["resultados"]
        self.assertEqual((principal["valor_inicial"], principal["unidade"]), (61.2, "%"))
        self.assertIsNone(outro["valor_inicial"])
        self.assertEqual([a["acao"] for a in corpo["acoes"]], ["Criar fila única"])
        self.assertEqual(len(corpo["acoes"][0]["fontes"]), 1)
        self.assertEqual(corpo["numeros_a_conferir"], [])
        self.assertEqual(self._listar(), [])

    def test_numero_sem_origem_e_apontado(self) -> None:
        corpo = self._propor(_resposta(objetivo="Abrir 9.876 vagas e chegar a 66%")).json()
        self.assertEqual(corpo["numeros_a_conferir"], ["9.876"])

    def test_recusa_alvo_que_piora_formato_errado_e_falta_de_ia(self) -> None:
        pior = [{"descricao": "x", "unidade": "%", "valor_alvo": 50, "base_do_alvo": "x"}]
        for texto in (_resposta(resultados=pior), "não é json", None):
            self.assertEqual(self._propor(texto).status_code, 503)
        self.assertEqual(self._propor(_resposta(resultados=pior), "sed-fila-creche").status_code, 200)
        self.assertEqual(self._propor(_resposta(), "nao-existe").status_code, 404)

    def test_proposta_exige_codigo_e_respeita_o_limite(self) -> None:
        self.assertEqual(self._propor(_resposta(), headers={}).status_code, 401)
        with patch.dict(os.environ, {"ASSISTENTE_LIMITE_POR_HORA": "0"}):
            self.assertEqual(self._propor(_resposta()).status_code, 429)

    def _medir(self, versao, valor, **extra):
        kr = {"id": "kr-1", "descricao": "Fila", "progressoPct": 99, "valorInicial": 4713, "valorAlvo": 2713}
        if valor is not None:
            kr.update(valorAtual=valor, medidoEm="2027-03-31")
        return self._salvar(versao=versao, krs=[kr], **extra).json()

    def test_progresso_medido_e_calculado_mesmo_quando_o_indicador_deve_cair(self) -> None:
        # Sem medição, o avanço fica vazio, e não 0%.
        self.assertIsNone(self._medir(None, None)["krs"][0]["progressoPct"])
        self.assertEqual(self._medir(1, 3713)["krs"][0]["progressoPct"], 50)
        self.assertEqual(self._medir(2, 5000)["krs"][0]["progressoPct"], 0)

    def test_historico_guarda_so_o_que_mudou_e_some_com_a_meta(self) -> None:
        self._medir(None, None)
        self._medir(1, 3713)
        self._medir(2, 3713, responsavel="Ana")
        pontos = self.client.get("/api/v1/metas/m1/historico").json()
        self.assertEqual([p["krs"][0]["valorAtual"] for p in pontos], [None, 3713])
        self.assertTrue(pontos[0]["registradoEm"])
        self.assertEqual(self.client.delete("/api/v1/metas/m1?versao=3", headers=CABECALHO).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/metas/m1/historico").status_code, 404)

    def test_plano_de_acao_e_gravado_e_link_inseguro_recusado(self) -> None:
        fonte = {"titulo": "Londrina", "url": "https://exemplo.org/a", "situacao": "aguardando_revisao"}
        plano = [{"acao": "Criar fila única", "fontes": [fonte]}]
        self.assertEqual(self._salvar(planoAcao=plano).json()["planoAcao"], plano)
        plano[0]["fontes"][0]["url"] = "javascript:alert(1)"
        self.assertEqual(self._salvar("m2", planoAcao=plano).status_code, 422)

    def test_historico_e_indicadores_seguem_o_codigo_de_leitura(self) -> None:
        self._salvar()
        rotas = ("/api/v1/metas/m1/historico", "/api/v1/metas/indicadores/SED")
        with patch.dict(os.environ, {"ASSISTENTE_CODIGO": "leitura-de-teste"}):
            for rota in rotas:
                self.assertEqual(self.client.get(rota).status_code, 401, rota)
                self.assertEqual(self.client.get(rota, headers=CABECALHO).status_code, 200, rota)

    def test_outro_indicador_medido_recebe_ponto_de_partida_do_arquivo(self) -> None:
        def pedido(alvo):
            extra = {"descricao": "Fila", "unidade": "x", "valor_alvo": alvo, "base_do_alvo": "A validar."}
            corpo = json.loads(_resposta())
            corpo["resultados"][1] = {**extra, "indicador_id": "sed-fila-creche"}
            return self._propor(json.dumps(corpo)).json()["resultados"]

        fila = pedido(3500)[1]
        self.assertEqual(fila["valor_inicial"], 4713)
        self.assertNotEqual(fila["unidade"], "x")
        # Alvo que piora a fila não chega à pessoa.
        self.assertEqual(len(pedido(5000)), 1)

    def test_indicador_operacional_fica_no_servidor_e_exige_codigo_para_gravar(self) -> None:
        rota = "/api/v1/metas/operacionais/op-1"
        dados = {
            "indicadorEstrategicoId": "idgm-edu-creche-0-3",
            "indicadorEstrategicoNome": "Creche (0–3 anos)",
            "indiceOrigem": "IDGM 2024",
            "pastaSigla": "sed",
            "nome": "Vagas abertas por mês",
            "unidade": "vagas",
            "periodicidade": "Mensal",
        }
        self.assertEqual(self.client.put(rota, json=dados).status_code, 401)
        for nome in ("Vagas abertas por mês", "Vagas novas por mês"):
            resposta = self.client.put(rota, json={**dados, "nome": nome}, headers=CABECALHO)
            self.assertEqual(resposta.status_code, 200)
        lista = self.client.get("/api/v1/metas").json()["operacionais"]
        self.assertEqual([(o["id"], o["nome"], o["pastaSigla"]) for o in lista], [("op-1", "Vagas novas por mês", "SED")])
        self.assertIsNone(lista[0]["baseline"])
        errada = self.client.put(rota, json={**dados, "pastaSigla": "XXX"}, headers=CABECALHO)
        self.assertEqual(errada.status_code, 422)
        self.assertEqual(self.client.delete(rota).status_code, 401)
        self.assertEqual(self.client.delete(rota, headers=CABECALHO).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/metas").json()["operacionais"], [])

    def test_ligacao_com_a_arvore_nao_vai_para_a_ia(self) -> None:
        with patch.object(proposta_okr, "_chamar_ia", return_value=_resposta()) as ia:
            proposta_okr.propor_okr("SED", "sed-creche", "2027")
        self.assertNotIn("arvore", ia.call_args.args[0]["indicador"])
