"""Metas, cobranças e implantação de uma cidade não aparecem nem mudam em outra."""

from __future__ import annotations

from datetime import datetime
import unittest
from unittest.mock import patch

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session

from backend import acompanhamento, cidade_gestao
from backend.database import Base
from backend.implantacao import CASOS_PADRAO
from backend.migracoes import TABELAS_COM_CIDADE, aplicar_migracoes
from backend.models import Cobranca, CobrancaIA, Implantacao, Okr, ResumoPrefeita
from backend.services.visao_prefeita import FUSO_JOINVILLE
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

JOINVILLE = "4209102"
OUTRA = "4205407"
METAS = "/api/v1/metas"
KR = {
    "id": "kr-1",
    "descricao": "Fila",
    "progressoPct": None,
    "valorInicial": 4713,
    "valorAlvo": 3500,
    "unidadeAlvo": "crianças",
}


class TestCidadeGestao(BaseMetasTeste):
    def setUp(self) -> None:
        super().setUp()
        duas = patch.object(cidade_gestao, "CIDADES_COM_GESTAO", {JOINVILLE, OUTRA})
        duas_na_rotina = patch.object(acompanhamento, "CIDADES_COM_GESTAO", {JOINVILLE, OUTRA})
        for troca in (duas, duas_na_rotina):
            troca.start()
            self.addCleanup(troca.stop)

    def _chamar(self, metodo, caminho, cidade=None, esperado=200, **extra):
        parametros = {**extra.pop("params", {}), **({"cidade_ibge": cidade} if cidade else {})}
        res = self.client.request(
            metodo, f"{METAS}{caminho}", params=parametros, headers=CABECALHO, **extra
        )
        self.assertEqual(res.status_code, esperado, res.text)
        return res.json()

    def _meta(self, chave, cidade=None, versao=None, esperado=200):
        corpo = {
            "versao": versao,
            "pastaSigla": "SED",
            "objetivo": f"Meta {chave}",
            "cicloReferencia": "2027",
            "prazo": "2027-06-30",
            "krs": [KR],
        }
        return self._chamar("PUT", f"/{chave}", cidade, esperado, json=corpo)

    def _implantar(self, meta, cidade=None):
        rota = "/implantacao/2027"
        corpo = {
            "versao": None,
            "prioridades": [{"id": "sed-fila-creche", "metaId": meta, "medicao": "Todo mês"}],
            "consultarAntes": CASOS_PADRAO,
            "resumo": "SEGUNDA",
        }
        self._chamar("PUT", rota, cidade, json=corpo)
        lida = self._chamar("POST", f"{rota}/enviar", cidade)
        resposta = {"situacao": "CONFIRMADA", "termos": lida["prioridades"][0]["termos"]}
        caminho = f"{rota}/prioridades/sed-fila-creche/resposta"
        self._chamar("POST", caminho, cidade, json=resposta)
        self._chamar("POST", f"{rota}/ativar", cidade)

    def test_sem_informar_a_cidade_vale_joinville(self) -> None:
        self._meta("m1")
        with self.Sessao() as db:
            self.assertEqual(db.query(Okr).one().cidade_ibge, JOINVILLE)
        self.assertEqual(self._chamar("GET", "", JOINVILLE), self._chamar("GET", ""))

    def test_meta_de_uma_cidade_nao_aparece_nem_muda_em_outra(self) -> None:
        self._meta("joinville")
        self._meta("outra", OUTRA)
        for cidade, chave in ((JOINVILLE, "joinville"), (OUTRA, "outra")):
            metas = self._chamar("GET", "", cidade)["metas"]
            self.assertEqual([m["id"] for m in metas], [chave])
        self._meta("outra", JOINVILLE, versao=1, esperado=404)
        self._meta("outra", JOINVILLE, esperado=409)
        self._chamar("GET", "/outra/historico", JOINVILLE, 404)
        self._chamar("DELETE", "/outra", JOINVILLE, 404, params={"versao": 1})
        self.assertEqual(len(self._chamar("GET", "", OUTRA)["metas"]), 1)

    def test_contagem_de_metas_e_por_cidade(self) -> None:
        self._meta("outra", OUTRA)
        rota = "/api/v1/okrs/matriz"
        self.assertEqual(self.client.get(rota).json()["totais"]["total_okrs"], 0)
        self.assertEqual(self.client.get("/api/v1/okrs", headers=CABECALHO).json(), [])
        self._meta("joinville")
        totais = self.client.get(rota).json()["totais"]
        self.assertEqual((totais["total_okrs"], totais["total_key_results"]), (1, 1))

    def test_indicador_do_dia_a_dia_e_por_cidade(self) -> None:
        corpo = {
            "indicadorEstrategicoId": "x",
            "indicadorEstrategicoNome": "X",
            "indiceOrigem": "",
            "pastaSigla": "SED",
            "nome": "Vagas",
            "unidade": "vagas",
            "periodicidade": "Mensal",
        }
        self._chamar("PUT", "/operacionais/op1", OUTRA, json=corpo)
        self._chamar("PUT", "/operacionais/op1", JOINVILLE, 409, json=corpo)
        self._chamar("DELETE", "/operacionais/op1", JOINVILLE)
        self.assertEqual(self._chamar("GET", "", JOINVILLE)["operacionais"], [])
        self.assertEqual(len(self._chamar("GET", "", OUTRA)["operacionais"]), 1)

    def test_cobranca_de_uma_cidade_nao_aparece_nem_muda_em_outra(self) -> None:
        corpo = {"pastaSigla": "SED", "assunto": "Fila", "texto": "Como está?"}
        self._chamar("PUT", "/cobrancas/c1", OUTRA, json=corpo)
        self.assertEqual(self._chamar("GET", "/cobrancas", JOINVILLE), [])
        fala = {"id": "f1", "autor": "PASTA", "texto": "Tudo certo"}
        self._chamar("POST", "/cobrancas/c1/mensagens", JOINVILLE, 404, json=fala)
        self._chamar("POST", "/cobrancas/c1/encerrar", JOINVILLE, 404)
        self._chamar("DELETE", "/cobrancas/c1", JOINVILLE)
        self.assertEqual(len(self._chamar("GET", "/cobrancas", OUTRA)), 1)

    def test_duas_cidades_no_mesmo_ano_com_implantacao_e_cobranca_automatica(self) -> None:
        self._meta("m-joinville")
        self._meta("m-outra", OUTRA)
        self._implantar("m-joinville")
        self._implantar("m-outra", OUTRA)
        quarta = datetime(2027, 6, 2, 9, tzinfo=FUSO_JOINVILLE)
        with patch.object(acompanhamento, "_agora", return_value=quarta):
            self.assertGreater(self._chamar("POST", "/acompanhamento/rodar")["mudancas"], 0)
            self.assertEqual(self._chamar("POST", "/acompanhamento/rodar")["mudancas"], 0)
            chaves = set()
            for cidade, meta in ((JOINVILLE, "m-joinville"), (OUTRA, "m-outra")):
                lido = self._chamar("GET", "/acompanhamento", cidade)
                self.assertTrue(lido["itens"])
                self.assertEqual({i["metaId"] for i in lido["itens"]}, {meta})
                self.assertIsNotNone(lido["resumo"])
                cobradas = {c["metaId"] for c in self._chamar("GET", "/cobrancas", cidade)}
                self.assertEqual(cobradas, {meta})
                chaves |= {i["chave"] for i in lido["itens"]}
            alheia = next(i["chave"] for i in lido["itens"])
            decisao = {"acao": "COLEGIADO"}
            caminho = f"/acompanhamento/{alheia}/decisao"
            self._chamar("POST", caminho, JOINVILLE, 404, json=decisao)
            self._chamar("POST", caminho, OUTRA, json=decisao)
        with self.Sessao() as db:
            self.assertEqual(db.query(CobrancaIA).count(), len(chaves))
            for modelo in (Implantacao, ResumoPrefeita):
                self.assertEqual({i.cidade_ibge for i in db.query(modelo)}, {JOINVILLE, OUTRA})

    def test_implantacao_nao_usa_meta_de_outra_cidade(self) -> None:
        self._meta("m-outra", OUTRA)
        corpo = {
            "prioridades": [{"id": "sed-fila-creche", "metaId": "m-outra", "medicao": "Todo mês"}],
            "consultarAntes": [],
            "resumo": "SEGUNDA",
        }
        lida = self._chamar("PUT", "/implantacao/2027", JOINVILLE, json=corpo)
        self.assertIsNone(lida["prioridades"][0]["termos"])


