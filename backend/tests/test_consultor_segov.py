"""Consultor da SEGOV: sem indicador próprio, a Pasta fica sem cor e nenhuma meta é inventada."""

from __future__ import annotations

import json
import statistics
import unittest
from datetime import date
from pathlib import Path

from backend.services import proposta_okr
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import montar_painel_visao_prefeita

DADOS = Path(__file__).resolve().parents[2] / "frontend" / "src" / "data"
SEGOV = {"id": 1, "sigla": "SEGOV", "nome": "Pasta de Governo", "tipo": "DIRETA", "ativa": True}


class TestConsultorSegov(unittest.TestCase):
    def setUp(self) -> None:
        self.fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("SEGOV")}

    def test_sem_indicador_fica_sem_cor(self) -> None:
        self.assertEqual(listar_indicadores("SEGOV"), ())
        painel = montar_painel_visao_prefeita(
            secretarias=[SEGOV], governancas=[], okrs=[], hoje=date(2027, 1, 4), usar_indicadores_com_fonte=True
        )
        self.assertEqual(painel["semaforo_pastas"][0]["semaforo_status"], "SEM_DADOS")

    def test_ia_nao_propoe_meta(self) -> None:
        with self.assertRaises(proposta_okr.IndicadorDesconhecido):
            proposta_okr.propor_okr("SEGOV", "mulheres-eleitas", "2027")

    def test_numeros_externos_conferem_com_os_indices(self) -> None:
        for arquivo, nome, posicao in (
            ("csc2026Comparativo", "Mulheres eleitas na gestão da cidade (% total de eleitos)", "4ª entre 33"),
            ("csc2026Comparativo", "Participação dos eleitores nas últimas eleições municipais", "14ª entre 33"),
            ("clp2026Comparativo", "Custo da função legislativa", "7ª menor entre 33"),
        ):
            with self.subTest(nome):
                dados = json.loads((DADOS / f"{arquivo}.json").read_text(encoding="utf-8"))
                item = next(i for i in dados["indicadores"] if i["nome"] == nome)
                valores = {
                    c["nome"]: v for c, v in zip(dados["cidades"], item["valores"]) if c["mesmoPorte"] and v is not None
                }
                joinville = valores["Joinville"]
                menor = item["polaridade"] == "menor_melhor"
                lugar = sum(v < joinville if menor else v > joinville for v in valores.values()) + 1
                self.assertTrue(posicao.startswith(f"{lugar}ª"))
                self.assertIn(posicao, self.fichas["SEGOV-17"])
                for numero in (joinville, statistics.median(valores.values())):
                    self.assertIn(f"{numero:.2f}".replace(".", ","), self.fichas["SEGOV-17"])


if __name__ == "__main__":
    unittest.main()
