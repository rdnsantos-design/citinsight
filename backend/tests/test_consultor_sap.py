"""Consultor da SAP: metas possíveis sem dar cor à Pasta, com os números de licitação conferidos no arquivo."""

from __future__ import annotations

import json
import statistics
import unittest
from datetime import date
from pathlib import Path

from backend.implantacao import listar_candidatas
from backend.scripts.gerar_licitacoes_sap import SAIDA, ler_lista
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores
from backend.services.visao_prefeita import montar_painel_visao_prefeita

RAIZ = Path(__file__).resolve().parents[2]
SAP = {"id": 1, "sigla": "SAP", "nome": "Pasta de Administração e Planejamento", "tipo": "DIRETA", "ativa": True}


def _br(valor: float) -> str:
    return f"{valor:g}".replace(".", ",")


class TestConsultorSap(unittest.TestCase):
    def setUp(self) -> None:
        self.fichas = {f.id: " ".join(corpo for _, corpo in f.secoes) for f in carregar_fichas("SAP")}
        self.indicadores = {i["id"]: i for i in listar_indicadores("SAP")}
        self.anos = json.loads(SAIDA.read_text(encoding="utf-8"))["anos"]

    def test_segue_sem_cor_e_explica_o_motivo(self) -> None:
        painel = montar_painel_visao_prefeita(
            secretarias=[SAP], governancas=[], okrs=[], hoje=date(2027, 1, 4), usar_indicadores_com_fonte=True
        )
        self.assertEqual(painel["semaforo_pastas"][0]["semaforo_status"], "SEM_DADOS")
        for item in self.indicadores.values():
            self.assertIsNone(item["comparacao"], item["id"])
            self.assertTrue(item["sem_comparacao"], item["id"])

    def test_valores_estao_nas_fichas(self) -> None:
        for item in self.indicadores.values():
            for ficha, valor in [(item["ficha"], item["valor"]), *((r["ficha"], r["valor"]) for r in item["referencias"])]:
                if valor is not None:
                    with self.subTest(item["id"], valor=valor):
                        self.assertIn(_br(valor), self.fichas[ficha])

    def test_licitacoes_conferem_com_o_arquivo(self) -> None:
        tempo = self.indicadores["sap-tempo-pregao"]
        falhas = self.indicadores["sap-pregoes-sem-vencedor"]
        self.assertEqual(tempo["valor"], self.anos["2025"]["tempo"]["mediana_dias"])
        self.assertEqual(falhas["valor"], self.anos["2025"]["sem_vencedor_pct"])
        for ano in ("2023", "2024", "2025", "2026"):
            with self.subTest(ano):
                self.assertIn(f"{self.anos[ano]['tempo']['mediana_dias']:g}", self.fichas["SAP-02"])
                self.assertIn(_br(self.anos[ano]["sem_vencedor_pct"]) + "%", self.fichas["SAP-03"])
        for ano in ("2024", "2025"):
            medida = self.anos[ano]["tempo"]
            self.assertIn(f"{medida['acima_de_90_dias']} de {medida['medidos']}", self.fichas["SAP-02"])
        fechado = self.anos["2025"]
        self.assertIn(f"{fechado['sem_vencedor']} de {fechado['sem_vencedor'] + fechado['homologados']}", self.fichas["SAP-03"])

    def test_compras_entre_cidades_conferem_com_o_arquivo(self) -> None:
        dados = json.loads((RAIZ / "backend/data/compras_entre_cidades.json").read_text(encoding="utf-8"))
        for lista, posicao, meio in ((dados["tempo"], "11º de 17", "47"), (dados["tempo_mesmo_sistema"], "8º lugar", "52")):
            joinville = next(c for c in lista if c["codigo_ibge"] == "4209102")
            outras = [c["mediana_dias"] for c in lista if c is not joinville]
            self.assertTrue(posicao.startswith(f"{sum(v < joinville['mediana_dias'] for v in outras) + 1}º"))
            self.assertEqual(f"{statistics.median(outras):.0f}", meio)
            for texto in (posicao, f"{joinville['mediana_dias']:g} dias", meio):
                self.assertIn(texto, self.fichas["SAP-69"])
        razoes = [r["joinville"] / r["mediana_das_outras"] for r in dados["remedios"]]
        contagem = (len(razoes), sum(r < 0.97 for r in razoes), sum(0.97 <= r <= 1.03 for r in razoes), sum(r > 1.03 for r in razoes))
        self.assertEqual(contagem, (83, 55, 11, 17))
        self.assertAlmostEqual(statistics.median(razoes), 0.9, places=2)
        self.assertTrue(all(r["cidades_comparadas"] >= 4 for r in dados["remedios"]))
        gliclazida = next(r for r in dados["remedios"] if r["remedio"].startswith("Gliclazida"))
        excesso = (gliclazida["joinville"] - gliclazida["mediana_das_outras"]) * gliclazida["quantidade_do_edital"]
        self.assertEqual(round(excesso / 1000), 284)
        self.assertIn("R$ 284 mil", self.fichas["SAP-70"])

    def test_nota_de_planejamento_confere_com_o_iegm(self) -> None:
        plano = json.loads((RAIZ / "backend/data/iegm_municipal.json").read_text(encoding="utf-8"))["joinville"]
        item = self.indicadores["sap-nota-planejamento"]
        self.assertEqual(item["valor"], plano["2024"]["i-Plan"]["nota"])
        self.assertEqual(plano["2024"]["i-Plan"]["porte"], {"posicao": 6, "total": 16})
        self.assertIn(_br(plano["2023"]["i-Plan"]["nota"]), self.fichas["SAP-08"])

    def test_custo_administrativo_confere_com_o_clp(self) -> None:
        clp = json.loads((RAIZ / "frontend/src/data/clp2026Comparativo.json").read_text(encoding="utf-8"))
        item = next(i for i in clp["indicadores"] if i["nome"] == "Custo da função administrativa")
        valores = {c["nome"]: v for c, v in zip(clp["cidades"], item["valores"]) if c["mesmoPorte"] and v is not None}
        self.assertEqual((sum(v < valores["Joinville"] for v in valores.values()) + 1, len(valores)), (2, 33))
        for numero in (valores["Joinville"], statistics.median(valores.values()), valores["Natal"]):
            self.assertIn(f"{numero:.2f}".replace(".", ","), self.fichas["SAP-09"])

    def test_nao_muda_as_cinco_sugeridas(self) -> None:
        sugeridas = [c["pastaSigla"] for c in listar_candidatas("2027").values() if c["sugerida"]]
        self.assertEqual(len(sugeridas), 5)
        self.assertNotIn("SAP", sugeridas)

    def test_leitura_da_lista_so_pega_pregao_eletronico(self) -> None:
        bloco = (
            '<li class="editais-item"><a href="/editalpublico/consulta/cod_edital/{0}/secretaria/11">N&#xBA; Edital: {0}/2025</a>'
            "<dl><div><dt>Modalidade</dt><dd>{1}</dd></div><div><dt>Situação</dt><dd>Deserta</dd></div></dl></li>"
        )
        lista = ler_lista(bloco.format(1, "Preg&#xE3;o Eletr&#xF4;nico") + bloco.format(2, "Leil&#xE3;o"))
        self.assertEqual([(e["numero"], e["situacao"]) for e in lista], [("1/2025", "Deserta")])


if __name__ == "__main__":
    unittest.main()
