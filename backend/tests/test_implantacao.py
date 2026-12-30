"""Implantação: prioridades, confirmação das Pastas, regras de cobrança e ativação."""

from __future__ import annotations

import copy
import json
import os
from unittest.mock import patch

from backend.implantacao import (
    CASOS_PADRAO,
    PROPOSTAS_DIR,
    TOTAL_SUGERIDAS,
    _avisos,
    _ler_notas,
    ler_complementos,
    listar_candidatas,
)
from backend.metas import PADRAO_CHAVE
from backend.models import Secretaria
from backend.scripts import atualizar_notas_prioridade, gerar_quedas_prioridade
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

    def test_sugeridas_sao_as_maiores_notas_uma_por_pasta(self) -> None:
        todas = list(listar_candidatas("2027").values())
        sugeridas = [c for c in todas if c["sugerida"]]
        pastas = {c["pastaSigla"] for c in sugeridas}
        self.assertEqual((len(sugeridas), len(pastas)), (TOTAL_SUGERIDAS, TOTAL_SUGERIDAS))
        menor = min(c["nota"]["valor"] for c in sugeridas)
        for c in todas:
            nota = c["nota"]
            if c["sugerida"]:
                self.assertTrue(nota["municipal"] and nota["classe"] != "Interno")
                self.assertFalse(nota["antiga"] or nota["quaseAtendido"] or c["congelado"])
            elif nota and nota["valor"] is not None and nota["valor"] > menor:
                fora = not nota["municipal"] or nota["classe"] == "Interno"
                fora = fora or nota["antiga"] or nota["quaseAtendido"] or c["congelado"]
                fora = fora or not c["indicador"] or not c["medicao"]
                self.assertTrue(fora or c["pastaSigla"] in pastas, c["id"])

    def test_sugeridas_tem_indicador_e_lugar_da_mesma_medida(self) -> None:
        for c in listar_candidatas("2027").values():
            if c["sugerida"]:
                self.assertIsNotNone(c["indicador"], c["id"])
                self.assertTrue(c["medicao"], c["id"])
            if c["nota"] and c["indicador"] and c["indicador"]["comparacao"]:
                lugar = c["indicador"]["comparacao"]
                self.assertEqual(
                    (c["nota"]["posicao"], c["nota"]["totalCidades"], c["fonte"]),
                    (lugar["posicao"], lugar["total"], c["indicador"]["fonte"]),
                )

    def test_avisos_conferem_com_a_origem_e_nao_mudam_as_sugeridas(self) -> None:
        gravadas = json.loads((PROPOSTAS_DIR / "2027-quedas.json").read_text(encoding="utf-8"))
        self.assertEqual(gravadas, gerar_quedas_prioridade.gerar())
        todas = listar_candidatas("2027")
        alfabetizacao = todas["sed-alfabetizacao"]
        queda = alfabetizacao["avisos"]["queda"]
        self.assertEqual((queda["de"], queda["para"], queda["lugar"]), (69, 66, 8))
        self.assertEqual(alfabetizacao["avisos"]["metaNaoCumprida"]["valor"], 70)
        self.assertEqual((alfabetizacao["nota"]["valor"], alfabetizacao["sugerida"]), (68.8, False))
        self.assertIsNone(todas["ses-pre-natal"]["avisos"]["metaNaoCumprida"])
        menor = {"valor": 8.5, "sentido": "menor_melhor", "meta": {"texto": "Meta", "valor": 8}}
        self.assertIsNotNone(_avisos(menor, None)["metaNaoCumprida"])
        self.assertIsNone(_avisos({**menor, "valor": 8}, None)["metaNaoCumprida"])

    def test_notas_usam_o_clp_e_o_esgoto_mais_novos(self) -> None:
        gravadas = _ler_notas("2027")
        self.assertEqual(gravadas, atualizar_notas_prioridade.atualizar(copy.deepcopy(gravadas)))
        medidas = [m for a in gravadas["assuntos"] for m in a.get("medidas", [])]
        self.assertEqual(len([m for m in medidas if m["indice"] == "CLP 2026"]), 65)
        self.assertFalse([m for m in medidas if m["indice"] == "CLP 2025"])
        esgoto = next(a for a in gravadas["assuntos"] if a["assunto"] == "Coleta de esgoto")
        self.assertEqual((esgoto["nota"], esgoto["distancia"]), (91.2, 78.1))
        self.assertEqual({m["valor"] for m in esgoto["medidas"]}, {46.44, 66.7})

    def test_autonomia_entra_na_nota_e_todo_assunto_diz_o_motivo_e_a_base(self) -> None:
        self.assertEqual(_ler_notas("2027")["pesos"], {"distancia": 40, "importancia": 35, "autonomia": 25})
        pontos = {"Alta": 100, "Média": 67, "Baixa": 33}
        for c in listar_candidatas("2027").values():
            if c["nota"] is None:
                self.assertIsNone(c["autonomia"])
                continue
            autonomia = c["autonomia"]
            self.assertEqual(c["nota"]["autonomia"], pontos[autonomia["nivel"]])
            self.assertTrue(autonomia["motivo"] and autonomia["base"]["texto"], c["id"])
            # Quem divide o resultado aparece pelo nome; na autonomia alta, não há de quem depender.
            self.assertEqual(autonomia["dependeDe"] is None, autonomia["nivel"] == "Alta", c["id"])
            if not c["nota"]["municipal"]:
                self.assertEqual(autonomia["nivel"], "Baixa", c["id"])

    def test_falta_do_peso_nos_indices_nao_deixa_a_nota_incompleta(self) -> None:
        notas = [c["nota"] for c in listar_candidatas("2027").values() if c["nota"]]
        sem_peso = [n for n in notas if n["peso"] is None and n["distancia"] is not None]
        self.assertTrue(sem_peso)
        self.assertTrue(all(n["valor"] is not None and not n["falta"] for n in sem_peso))

    def test_nota_que_falta_vem_nula_e_diz_o_que_falta(self) -> None:
        notas = [c["nota"] for c in listar_candidatas("2027").values() if c["nota"]]
        self.assertTrue(any(n["valor"] is None for n in notas))
        for nota in notas:
            if nota["valor"] is None or nota["parcial"]:
                self.assertTrue(nota["falta"])
            if nota["posicao"] is None:
                self.assertIsNone(nota["distancia"])

    def test_complementos_apontam_para_assuntos_e_indicadores_que_existem(self) -> None:
        assuntos = {(a["pasta"], a["assunto"]) for a in _ler_notas("2027")["assuntos"]}
        todas = listar_candidatas("2027")
        for c in ler_complementos("2027"):
            if c["id"]:
                self.assertIsNotNone(todas[c["id"]]["indicador"], c["id"])
            if c["assunto"]:
                self.assertIn((c["pasta"], c["assunto"]), assuntos)
        self.assertEqual(len([c for c in todas.values() if c["nota"]]), len(assuntos))
        for chave in todas:
            self.assertRegex(chave, PADRAO_CHAVE)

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

    def test_primeira_medicao_preenche_a_partida_sem_desfazer_a_confirmacao(self) -> None:
        sem_partida = {**KR, "id": "kr-2", "descricao": "Contatos", "valorInicial": None, "valorAlvo": 70}
        self._gravar()
        self._meta(krs=[KR, sem_partida])
        self._responder(self._acao("enviar").json()["prioridades"][0]["termos"])
        medido = {**sem_partida, "valorInicial": 40, "valorAtual": 40, "medidoEm": "2027-01-31"}
        self._meta(versao=1, krs=[KR, medido])
        prioridade = self._prioridade()
        self.assertEqual(prioridade["situacao"], "CONFIRMADA")
        self.assertEqual(prioridade["termos"]["alvos"][1]["de"], 40)
        self._meta(versao=2, krs=[KR, {**medido, "valorAlvo": 60}])
        self.assertEqual(self._prioridade()["situacao"], "MUDOU")
        self._meta(versao=3, krs=[{**KR, "valorInicial": 4000}, medido])
        self.assertEqual(self._prioridade()["situacao"], "MUDOU")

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

    def test_guarda_o_que_a_prefeita_disse_e_tela_antiga_nao_apaga(self) -> None:
        candidatas = [i for i in listar_candidatas("2027") if i != "sed-fila-creche"]
        recusado, discutir = candidatas[:2]
        dita = self._gravar(
            respostas={recusado: "NAO", discutir: "COLEGIADO", "sed-fila-creche": "NAO"},
            metodo="DISCUTIR",
        ).json()
        # O que entrou nas prioridades não fica também como recusado.
        self.assertEqual(dita["respostas"], {recusado: "NAO", discutir: "COLEGIADO"})
        self.assertEqual(dita["metodo"], "DISCUTIR")
        depois = self._gravar(versao=dita["versao"]).json()
        self.assertEqual((depois["respostas"], depois["metodo"]), (dita["respostas"], "DISCUTIR"))
        self.assertEqual(
            self._gravar(versao=depois["versao"], respostas={"nao-existe": "NAO"}).status_code, 422
        )

    def test_toda_candidata_diz_por_que_entrou_ou_nao_na_sugestao(self) -> None:
        for c in listar_candidatas("2027").values():
            self.assertTrue(c["motivoSugestao"], c["id"])
            self.assertEqual(c["sugerida"], c["motivoSugestao"].startswith("Está entre as maiores"))

    def test_sugestao_conta_o_assunto_de_nota_maior_que_ficou_de_fora(self) -> None:
        candidatas = listar_candidatas("2027")
        creche = candidatas["sed-fila-creche"]
        integral = next(c for c in candidatas.values() if "tempo integral - Ensino fund" in c["nome"])
        self.assertGreater(integral["nota"]["valor"], creche["nota"]["valor"])
        self.assertIn(integral["nome"], creche["motivoSugestao"])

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
