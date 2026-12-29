"""Dado desatualizado segue à vista, mas não origina proposta, meta, prioridade nem cobrança."""

from __future__ import annotations

from datetime import date, datetime
import json
from pathlib import Path
from unittest.mock import patch

from backend import acompanhamento
from backend.implantacao import CASOS_PADRAO, listar_candidatas
from backend.models import CobrancaIA, Implantacao, Okr, OkrDetalhe, Secretaria, utc_now
from backend.services.assistant import _montar_system_prompt
from backend.services.dados_desatualizados import ITENS, dado_congelado
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import FUSO_JOINVILLE, montar_painel_visao_prefeita
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

RISCO = "seprot-populacao-alto-risco"
KR = {
    "id": "kr-1",
    "descricao": "População em risco",
    "progressoPct": None,
    "valorInicial": 15.71,
    "valorAlvo": 14,
    "unidadeAlvo": "%",
}
SEPROT = {"id": 1, "sigla": "SEPROT", "nome": "Proteção Civil", "tipo": "DIRETA", "ativa": True}


def _painel(okrs=()):
    pasta = montar_painel_visao_prefeita(
        secretarias=[SEPROT],
        governancas=[],
        okrs=list(okrs),
        hoje=date(2027, 7, 1),
        usar_indicadores_com_fonte=True,
    )
    return pasta["semaforo_pastas"][0], pasta


class TestLista(BaseMetasTeste):
    def test_situacao_de_rua_nao_esta_congelada(self) -> None:
        self.assertIsNone(dado_congelado("sas-situacao-de-rua", "ips-familias_situacao_rua"))
        rua = next(i for i in ITENS if i["id"] == "situacao-de-rua")
        self.assertEqual(rua["situacao"], "SUBSTITUIDO")

    def test_todo_congelado_tem_prioridade_e_explicacao(self) -> None:
        candidatas = listar_candidatas("2027")
        congelados = [i for i in ITENS if i["situacao"] == "CONGELADO"]
        self.assertEqual(len(congelados), 6)
        for item in congelados:
            self.assertTrue(item["motivo"] and item["comoResolver"] and item["ano"])
            ligadas = [candidatas[c] for c in item["chaves"] if c in candidatas]
            self.assertEqual([(c["pastaSigla"], c["congelado"]) for c in ligadas], [(item["pasta"], True)])
            # O número da lista é o mesmo que as telas mostram.
            self.assertEqual(ligadas[0]["nota"]["medido"], round(item["valor"], 2 if item["valor"] < 10 else 1))

    def test_indicador_ligado_a_dado_congelado_tambem_congela(self) -> None:
        pasta = Path(__file__).resolve().parents[2] / "docs" / "knowledge" / "indicadores"
        for arquivo in pasta.glob("*.json"):
            for indicador in listar_indicadores(arquivo.stem.upper()):
                if dado_congelado(*indicador.get("arvore", [])):
                    self.assertIsNotNone(dado_congelado(indicador["id"]), indicador["id"])

    def test_ia_recebe_o_aviso(self) -> None:
        texto = _montar_system_prompt("SEPROT")
        self.assertIn("População em área de alto risco", texto)
        self.assertNotIn("População em situação de rua (Pasta", texto)


class TestSemaforo(BaseMetasTeste):
    def test_nao_define_cor_nem_vira_cobranca(self) -> None:
        pasta, painel = _painel()
        self.assertEqual(pasta["semaforo_status"], "SEM_DADOS")
        self.assertEqual(pasta["total_indicadores_abaixo_alvo"], 0)
        self.assertEqual(painel["top_5_cobrancas"], [])
        indicador = pasta["indicadores"][0]
        self.assertEqual((indicador["valor_base"], indicador["desatualizado"]), (15.71, True))
        self.assertEqual(len(pasta["semaforo_motivos"]), 1)
        self.assertIn("dado de 2022", pasta["semaforo_motivos"][0])

    def test_meta_congelada_nao_vence(self) -> None:
        okr = {
            "id": 1, "titulo": "Reduzir risco", "secretaria_id": 1, "status": "EM_ANDAMENTO",
            "prazo": "2027-06-30",
        }  # fmt: skip
        self.assertEqual(_painel([okr])[0]["semaforo_status"], "AMARELO")
        pasta, _ = _painel([{**okr, "congelada": True}])
        self.assertEqual((pasta["semaforo_status"], pasta["total_metas_vencidas"]), ("SEM_DADOS", 0))
        self.assertEqual(pasta["total_okrs"], 1)


