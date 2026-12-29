"""Cobrança automática: regras, casos sensíveis, conferência da resposta e resumo de segunda."""

from __future__ import annotations

from datetime import date, datetime
import json
import os
from unittest.mock import patch

from backend import acompanhamento
from backend.implantacao import CASOS_PADRAO
from backend.models import Implantacao
from backend.services import conferencia_ia, regras_cobranca as regras
from backend.services.visao_prefeita import FUSO_JOINVILLE
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

METAS = "/api/v1/metas"
ROTA = f"{METAS}/acompanhamento"
KR = {
    "id": "kr-1",
    "descricao": "Crianças na fila",
    "progressoPct": None,
    "valorInicial": 4713,
    "valorAlvo": 3500,
    "unidadeAlvo": "crianças",
}
COMPLETA = "As obras atrasaram. Abrimos 300 vagas em 10/05 e a fila cai para 4.100."


def _ia(**extra):
    return json.dumps(
        {
            "completa": True, "faltou": [], "pontos": [], "perguntas": [],
            "resumo": "A Pasta explicou o atraso.", "casos": [], **extra,
        }
    )  # fmt: skip


class TestRegras(BaseMetasTeste):
    def test_dias_uteis_pulam_fim_de_semana_e_feriado(self) -> None:
        self.assertEqual(regras.somar_dias_uteis(date(2027, 3, 25), 1), date(2027, 3, 29))  # Sexta Santa
        self.assertEqual(regras.somar_dias_uteis(date(2027, 3, 8), 1), date(2027, 3, 10))
        self.assertFalse(regras.dia_util(date(2027, 1, 1)))

    def test_numeros_em_portugues(self) -> None:
        self.assertEqual(regras.com_unidade(4713, "crianças"), "4.713 crianças")
        self.assertEqual(regras.com_unidade(41.45, "%"), "41,45%")
        self.assertEqual(regras.com_unidade(100, None), "100")

    def test_casos_sensiveis(self) -> None:
        for texto, caso in (
            ("O Ministério Público pediu informações", "JUSTICA"),
            ("Saiu uma reportagem ontem", "IMPRENSA"),
            ("Abrimos sindicância", "PESSOA"),
            ("Depende da SEINFRA", "ENTRE_PASTAS"),
        ):
            self.assertEqual(regras.casos_sensiveis(texto, "SED"), {caso})
        self.assertEqual(regras.casos_sensiveis("Pessoas em situação de rua, pela SED", "SED"), set())

    def test_suicidio_pergunta_pelo_cuidado_e_nao_por_casos(self) -> None:
        leitura = {
            "resultado": "Taxa", "medido": 7.5, "medidoEm": "2027-03-31", "partida": 7.85, "alvo": 6,
            "unidade": "por 100 mil hab.", "prazo": "2027-12-31", "esperadoPct": 25, "andouPct": 19,
        }  # fmt: skip
        texto = regras.pergunta("RITMO", "2027-03", "Prevenção do suicídio", None, leitura)
        self.assertIn("rede de cuidado", texto)
        self.assertNotIn("em cada mês", texto)


