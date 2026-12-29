"""O assistente e as telas precisam citar os mesmos números do CLP 2026 e do CSC."""

import json
from pathlib import Path
import re
import unittest

from backend.scripts.gerar_iegm_municipal import gerar as gerar_iegm
from backend.services.assistant import CONTEXTO_JOINVILLE, CONTEXTO_PASTAS

RAIZ = Path(__file__).resolve().parents[2]
CLP = json.loads((RAIZ / "backend/data/clp_2026_joinville.json").read_text("utf-8"))
IEGM = json.loads((RAIZ / "backend/data/iegm_municipal.json").read_text("utf-8"))
TELAS_CLP = (RAIZ / "frontend/src/data/clp2026Data.ts").read_text("utf-8")
TELAS_CSC = (RAIZ / "frontend/src/data/csc2026Data.ts").read_text("utf-8")


class NumerosUnicosTest(unittest.TestCase):
    def test_pilares_do_clp_iguais_aos_das_telas(self) -> None:
        nas_telas = {
            nome: (float(nota), int(colocacao), int(delta))
            for nome, nota, colocacao, delta in re.findall(
                r"nome: '([^']+)',\s+dimensao:.*?nota: ([\d.]+),\s+colocacao: (\d+),\s+delta: (-?\d+)",
                TELAS_CLP,
                re.S,
            )
        }
        no_backend = {p["nome"]: (p["nota"], p["colocacao"], p["delta"]) for p in CLP["pilares"]}
        self.assertEqual(len(no_backend), 13)
        self.assertEqual(no_backend, nas_telas)

    def test_nota_geral_do_clp_igual_a_das_telas_e_coerente_com_os_pesos(self) -> None:
        geral = CLP["geral"]
        self.assertRegex(
            TELAS_CLP,
            rf"geral: \{{\s+colocacao: {geral['colocacao']},\s+nota: {geral['nota']},\s+delta: {geral['delta']},",
        )
        media = sum(p["nota"] * p["peso_pct"] for p in CLP["pilares"]) / sum(
            p["peso_pct"] for p in CLP["pilares"]
        )
        self.assertAlmostEqual(media, geral["nota"], delta=0.05)

    def test_csc_2026_com_nota_e_posicoes_iguais_as_das_telas(self) -> None:
        csc = CONTEXTO_JOINVILLE["rankings_ativos"]["csc_2026"]
        self.assertEqual(csc["nota_2026"], 55.87)
        self.assertIn("nota2026: 55.87,", TELAS_CSC)
        self.assertIn(f"posicaoTop100: {csc['posicao_nacional']},", TELAS_CSC)
        self.assertIn(f"posicao2024: {csc['posicao_nacional_2024']},", TELAS_CSC)
        self.assertIn(f"nota2024: {csc['nota_2024']},", TELAS_CSC)

    def test_posicao_entre_cidades_do_mesmo_porte_igual_a_do_comparativo(self) -> None:
        """Sem ela, a IA dizia que a posição nacional era a do porte."""
        for indice in ("csc", "clp"):
            arquivo = RAIZ / f"frontend/src/data/{indice}2026Comparativo.json"
            cidades = json.loads(arquivo.read_text("utf-8"))["cidades"]
            porte = sorted((c for c in cidades if c["mesmoPorte"]), key=lambda c: c["colocacaoGeral"])
            self.assertEqual(len(porte), 33)
            nomes = [c["nome"] for c in porte]
            ranking = CONTEXTO_JOINVILLE["rankings_ativos"][f"{indice}_2026"]
            self.assertEqual(
                ranking["posicao_entre_33_cidades_de_500_mil_a_1_milhao"], nomes.index("Joinville") + 1
            )
            self.assertEqual(ranking["posicao_nacional"], porte[nomes.index("Joinville")]["colocacaoGeral"])

    def test_textos_das_pastas_usam_os_dados_do_clp(self) -> None:
        self.assertIn("38º (nota 55,52 · subiu 90 posições desde a edição de 2025)", CONTEXTO_PASTAS["SEFAZ"]["rankings"])
        self.assertIn("254º (nota 28,88 · caiu 13 posições desde a edição de 2025)", CONTEXTO_PASTAS["SED"]["rankings"])

    def test_iegm_de_joinville_igual_ao_arquivo_oficial(self) -> None:
        self.assertEqual(IEGM, gerar_iegm())
        geral = IEGM["joinville"]["2024"]["IEGM"]
        self.assertEqual((geral["nota"], geral["faixa"]), (0.538, "C+"))
        self.assertEqual(geral["sc"], {"posicao": 41, "total": 295})
        self.assertEqual(geral["porte"], {"posicao": 6, "total": 16})
        self.assertIn("nota 0,43 (de 0 a 1), faixa C, 99º de 295 em SC", CONTEXTO_PASTAS["SITEC"]["rankings"])
        self.assertIn("nota 0,55 (de 0 a 1), faixa C+, 219º de 295 em SC", CONTEXTO_PASTAS["SES"]["rankings"])


if __name__ == "__main__":
    unittest.main()