class TestAcoes(BaseMetasTeste):
    def _gravar_antiga(self) -> None:
        """Meta e implantação gravadas antes de o dado ser congelado."""
        with self.Sessao() as db:
            okr = Okr(titulo="Reduzir risco", ciclo_referencia="2027", status="EM_ANDAMENTO")
            okr.secretaria = db.query(Secretaria).filter_by(sigla="SEPROT").one()
            okr.detalhe = OkrDetalhe(
                chave="antiga",
                versao=1,
                conteudo={
                    "objetivo": "Reduzir risco", "prazo": "2027-06-30", "krs": [KR],
                    "indicadorEstrategicoId": RISCO,
                },
            )  # fmt: skip
            db.add(okr)
            prioridade = {
                "id": RISCO, "metaId": "antiga", "medicao": "Todo mês", "enviados": None,
                "enviadaEm": None, "resposta": None,
            }  # fmt: skip
            db.add(
                Implantacao(
                    ciclo="2027",
                    versao=1,
                    conteudo={
                        "prioridades": [prioridade],
                        "consultarAntes": CASOS_PADRAO,
                        "resumo": "SEGUNDA",
                    },
                    ativada_em=utc_now(),
                )
            )
            db.commit()

    def test_ia_nao_propoe(self) -> None:
        corpo = {"pastaSigla": "SEPROT", "indicadorId": RISCO, "cicloReferencia": "2027"}
        with patch("backend.services.proposta_okr._chamar_ia") as chamada:
            resposta = self.client.post("/api/v1/metas/proposta", json=corpo, headers=CABECALHO)
        self.assertEqual(resposta.status_code, 409)
        self.assertIn("2022", resposta.json()["detail"])
        chamada.assert_not_called()

    def test_meta_nova_e_edicao_sao_recusadas_mas_excluir_nao(self) -> None:
        for chave in (RISCO, "ips-areas_verdes_urbanas"):
            self.assertEqual(self._salvar(indicadorEstrategicoId=chave).status_code, 409)
        self.assertEqual(self._listar_com_codigo(), [])
        self._gravar_antiga()
        # Trocar o vínculo não destrava a meta.
        self.assertEqual(self._salvar("antiga", versao=1).status_code, 409)
        excluir = self.client.delete("/api/v1/metas/antiga?versao=1", headers=CABECALHO)
        self.assertEqual(excluir.status_code, 200)

    def _listar_com_codigo(self):
        return self.client.get("/api/v1/metas", headers=CABECALHO).json()["metas"]

    def test_indicador_operacional_e_cobranca_sao_recusados(self) -> None:
        operacional = {
            "indicadorEstrategicoId": "csc-csc_soc_pop_risco_ameacas_naturais",
            "indicadorEstrategicoNome": "Risco", "indiceOrigem": "CSC 2026", "pastaSigla": "SEPROT",
            "nome": "Vistorias", "unidade": "un", "periodicidade": "Mensal",
        }  # fmt: skip
        rota = "/api/v1/metas/operacionais/op1"
        resposta = self.client.put(rota, json=operacional, headers=CABECALHO)
        self.assertEqual(resposta.status_code, 409)
        self._gravar_antiga()
        cobranca = {"pastaSigla": "SEPROT", "assunto": "Risco", "texto": "Como está?"}
        rota = "/api/v1/metas/cobrancas/c1"
        ligada = self.client.put(rota, json={**cobranca, "metaId": "antiga"}, headers=CABECALHO)
        self.assertEqual(ligada.status_code, 409)
        # A prefeita segue livre para perguntar sobre o assunto.
        self.assertEqual(self.client.put(rota, json=cobranca, headers=CABECALHO).status_code, 200)

    def test_prioridade_nova_e_recusada(self) -> None:
        corpo = {
            "versao": None, "prioridades": [{"id": RISCO, "metaId": None, "medicao": None}],
            "consultarAntes": CASOS_PADRAO, "resumo": "SEGUNDA",
        }  # fmt: skip
        rota = "/api/v1/metas/implantacao/2027"
        self.assertEqual(self.client.put(rota, json=corpo, headers=CABECALHO).status_code, 409)

    def test_prioridade_antiga_para_sem_envio_nem_cobranca(self) -> None:
        self._gravar_antiga()
        rota = "/api/v1/metas/implantacao/2027"
        enviada = self.client.post(f"{rota}/enviar", headers=CABECALHO).json()["prioridades"][0]
        self.assertEqual((enviada["situacao"], enviada["enviadaEm"]), ("CONGELADA", None))
        agora = datetime(2027, 7, 5, 9, tzinfo=FUSO_JOINVILLE)
        with self.Sessao() as db:
            acompanhamento.executar(db, "4209102", agora)
            self.assertEqual(db.query(CobrancaIA).count(), 0)
            implantacao = db.get(Implantacao, ("4209102", "2027"))
            resumo = acompanhamento._ultimo_resumo(db, implantacao)
            self.assertEqual(resumo.conteudo["quadro"][0]["situacao"], "CONGELADA")


class TestComparativoCsc(BaseMetasTeste):
    def test_situacao_de_rua_usa_2025(self) -> None:
        caminho = Path(__file__).resolve().parents[2] / "frontend/src/data/csc2026Comparativo.json"
        dados = json.loads(caminho.read_text(encoding="utf-8"))
        rua = [i for i in dados["indicadores"] if "situação de rua" in i["nome"]]
        self.assertEqual([i["ano"] for i in rua], ["2025"])
        posicao = [c["ibge"] for c in dados["cidades"]].index("4209102")
        self.assertEqual(rua[0]["valores"][posicao], listar_indicadores("SAS")[0]["valor"])