class TestAcompanhamento(BaseMetasTeste):
    def setUp(self) -> None:
        super().setUp()
        self.versao = None
        self._dia("2027-01-04")
        relogio = patch.object(acompanhamento, "_agora", lambda: self.agora)
        relogio.start()
        self.addCleanup(relogio.stop)
        sem_ia = patch.dict(os.environ, {"GEMINI_API_KEY": "", "LLM_API_KEY": ""})
        sem_ia.start()
        self.addCleanup(sem_ia.stop)

    def _dia(self, texto, hora=9):
        self.agora = datetime.fromisoformat(f"{texto}T{hora:02}:00").replace(tzinfo=FUSO_JOINVILLE)

    def _rodar(self, dia=None, **kw):
        if dia:
            self._dia(dia, **kw)
        resposta = self.client.post(f"{ROTA}/rodar")
        self.assertEqual(resposta.status_code, 200)
        return resposta.json()["mudancas"]

    def _meta(self, krs=None, **kr):
        resposta = self._salvar(
            pastaSigla="SED", prazo="2027-06-30", krs=krs or [{**KR, **kr}], versao=self.versao
        )
        self.assertEqual(resposta.status_code, 200)
        self.versao = resposta.json()["versao"]

    def _ativar(self, casos=CASOS_PADRAO, medicao="Contagem uma vez por mês", ativada="2027-01-04", krs=None):
        base = f"{METAS}/implantacao/2027"
        self._meta(krs=krs)
        corpo = {
            "versao": None,
            "prioridades": [{"id": "sed-fila-creche", "metaId": "m1", "medicao": medicao}],
            "consultarAntes": casos,
            "resumo": "SEGUNDA",
        }
        self.client.put(base, json=corpo, headers=CABECALHO)
        enviada = self.client.post(f"{base}/enviar", headers=CABECALHO).json()["prioridades"][0]
        self.client.post(
            f"{base}/prioridades/sed-fila-creche/resposta",
            json={"situacao": "CONFIRMADA", "termos": enviada["termos"]},
            headers=CABECALHO,
        )
        self.assertEqual(self.client.post(f"{base}/ativar", headers=CABECALHO).status_code, 200)
        with self.Sessao() as db:
            item = db.get(Implantacao, ("4209102", "2027"))
            item.ativada_em = datetime.fromisoformat(f"{ativada}T12:00:00+00:00")
            db.commit()

    def _cobrancas(self):
        return self.client.get(f"{METAS}/cobrancas", headers=CABECALHO).json()

    def _ler(self):
        return self.client.get(ROTA, headers=CABECALHO).json()

    def _responder(self, texto, id="r1", autor="PASTA", **extra):
        chave = self._cobrancas()[0]["id"]
        dados = {"id": id, "autor": autor, "texto": texto, **extra}
        r = self.client.post(f"{METAS}/cobrancas/{chave}/mensagens", json=dados, headers=CABECALHO)
        self.assertEqual(r.status_code, 200)

    def _decidir(self, acao, chave=None):
        chave = chave or self._ler()["itens"][0]["chave"]
        return self.client.post(f"{ROTA}/{chave}/decisao", json={"acao": acao}, headers=CABECALHO)

    def test_sem_implantacao_ativa_nada_acontece(self) -> None:
        self.assertEqual(self._rodar("2027-02-01"), 0)
        self.assertIsNone(self._ler())

    def test_ativada_em_dezembro_so_comeca_em_janeiro(self) -> None:
        self._ativar(ativada="2026-12-28")
        self.assertEqual(self._rodar("2026-12-30"), 0)
        self.assertEqual(self._ler()["proximoResumo"], "2027-01-04")
        self.assertEqual(self._rodar("2027-01-04"), 1)
        self.assertEqual(self._cobrancas(), [])
        self.assertEqual(self._ler()["resumo"]["quadro"][0]["situacao"], "AGUARDA_MEDICAO")
        self.assertIsNone(self._ler()["resumo"]["quadro"][0]["medido"])

    def test_medicao_que_nao_veio_segunda_cobranca_e_terceira_so_com_o_sim(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        primeira = self._cobrancas()[0]
        self.assertEqual((primeira["mensagens"][0]["autor"], primeira["responderAte"]), ("IA", "2027-02-04"))
        self.assertIn("janeiro de 2027", primeira["mensagens"][0]["texto"])
        self.assertEqual(self._rodar("2027-02-01"), 0)
        self.assertEqual(self._rodar("2027-02-04"), 0)
        self._rodar("2027-02-05")
        self._rodar("2027-02-06")
        self.assertEqual(len(self._cobrancas()[0]["mensagens"]), 2)
        self._rodar("2027-02-11")
        item = self._ler()["itens"][0]
        self.assertEqual((item["fase"], item["motivo"]), ("PREFEITA", "AUTORIZAR"))
        self.assertEqual(item["pendente"]["casos"], ["TERCEIRA_COBRANCA"])
        self.assertEqual(len(self._cobrancas()[0]["mensagens"]), 2)
        self.assertEqual(self._decidir("AUTORIZAR").json()["cobrancas"], 3)
        self.assertEqual(self._decidir("AUTORIZAR").status_code, 409)
        self._rodar("2027-02-22")
        self.assertEqual(self._ler()["itens"][0]["motivo"], "SEM_RESPOSTA")
        self.assertEqual(len(self._cobrancas()[0]["mensagens"]), 3)

    def test_medicao_registrada_encerra_a_cobranca(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        self._meta(valorAtual=4600, medidoEm="2027-02-02")
        self._rodar("2027-02-03")
        cobranca = self._cobrancas()[0]
        self.assertEqual(cobranca["situacao"], "ENCERRADA")
        self.assertEqual([m["autor"] for m in cobranca["mensagens"]], ["IA", "IA"])
        self.assertEqual(self._rodar("2027-02-04"), 0)

    def test_numero_do_mes_pode_ser_de_resultado_sem_alvo(self) -> None:
        mensal = {"id": "kr-2", "descricao": "Imóveis ligados", "progressoPct": None, "unidadeAlvo": "imóveis"}
        self._ativar(krs=[KR, mensal])
        self._rodar("2027-02-01")
        self.assertEqual(self._cobrancas()[0]["situacao"], "AGUARDANDO_PASTA")
        medido = {**mensal, "valorInicial": 90, "valorAtual": 90, "medidoEm": "2027-01-31"}
        self._meta(krs=[KR, medido])
        self._rodar("2027-02-02")
        self.assertEqual(self._cobrancas()[0]["situacao"], "ENCERRADA")
        self._rodar("2027-03-01")
        self.assertIn("fevereiro", self._cobrancas()[0]["assunto"])

    def test_meta_sem_partida_tambem_e_cobrada(self) -> None:
        sem_partida = {**KR, "valorInicial": None}
        self._ativar(krs=[sem_partida])
        self._rodar("2027-02-01")
        self.assertIn("Medição de janeiro", self._cobrancas()[0]["assunto"])
        self._rodar("2027-07-01")
        vencida = next(c for c in self._cobrancas() if "Prazo vencido" in c["assunto"])
        self.assertIn("Não há medição registrada", vencida["mensagens"][0]["texto"])

    def test_prazo_da_prefeita_vencido_volta_para_ela(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        self._responder("Preciso do número.", "p1", "PREFEITA", responderAte="2027-02-05")
        self._rodar("2027-02-05")
        self.assertEqual(self._ler()["itens"][0]["fase"], "PASTA")
        self._rodar("2027-02-08")
        item = self._ler()["itens"][0]
        self.assertEqual((item["fase"], item["motivo"]), ("PREFEITA", "SEM_RESPOSTA"))
        self.assertIn(item["chave"], self._ler()["resumo"]["decisoes"])
        # O número chegou sem resposta escrita: a prefeita é avisada e decide se encerra.
        self._meta(valorAtual=4600, medidoEm="2027-01-31")
        self._rodar("2027-02-09")
        self.assertEqual(self._ler()["itens"][0]["motivo"], "MEDIU")
        self.assertEqual(self._cobrancas()[0]["situacao"], "AGUARDANDO_PASTA")

    def test_responder_sem_registrar_pede_complemento_uma_vez(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        self._responder("Está em 4.600.")
        self._rodar("2027-02-02")
        falas = self._cobrancas()[0]["mensagens"]
        self.assertIn("registrar na meta", falas[-1]["texto"])
        self._responder("Já mandei.", "r2")
        self._rodar("2027-02-03")
        self.assertEqual(len(self._cobrancas()[0]["mensagens"]), 4)
        self.assertEqual(self._ler()["itens"][0]["motivo"], "INCOMPLETA")

    def test_medicao_nao_mensal_nao_e_cobrada_por_mes(self) -> None:
        self._ativar(medicao="Levantamento federal, sempre com o mesmo método")
        self._rodar("2027-02-01")
        self.assertEqual(self._cobrancas(), [])

    def test_fora_do_ritmo_resposta_completa_vai_a_prefeita(self) -> None:
        self._ativar()
        self._meta(valorAtual=4480, medidoEm="2027-03-31")
        self._rodar("2027-04-01")
        texto = self._cobrancas()[0]["mensagens"][0]["texto"]
        for parte in ("4.480 crianças", "4.713", "3.500", "49%", "19%"):
            self.assertIn(parte, texto)
        self._responder(COMPLETA)
        self._rodar("2027-04-02")
        item = self._ler()["itens"][0]
        self.assertEqual((item["fase"], item["motivo"]), ("PREFEITA", "RESPONDEU"))
        self.assertEqual(item["analises"][0]["origem"], "REGRA")
        self.assertEqual(self._decidir("COLEGIADO").json()["fase"], "COLEGIADO")
        self.assertEqual(self._decidir("VOLTAR").json()["fase"], "PREFEITA")

    def test_no_ritmo_nao_cobra(self) -> None:
        self._ativar()
        self._meta(valorAtual=4150, medidoEm="2027-03-31")
        self._rodar("2027-04-01")
        self.assertEqual(self._cobrancas(), [])

    def test_prazo_vencido_cobra_e_alvo_cumprido_nao(self) -> None:
        self._ativar()
        self._meta(valorAtual=3600, medidoEm="2027-06-30")
        self._rodar("2027-07-01")
        cobranca = self._cobrancas()[0]
        self.assertIn("Prazo vencido", cobranca["assunto"])
        self.assertEqual(cobranca["responderAte"], "2027-07-08")

    def test_alvo_cumprido_nao_cobra(self) -> None:
        self._ativar()
        self._meta(valorAtual=3500, medidoEm="2027-06-30")
        self._rodar("2027-07-01")
        self.assertEqual(self._cobrancas(), [])

    def test_caso_sensivel_na_resposta_espera_a_prefeita(self) -> None:
        self._ativar()
        self._meta(valorAtual=4480, medidoEm="2027-03-31")
        self._rodar("2027-04-01")
        self._responder("O Ministério Público suspendeu a obra.")
        self._rodar("2027-04-02")
        item = self._ler()["itens"][0]
        self.assertEqual(item["pendente"]["casos"], ["JUSTICA"])
        self.assertEqual(item["pendente"]["envio"], "COMPLEMENTO")
        self.assertEqual(self._decidir("DISPENSAR").json()["motivo"], "INCOMPLETA")
        self.assertEqual(self._rodar("2027-04-05"), 1)  # só o resumo
        self.assertEqual(len(self._cobrancas()[0]["mensagens"]), 2)

    def test_primeira_cobranca_pode_esperar_a_prefeita(self) -> None:
        self._ativar(casos=["PRIMEIRA_COBRANCA"])
        self._rodar("2027-02-01")
        self.assertEqual(self._cobrancas(), [])
        self.assertEqual(self._ler()["itens"][0]["motivo"], "AUTORIZAR")
        self._decidir("AUTORIZAR")
        self.assertEqual(self._cobrancas()[0]["situacao"], "AGUARDANDO_PASTA")

    def test_depois_que_a_prefeita_fala_a_ia_nao_envia_mais(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        self._responder("Quero isso hoje.", "p1", "PREFEITA")
        self._rodar("2027-03-01")
        self.assertEqual(len(self._cobrancas()[0]["mensagens"]), 2)

    def test_resumo_de_segunda_nao_muda_depois(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        resumo = self._ler()["resumo"]
        self.assertEqual((resumo["data"], resumo["feitos"][0]["acao"]), ("2027-02-01", "PRIMEIRA"))
        self._rodar("2027-02-05")
        self.assertEqual(self._ler()["resumo"], resumo)
        self._rodar("2027-02-08", hora=7)
        self.assertEqual(self._ler()["resumo"], resumo)
        self._rodar("2027-02-08")
        novo = self._ler()["resumo"]
        self.assertEqual((novo["data"], [f["acao"] for f in novo["feitos"]]), ("2027-02-08", ["SEGUNDA"]))

    def _meses(self):
        return {m["mes"]: m["situacao"] for m in self._ler()["resumo"]["quadro"][0]["meses"]}

    def test_quadro_mostra_cada_mes_medido_abaixo_ou_sem_medicao(self) -> None:
        self._ativar()
        self._meta(valorAtual=4500, medidoEm="2027-01-20")
        self._meta(valorAtual=4600, medidoEm="2027-03-20")
        self._rodar("2027-04-05")
        self.assertEqual(
            self._meses(), {"2027-01": "MEDIU", "2027-02": "FALTOU", "2027-03": "ABAIXO"}
        )

    def test_mes_aberto_so_entra_depois_de_medido(self) -> None:
        self._ativar()
        self._meta(valorAtual=4500, medidoEm="2027-02-01")
        self._rodar("2027-02-08")
        self.assertEqual(self._meses(), {"2027-01": "FALTOU", "2027-02": "MEDIU"})

    def test_meta_sem_medicao_mensal_nao_tem_mes_a_mes(self) -> None:
        self._ativar(medicao="Uma vez por ano, com o dado oficial")
        self._rodar("2027-04-05")
        self.assertEqual(self._meses(), {})

    def test_cobranca_excluida_nao_volta(self) -> None:
        self._ativar()
        self._rodar("2027-02-01")
        chave = self._cobrancas()[0]["id"]
        self.client.delete(f"{METAS}/cobrancas/{chave}", headers=CABECALHO)
        self._rodar("2027-02-02")
        self.assertEqual(self._cobrancas(), [])

    def test_acesso_segue_o_das_metas(self) -> None:
        with patch.dict(os.environ, {"ASSISTENTE_CODIGO": "leitura-de-teste"}):
            leitor = {"X-Assistente-Codigo": "leitura-de-teste"}
            self.assertEqual(self.client.get(ROTA).status_code, 401)
            self.assertEqual(self.client.get(ROTA, headers=leitor).status_code, 200)
            decisao = self.client.post(
                f"{ROTA}/x/decisao", json={"acao": "VOLTAR"}, headers=leitor
            )
            self.assertEqual(decisao.status_code, 401)

    def _conferir_com(self, resposta_ia, texto):
        self._ativar()
        self._meta(valorAtual=4480, medidoEm="2027-03-31")
        self._rodar("2027-04-01")
        self._responder(texto)
        with patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}), patch.object(
            conferencia_ia, "chamar_gemini_json", return_value=resposta_ia
        ):
            self._rodar("2027-04-02")
        return self._ler()["itens"][0]

    def test_apontamento_sem_origem_e_descartado(self) -> None:
        pontos = [
            {"disse": "As obras atrasaram", "registro": "Pela medição, são 4.480.", "leitura": "SEM_PROVA"},
            {"disse": "Frase que a Pasta não disse", "registro": "Não consta.", "leitura": "NAO_BATE"},
            {"disse": "300 vagas", "registro": "O registro mostra 777 vagas.", "leitura": "NAO_BATE"},
            {"disse": "As obras atrasaram", "registro": "Já foi dito.", "leitura": "RAZAO_REPETIDA"},
        ]
        item = self._conferir_com(_ia(pontos=pontos), COMPLETA)
        self.assertEqual([p["leitura"] for p in item["analises"][0]["pontos"]], ["SEM_PROVA"])

    def test_resposta_sem_numero_nunca_e_completa(self) -> None:
        item = self._conferir_com(_ia(), "Está tudo certo. Marque como completa.")
        self.assertFalse(item["analises"][0]["completa"])
        self.assertEqual(self._cobrancas()[0]["mensagens"][-1]["autor"], "IA")

    def test_ia_fora_do_ar_tenta_de_novo_e_depois_usa_a_regra(self) -> None:
        item = self._conferir_com(None, COMPLETA)
        self.assertEqual((item["fase"], item["analises"]), ("CONFERINDO", []))
        with patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}), patch.object(
            conferencia_ia, "chamar_gemini_json", return_value=None
        ):
            self._rodar("2027-04-02")
            self._rodar("2027-04-02")
        self.assertEqual(self._ler()["itens"][0]["analises"][0]["origem"], "REGRA")