class TestCidadeSemGestao(BaseMetasTeste):
    def test_cidade_sem_pastas_e_recusada(self) -> None:
        for caminho in ("", "/cobrancas", "/implantacao/2027", "/acompanhamento"):
            for cidade, esperado in ((OUTRA, 404), ("abc", 422)):
                res = self.client.get(
                    f"{METAS}{caminho}", params={"cidade_ibge": cidade}, headers=CABECALHO
                )
                self.assertEqual(res.status_code, esperado, caminho)


# As tabelas como estavam no banco publicado em 29/12/2026, antes do campo de cidade.
ANTIGAS = """
DROP TABLE okrs;
DROP TABLE indicadores_operacionais_pasta;
DROP TABLE cobrancas;
DROP TABLE cobrancas_ia;
DROP TABLE implantacoes;
DROP TABLE resumos_prefeita;
CREATE TABLE okrs (id INTEGER PRIMARY KEY, titulo VARCHAR(200) NOT NULL, descricao TEXT,
  secretaria_id INTEGER NOT NULL, ciclo_referencia VARCHAR(32) NOT NULL, status VARCHAR(24) NOT NULL,
  created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL);
CREATE TABLE indicadores_operacionais_pasta (chave VARCHAR(80) PRIMARY KEY,
  pasta_sigla VARCHAR(20) NOT NULL, conteudo JSON NOT NULL, criado_em TIMESTAMP NOT NULL);
CREATE TABLE cobrancas (chave VARCHAR(80) PRIMARY KEY, pasta_sigla VARCHAR(20) NOT NULL,
  assunto VARCHAR(300) NOT NULL, meta_chave VARCHAR(80), responder_ate VARCHAR(10),
  criada_em TIMESTAMP NOT NULL, encerrada_em TIMESTAMP);
CREATE TABLE cobrancas_ia (chave VARCHAR(80) PRIMARY KEY, ciclo VARCHAR(4) NOT NULL,
  prioridade_id VARCHAR(80) NOT NULL, conteudo JSON NOT NULL);
CREATE TABLE implantacoes (ciclo VARCHAR(4) PRIMARY KEY, versao INTEGER NOT NULL,
  conteudo JSON NOT NULL, ativada_em TIMESTAMP);
CREATE TABLE resumos_prefeita (ciclo VARCHAR(4) NOT NULL, data VARCHAR(10) NOT NULL,
  conteudo JSON NOT NULL, PRIMARY KEY (ciclo, data));
INSERT INTO cobrancas (chave, pasta_sigla, assunto, criada_em)
  VALUES ('c1', 'SED', 'Fila', '2026-12-01 10:00:00');
INSERT INTO implantacoes (ciclo, versao, conteudo) VALUES ('2027', 3, '{"resumo": "SEGUNDA"}');
INSERT INTO resumos_prefeita (ciclo, data, conteudo) VALUES ('2027', '2027-01-04', '{"a": 1}');
"""


