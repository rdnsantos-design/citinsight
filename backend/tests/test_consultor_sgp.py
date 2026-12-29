"""Consultor da SGP: metas possíveis sem dar cor à Pasta, porque os números comparáveis são indiretos."""

from __future__ import annotations

import json
import statistics
import unittest
from datetime import date
from pathlib import Path

from backend.implantacao import listar_candidatas
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import montar_painel_visao_prefeita

COMPARATIVO_CLP = Path(__file__).resolve().parents[2] / "frontend" / "src" / "data" / "clp2026Comparativo.json"
SGP = {"id": 1, "sigla": "SGP", "nome": "Gestão de Pessoas", "tipo": "DIRETA", "ativa": True}


class TestConsultorSgp(unittest.TestCase):
    def test_segue_sem_cor_e_explica_o_motivo(self) -> None:
        painel = montar_painel_visao_prefeita(
            secretarias=[SGP], governancas=[], okrs=[], hoje=date(2027, 1, 4), usar_indicadores_com_fonte=True
        )
        self.assertEqual(painel["semaforo_pastas"][0]["semaforo_status"], "SEM_DADOS")
        for item in listar_indicadores("SGP"):
            self.assertIsNone(item["comparacao"], item["id"])
            self.assertTrue(item["sem_comparacao"], item["id"])

    def test_valores_estao_nas_fichas(self) -> None:
        fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("SGP")}
        for item in listar_indicadores("SGP"):
            for ficha, valor in [(item["ficha"], item["valor"]), *((r["ficha"], r["valor"]) for r in item["referencias"])]:
                if valor is not None:
                    with self.subTest(item["id"], valor=valor):
                        self.assertIn(f"{valor:g}".replace(".", ","), fichas[ficha])

    def test_qualificacao_confere_com_o_clp(self) -> None:
        clp = json.loads(COMPARATIVO_CLP.read_text(encoding="utf-8"))
        origem = next(i for i in clp["indicadores"] if i["nome"] == "Qualificação do servidor")
        valores = {c["nome"]: v for c, v in zip(clp["cidades"], origem["valores"]) if c["mesmoPorte"] and v is not None}
        item = next(i for i in listar_indicadores("SGP") if i["id"] == "sgp-qualificacao-servidor")
        self.assertEqual((item["valor"], item["ano"]), (round(valores["Joinville"], 2), origem["ano"]))
        self.assertEqual(sum(v > valores["Joinville"] for v in valores.values()) + 1, 20)
        self.assertIn(f"{statistics.median(valores.values()):.2f}", [str(r["valor"]) for r in item["referencias"]])
        self.assertIn("20ª entre 33", item["sem_comparacao"])

    def test_nao_muda_as_cinco_sugeridas(self) -> None:
        sugeridas = [c["pastaSigla"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertEqual(len(sugeridas), 5)
        self.assertNotIn("SGP", sugeridas)


if __name__ == "__main__":
    unittest.main()
