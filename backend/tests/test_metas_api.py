"""Testes das metas compartilhadas: leitura com código de acesso e edição pela equipe central."""

from __future__ import annotations

import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.database import Base, get_db
from backend.main import app
from backend.models import Okr, OkrDetalhe, OkrKeyResult, Secretaria
from backend.services.governanca_seed import seed_secretarias

CODIGO = "codigo-de-teste-123"
CABECALHO = {"X-Metas-Codigo": CODIGO}


def _meta(**extra):
    return {
        "pastaSigla": "SES",
        "objetivo": "Reduzir a fila de consultas",
        "cicloReferencia": "2027",
        "krs": [{"id": "kr-1", "descricao": "Fila abaixo de 30 dias", "progressoPct": 0}],
        **extra,
    }


class BaseMetasTeste(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(bind=self.engine)
        self.Sessao = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        with self.Sessao() as db:
            seed_secretarias(db)

        def _get_db():
            with self.Sessao() as sessao:
                yield sessao

        app.dependency_overrides[get_db] = _get_db
        self.ambiente = patch.dict(os.environ, {"METAS_CODIGO": CODIGO, "EXIGIR_CODIGOS": "sim"})
        self.ambiente.start()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        self.ambiente.stop()
        app.dependency_overrides.clear()
        self.engine.dispose()

    def _salvar(self, chave="m1", headers=CABECALHO, **extra):
        return self.client.put(f"/api/v1/metas/{chave}", json=_meta(**extra), headers=headers)

    def _listar(self):
        return self.client.get("/api/v1/metas").json()["metas"]


class TestMetasApi(BaseMetasTeste):
    def test_leitura_exige_codigo_e_esconde_o_texto_das_metas(self) -> None:
        self._salvar()
        leitor = {"X-Assistente-Codigo": "leitura-de-teste"}
        rotas = ("/api/v1/metas", "/api/v1/okrs")
        visao = "/api/v1/governanca/prefeita-overview"
        with patch.dict(os.environ, {"ASSISTENTE_CODIGO": "leitura-de-teste"}):
            for headers in ({}, {"X-Assistente-Codigo": "errado"}, {"X-Metas-Codigo": "errado"}):
                for rota in rotas:
                    resposta = self.client.get(rota, headers=headers)
                    self.assertEqual(resposta.status_code, 401, rota)
                fechada = self.client.get(visao, headers=headers)
                self.assertNotIn("fila de consultas", fechada.text)
                self.assertTrue(fechada.json()["metas_ocultas"])
                self.assertEqual(fechada.json()["resumo_executivo"]["total_okrs"], 1)
            for headers in (leitor, CABECALHO):
                for rota in (*rotas, visao):
                    self.assertIn(
                        "fila de consultas", self.client.get(rota, headers=headers).text, rota
                    )
            # O código de leitura não permite editar.
            self.assertEqual(self._salvar("m2", headers=leitor).status_code, 401)

    def test_publicado_sem_codigo_configurado_nao_abre_a_leitura(self) -> None:
        with (
            patch.dict(os.environ, {"ASSISTENTE_CODIGO": ""}),
            patch("backend.acesso.DATABASE_URL", "postgresql+psycopg://servidor/citinsight"),
        ):
            self.assertEqual(self.client.get("/api/v1/metas").status_code, 401)

    def test_interruptor_desligado_libera_ler_e_editar_sem_codigo(self) -> None:
        with (
            patch.dict(os.environ, {"EXIGIR_CODIGOS": "", "ASSISTENTE_CODIGO": "leitura-de-teste"}),
            patch("backend.acesso.DATABASE_URL", "postgresql+psycopg://servidor/citinsight"),
        ):
            self.assertEqual(self._salvar(headers={}).status_code, 200)
            corpo = self.client.get("/api/v1/metas").json()
            self.assertTrue(corpo["edicao_livre"])
            self.assertEqual(len(corpo["metas"]), 1)
            visao = self.client.get("/api/v1/governanca/prefeita-overview")
            self.assertIn("fila de consultas", visao.text)

    def test_leitura_local_livre_e_vazia_sem_metas(self) -> None:
        corpo = self.client.get("/api/v1/metas").json()
        self.assertEqual(
            corpo,
            {"edicao_disponivel": True, "edicao_livre": False, "metas": [], "operacionais": []},
        )

    def test_edicao_exige_o_codigo_certo(self) -> None:
        for headers in ({}, {"X-Metas-Codigo": "errado"}, {"X-Metas-Codigo": "c%C3%B3digo"}):
            self.assertEqual(self._salvar(headers=headers).status_code, 401)
            self.assertEqual(
                self.client.delete("/api/v1/metas/m1?versao=1", headers=headers).status_code, 401
            )
            self.assertEqual(
                self.client.get("/api/v1/metas/acesso", headers=headers).status_code, 401
            )
        self.assertEqual(self._listar(), [])
        self.assertEqual(
            self.client.get("/api/v1/metas/acesso", headers=CABECALHO).status_code, 200
        )

    def test_sem_codigo_ou_com_codigo_curto_a_edicao_fica_desativada(self) -> None:
        for valor in ("", "curto"):
            with patch.dict(os.environ, {"METAS_CODIGO": valor}):
                resposta = self._salvar(headers={"X-Metas-Codigo": valor})
                self.assertEqual(resposta.status_code, 503)
                self.assertFalse(self.client.get("/api/v1/metas").json()["edicao_disponivel"])

    def test_token_do_etl_nao_edita_metas(self) -> None:
        with patch.dict(os.environ, {"ETL_ADMIN_TOKEN": "token-do-etl-123"}):
            resposta = self._salvar(headers={"X-ETL-Token": "token-do-etl-123"})
        self.assertEqual(resposta.status_code, 401)

    def test_meta_salva_aparece_igual_em_todas_as_consultas(self) -> None:
        self.assertEqual(self._salvar().status_code, 200)
        meta = self._listar()[0]
        self.assertEqual((meta["id"], meta["versao"], meta["pastaSigla"]), ("m1", 1, "SES"))
        self.assertNotIn("scoreAlavancagem", meta)
        visao = self.client.get("/api/v1/governanca/prefeita-overview").json()
        self.assertEqual(visao["resumo_executivo"]["total_okrs"], 1)
        ses = next(p for p in visao["semaforo_pastas"] if p["sigla"] == "SES")
        self.assertEqual(ses["total_okrs"], 1)
        matriz = self.client.get("/api/v1/okrs/matriz").json()["totais"]
        self.assertEqual((matriz["total_okrs"], matriz["total_key_results"]), (1, 1))

    def test_codigo_com_acento_chega_codificado(self) -> None:
        with patch.dict(os.environ, {"METAS_CODIGO": "código-com-acento"}):
            resposta = self._salvar(headers={"X-Metas-Codigo": "c%C3%B3digo-com-acento"})
        self.assertEqual(resposta.status_code, 200)

    def test_textos_longos_sao_preservados(self) -> None:
        longo = "x" * 900
        krs = [{"id": "kr-1", "descricao": longo, "progressoPct": 10}]
        self.assertEqual(self._salvar(objetivo=longo, krs=krs).status_code, 200)
        meta = self._listar()[0]
        self.assertEqual((meta["objetivo"], meta["krs"][0]["descricao"]), (longo, longo))
        with self.Sessao() as db:
            self.assertEqual(len(db.query(Okr).one().titulo), 200)
            self.assertEqual(len(db.query(OkrKeyResult).one().titulo), 200)

    def test_responsavel_prazo_e_valor_alvo_sao_gravados(self) -> None:
        kr = {"id": "kr-1", "descricao": "Fila", "progressoPct": 0}
        krs = [{**kr, "valorAlvo": 30.5, "unidadeAlvo": "dias"}, {**kr, "id": "kr-2", "valorAlvo": None}]
        resposta = self._salvar(responsavel=" Ana ", prazo="2027-03-31", krs=krs)
        self.assertEqual(resposta.status_code, 200)
        meta = self._listar()[0]
        self.assertEqual((meta["responsavel"], meta["prazo"]), ("Ana", "2027-03-31"))
        self.assertEqual((meta["krs"][0]["valorAlvo"], meta["krs"][0]["unidadeAlvo"]), (30.5, "dias"))
        self.assertIsNone(meta["krs"][1]["valorAlvo"])
        self._salvar(versao=1, responsavel=None, prazo=None)
        self.assertEqual((self._listar()[0]["responsavel"], self._listar()[0]["prazo"]), (None, None))

    def test_meta_sem_os_campos_novos_continua_sem_eles(self) -> None:
        self._salvar()
        meta = self._listar()[0]
        for campo in ("responsavel", "prazo"):
            self.assertNotIn(campo, meta)
        self.assertNotIn("valorAlvo", meta["krs"][0])

    def test_edicao_com_versao_antiga_nao_sobrescreve(self) -> None:
        self._salvar()
        primeira = self._salvar(versao=1, objetivo="Da pessoa A", krs=[])
        self.assertEqual(primeira.json()["versao"], 2)
        self.assertEqual(self._salvar(versao=1, objetivo="Da pessoa B").status_code, 409)
        self.assertEqual(
            self.client.delete("/api/v1/metas/m1?versao=1", headers=CABECALHO).status_code, 409
        )
        self.assertEqual(self._listar()[0]["objetivo"], "Da pessoa A")
        with self.Sessao() as db:
            self.assertEqual(db.query(OkrKeyResult).count(), 0)

    def test_repetir_a_criacao_nao_duplica(self) -> None:
        self._salvar()
        self.assertEqual(self._salvar().status_code, 409)
        self.assertEqual(len(self._listar()), 1)

    def test_exclusao_remove_todas_as_partes(self) -> None:
        self._salvar()
        resposta = self.client.delete("/api/v1/metas/m1?versao=1", headers=CABECALHO)
        self.assertEqual(resposta.status_code, 200)
        with self.Sessao() as db:
            for tabela in (Okr, OkrKeyResult, OkrDetalhe):
                self.assertEqual(db.query(tabela).count(), 0)
        self.assertEqual(self._salvar(versao=1).status_code, 404)

    def test_dados_invalidos_sao_recusados(self) -> None:
        casos = [
            {"pastaSigla": "NAOEXISTE"},
            {"objetivo": "   "},
            {"congressLink": {"congressUrl": "javascript:alert(1)"}},
            {"krs": [{"id": "kr-1", "descricao": "a", "progressoPct": 101}]},
            {"krs": [{"id": "kr-1", "descricao": "a", "progressoPct": 0, "valorAlvo": "trinta"}]},
            {"prazo": "31/03/2027"},
            {"prazo": "2027-02-30"},
            {"responsavel": "x" * 161},
        ]
        for caso in casos:
            self.assertEqual(self._salvar(**caso).status_code, 422, caso)
        self.assertEqual(self._listar(), [])

    def test_meta_criada_fora_da_rota_aparece_sem_progresso_inventado(self) -> None:
        with self.Sessao() as db:
            pasta = db.query(Secretaria).filter_by(sigla="SED").one()
            db.add(
                Okr(
                    titulo="Meta antiga",
                    secretaria=pasta,
                    ciclo_referencia="2026",
                    key_results=[OkrKeyResult(titulo="KR sem alvo")],
                )
            )
            db.commit()
        meta = self._listar()[0]
        self.assertIsNone(meta["versao"])
        self.assertIsNone(meta["krs"][0]["progressoPct"])


if __name__ == "__main__":
    unittest.main()