class TestMigracao(unittest.TestCase):
    def test_banco_antigo_ganha_a_cidade_sem_perder_nada(self) -> None:
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine)
        with engine.begin() as conexao:
            for comando in ANTIGAS.split(";"):
                if comando.strip():
                    conexao.execute(text(comando))
        self.assertEqual(
            aplicar_migracoes(engine), [tabela.name for tabela in TABELAS_COM_CIDADE]
        )
        self.assertEqual(aplicar_migracoes(engine), [])
        for tabela in TABELAS_COM_CIDADE:
            chave = inspect(engine).get_pk_constraint(tabela.name)["constrained_columns"]
            self.assertEqual(set(chave), set(tabela.primary_key.columns.keys()), tabela.name)
        with Session(engine) as db:
            self.assertEqual(db.query(Cobranca).one().cidade_ibge, JOINVILLE)
            antiga = db.get(Implantacao, (JOINVILLE, "2027"))
            self.assertEqual((antiga.versao, antiga.conteudo), (3, {"resumo": "SEGUNDA"}))
            self.assertEqual(db.query(ResumoPrefeita).one().conteudo, {"a": 1})
            db.add(Implantacao(cidade_ibge=OUTRA, ciclo="2027", versao=1, conteudo={}))
            db.commit()


if __name__ == "__main__":
    unittest.main()
