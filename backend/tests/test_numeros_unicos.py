"""O assistente e as telas precisam citar os mesmos números do CLP 2025 e do CSC."""

import json
from pathlib import Path
import re
import unittest

from backend.services.assistant import CONTEXTO_JOINVILLE, CONTEXTO_PASTAS

RAIZ = Path(__file__).resolve().parents[2]
CLP = json.loads((RAIZ / "backend/data/clp_2025_joinville.json").read_text("utf-8"))
TELAS_CLP = (RAIZ / "frontend/src/data/clp2025Data.ts").read_text("utf-8")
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
        self.assertIn(f"posicaoTop100: {csc['posicao_top100']},", TELAS_CSC)
        self.assertIn(f"posicao2024: {csc['posicao_2024']},", TELAS_CSC)
        self.assertIn(f"nota2024: {csc['nota_2024']},", TELAS_CSC)

    def test_textos_das_pastas_usam_os_dados_do_clp(self) -> None:
        self.assertIn("128º (nota 40,62 · Δ +10)", CONTEXTO_PASTAS["SEFAZ"]["rankings"])
        self.assertIn("241º (nota 29,51 · Δ -4)", CONTEXTO_PASTAS["SED"]["rankings"])


if __name__ == "__main__":
    unittest.main()
