"""A comparação guardada no servidor não pode mudar a resposta nem sobreviver a uma carga de dados."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend import arrecadacao, main
from backend.database import Base, get_db
from backend.models import MedicaoIndicador
from backend.services.governanca_seed import seed_secretarias
from backend.services.memoria_temporaria import MemoriaTemporaria
from backend.services.receitas_tributarias import carregar_receitas

ROTA = "/api/v1/governanca/prefeita-overview"


class TestMemoriaTemporaria(unittest.TestCase):
    def test_guarda_ate_vencer_e_devolve_copia(self) -> None:
        memoria = MemoriaTemporaria(validade_s=300)
        valores = iter([{"n": [1]}, {"n": [2]}])
        with patch("backend.services.memoria_temporaria.monotonic", return_value=0) as relogio:
            memoria.obter("a", lambda: next(valores))["n"].append(99)
            self.assertEqual(memoria.obter("a", lambda: next(valores)), {"n": [1]})
            relogio.return_value = 301
            self.assertEqual(memoria.obter("a", lambda: next(valores)), {"n": [2]})

    def test_resultado_calculado_durante_a_carga_nao_fica(self) -> None:
        memoria = MemoriaTemporaria(validade_s=300)

        def calcular() -> int:
            memoria.esquecer()
            return 1

        self.assertEqual(memoria.obter("a", calcular), 1)
        self.assertEqual(memoria.obter("a", lambda: 2), 2)


class TestOverviewComMemoria(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Sessao = sessionmaker(autoflush=False, bind=self.engine)
        with self.Sessao() as db:
            main.seed_municipios(db)
            seed_secretarias(db)

        def _get_db():
            with self.Sessao() as db:
                yield db

        main.app.dependency_overrides[get_db] = _get_db
        self.cliente = TestClient(main.app)
        self.consultas: list[str] = []
        event.listen(
            self.engine,
            "before_cursor_execute",
            lambda *a: self.consultas.append(a[2]),
        )
        main.memoria_benchmark.esquecer()

    def tearDown(self) -> None:
        main.app.dependency_overrides.clear()
        main.memoria_benchmark.esquecer()
        self.engine.dispose()

    def _abrir(self) -> dict:
        self.consultas.clear()
        resposta = self.cliente.get(ROTA)
        self.assertEqual(resposta.status_code, 200)
        return resposta.json()

    def _como_no_servidor_publicado(self):
        return patch.object(self.engine.dialect, "name", "postgresql")

    def test_mesma_resposta_com_menos_consultas(self) -> None:
        sem_memoria = self._abrir()
        with self._como_no_servidor_publicado():
            primeira = self._abrir()
            segunda = self._abrir()
        self.assertEqual(primeira, sem_memoria)
        self.assertEqual(segunda, sem_memoria)
        self.assertLessEqual(len(self.consultas), 5)
        self.assertFalse([c for c in self.consultas if "medicoes_indicadores" in c])
        self.assertEqual(len([c for c in self.consultas if "FROM secretarias" in c]), 1)

    def test_depois_da_carga_a_comparacao_e_refeita(self) -> None:
        def receita(visao: dict) -> float:
            sefaz = next(p for p in visao["semaforo_pastas"] if p["sigla"] == "SEFAZ")
            return next(
                i["valor_base"]
                for i in sefaz["indicadores"]
                if i["indicador_codigo"] == "RECEITA_ORCAMENTARIA_PER_CAPITA"
            )

        with self._como_no_servidor_publicado():
            antes = receita(self._abrir())
        with self.Sessao() as db:
            linha = (
                db.query(MedicaoIndicador)
                .filter_by(
                    codigo_ibge="4209102", indicador_codigo="RECEITA_ORCAMENTARIA_PER_CAPITA"
                )
                .order_by(MedicaoIndicador.ano_referencia.desc())
                .first()
            )
            linha.valor = antes + 100
            db.commit()
        with patch.object(main, "SessionLocal", self.Sessao):
            main._executar_pipeline_background("job-inexistente", [], 2025, 2025, 2025, 2025)
        with self._como_no_servidor_publicado():
            self.assertEqual(receita(self._abrir()), antes + 100)

    def test_arrecadacao_da_prefeita_nao_volta_ao_banco(self) -> None:
        with self.Sessao() as db:
            carregar_receitas(db)

        def abrir() -> list[dict]:
            self.consultas.clear()
            rotas = ("prefeita", "investigacoes")
            respostas = [self.cliente.get(f"/api/v1/arrecadacao/{rota}") for rota in rotas]
            self.assertEqual([r.status_code for r in respostas], [200, 200])
            return [r.json() for r in respostas]

        arrecadacao.memoria_dados.esquecer()
        self.addCleanup(arrecadacao.memoria_dados.esquecer)
        sem_memoria = abrir()
        with self._como_no_servidor_publicado():
            self.assertEqual(abrir(), sem_memoria)
            self.assertEqual(abrir(), sem_memoria)
            # Só os achados da equipe, que mudam a qualquer hora, são lidos de novo.
            self.assertEqual(len(self.consultas), 1)
            self.assertIn("arrecadacao_achados", self.consultas[0])
            with patch.object(main, "SessionLocal", self.Sessao):
                main._executar_pipeline_background("job-inexistente", [], 2025, 2025, 2025, 2025)
            abrir()
            self.assertTrue([c for c in self.consultas if "receitas_tributarias" in c])


if __name__ == "__main__":
    unittest.main()
