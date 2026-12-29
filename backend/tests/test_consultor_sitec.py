"""Números das metas da SITEC conferidos nos dados de origem (IEGM e Connected Smart Cities)."""

from __future__ import annotations

import csv
import json
import statistics
import unittest
from pathlib import Path

from backend.implantacao import listar_candidatas
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import indicadores_com_fonte

RAIZ = Path(__file__).resolve().parents[2]
JOINVILLE = "4209102"


class TestConsultorSitec(unittest.TestCase):
    def setUp(self) -> None:
        self.indicadores = {i["id"]: i for i in listar_indicadores("SITEC")}

    def test_nota_de_governanca_de_tecnologia_confere_com_o_iegm(self) -> None:
        clp = json.loads((RAIZ / "frontend/src/data/clp2026Comparativo.json").read_text(encoding="utf-8"))
        porte = {c["ibge"]: c["nome"] for c in clp["cidades"] if c["mesmoPorte"]}
        with (RAIZ / "backend/data/iegm_municipal_2023_2024.csv").open(encoding="utf-8", newline="") as arquivo:
            notas = {
                linha["codigo_ibge"]: float(linha["pct_igov_ti"].replace(",", "."))
                for linha in csv.DictReader(arquivo, delimiter=";")
                if linha["ano_ref"] == "2024" and linha["codigo_ibge"] in porte and linha["pct_igov_ti"]
            }
        joinville = notas[JOINVILLE]
        indicador = self.indicadores["sitec-governanca-ti"]
        self.assertEqual(indicador["valor"], joinville)
        posicao = 1 + sum(n > joinville for n in notas.values())
        self.assertEqual((posicao, len(notas), len(porte)), (12, 16, 33))
        self.assertIn("Só 16 das 33", indicador["sem_comparacao"])
        self.assertIn("é a 12ª", indicador["sem_comparacao"])
        mediana = statistics.median(n for c, n in notas.items() if c != JOINVILLE)
        self.assertEqual(indicador["referencias"][0]["valor"], mediana)
        niteroi = next(c for c, nome in porte.items() if nome == "Niterói")
        self.assertEqual(notas[niteroi], 0.77)
        self.assertEqual(sum(n > 0.77 for n in notas.values()), 1)

    def test_area_sem_sinal_e_5g_conferem_com_o_csc(self) -> None:
        csc = json.loads((RAIZ / "frontend/src/data/csc2026Comparativo.json").read_text(encoding="utf-8"))

        def valores(trecho: str) -> dict[str, float]:
            linha = next(i for i in csc["indicadores"] if trecho in i["nome"])
            return {c["nome"]: v for c, v in zip(csc["cidades"], linha["valores"]) if c["mesmoPorte"] and v is not None}

        area, cobertura = valores("zona branca"), valores("sinal 5G")
        indicador = self.indicadores["sitec-area-sem-sinal"]
        self.assertEqual(indicador["valor"], round(area["Joinville"], 2))
        self.assertEqual((1 + sum(v < area["Joinville"] for v in area.values()), len(area)), (26, 33))
        self.assertIn("26ª entre 33", indicador["sem_comparacao"])
        self.assertEqual(round(cobertura["Joinville"], 2), 93.78)
        self.assertEqual(1 + sum(v > cobertura["Joinville"] for v in cobertura.values()), 29)
        self.assertEqual(sum(v == 0 for v in area.values()), 11)
        for ref in indicador["referencias"][:2]:
            self.assertEqual(ref["valor"], round(area[ref["texto"].split(",")[0]], 2))

    def test_metas_da_sitec_nao_mudam_a_cor_nem_as_sugestoes_da_prefeita(self) -> None:
        self.assertEqual(indicadores_com_fonte("SITEC")[0], [])
        candidatas = listar_candidatas("2027")
        for chave in self.indicadores:
            self.assertIn(chave, candidatas)
            self.assertFalse(candidatas[chave]["sugerida"], chave)


if __name__ == "__main__":
    unittest.main()
