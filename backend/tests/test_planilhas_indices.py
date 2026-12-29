"""Testes automatizados para ingestão das planilhas oficiais IPS Brasil (2024–2026) e IEGM Brasil (2022–2025)."""

from __future__ import annotations

import json
import pathlib
import unittest

from backend.services.governanca_seed import SECRETARIAS_JOINVILLE_SEED
from backend.services.planilhas_indices import (
    CATALOGO_INDICADORES_IPS,
    DEFAULT_PLANILHAS_DIR,
    DIMENSOES_IEGM,
    _carregar_repositorio_planilhas,
    montar_ranking_ips,
    montar_resumo_iegm,
    montar_resumo_ips,
)

try:
    from fastapi.testclient import TestClient
    from backend.main import app

    HAS_FASTAPI_STACK = True
except ImportError:
    HAS_FASTAPI_STACK = False


SIGLAS_PASTAS_OFICIAIS = {item["sigla"] for item in SECRETARIAS_JOINVILLE_SEED}
SNAPSHOT_PATH = pathlib.Path(__file__).resolve().parents[2] / "frontend" / "src" / "data" / "planilhasIndicesSnapshot.json"


class TestPlanilhasIndicesService(unittest.TestCase):
    """Valida integridade dos dados oficiais, deduplicação SHA-256, Pastas e transparência do IEGM."""

    def test_deduplicacao_sha256_e_auditoria_oito_arquivos(self) -> None:
        repo = _carregar_repositorio_planilhas(str(DEFAULT_PLANILHAS_DIR))
        auditoria = repo["auditoria_arquivos"]

        ips_aud = [a for a in auditoria if a["tipo"] == "IPS_BRASIL"]
        iegm_aud = [a for a in auditoria if a["tipo"] == "IEGM_BRASIL"]

        self.assertEqual(len(ips_aud), 4)
        self.assertEqual(len(iegm_aud), 4)

        duplicados = [a for a in ips_aud if a["status"] == "duplicado_ignorado"]
        incorporados_ips = [a for a in ips_aud if a["status"] == "incorporado"]
        self.assertEqual(len(duplicados), 1)
        self.assertEqual(len(incorporados_ips), 3)
        self.assertEqual(sorted(repo["ips_edicoes"].keys()), [2024, 2025, 2026])
        self.assertEqual(sorted(repo["iegm_exercicios"].keys()), [2022, 2023, 2024, 2025])

        # Todos os arquivos IEGM foram incorporados
        self.assertTrue(all(a["status"] == "incorporado" for a in iegm_aud))

    def test_mapeamento_completo_colunas_indicadores_ips(self) -> None:
        repo = _carregar_repositorio_planilhas(str(DEFAULT_PLANILHAS_DIR))
        edicoes = repo["ips_edicoes"]

        # 53 indicadores em 2024, 57 em 2025 e 57 em 2026 — nenhuma coluna ignorada
        self.assertEqual(len(edicoes[2024]["indicadores_presentes"]), 53)
        self.assertEqual(len(edicoes[2025]["indicadores_presentes"]), 57)
        self.assertEqual(len(edicoes[2026]["indicadores_presentes"]), 57)

        for ano in (2024, 2025, 2026):
            self.assertEqual(edicoes[ano]["total_municipios"], 5570)
            self.assertEqual(edicoes[ano]["colunas_nao_mapeadas"], [])

        ativos_2026 = [m for m in CATALOGO_INDICADORES_IPS if m["ativo_2026"]]
        historicos = [m for m in CATALOGO_INDICADORES_IPS if not m["ativo_2026"]]
        self.assertEqual(len(ativos_2026), 57)
        self.assertEqual(len(historicos), 1)
        self.assertEqual(historicos[0]["codigo"], "trabalho_infantil")

    def test_todas_as_pastas_pertencem_as_24_pastas_oficiais_joinville(self) -> None:
        self.assertEqual(len(SIGLAS_PASTAS_OFICIAIS), 24)

        for item in CATALOGO_INDICADORES_IPS:
            self.assertIn(
                item["pasta_principal"],
                SIGLAS_PASTAS_OFICIAIS,
                f"Pasta principal inválida em IPS ({item['codigo']}): {item['pasta_principal']}",
            )
            for corr in item["pastas_corresponsaveis"]:
                self.assertIn(
                    corr,
                    SIGLAS_PASTAS_OFICIAIS,
                    f"Pasta corresponsável inválida em IPS ({item['codigo']}): {corr}",
                )

        for dim in DIMENSOES_IEGM:
            self.assertIn(
                dim["pasta_principal"],
                SIGLAS_PASTAS_OFICIAIS,
                f"Pasta principal inválida em IEGM ({dim['codigo']}): {dim['pasta_principal']}",
            )
            for corr in dim["pastas_corresponsaveis"]:
                self.assertIn(
                    corr,
                    SIGLAS_PASTAS_OFICIAIS,
                    f"Pasta corresponsável inválida em IEGM ({dim['codigo']}): {corr}",
                )

    def test_valores_oficiais_joinville_ips_2024_a_2026(self) -> None:
        resumo = montar_resumo_ips(ano=2026, comparar_com="Florianópolis/SC")

        self.assertEqual(resumo["ano_selecionado"], 2026)
        self.assertEqual(resumo["anos_disponiveis"], [2024, 2025, 2026])

        foco = resumo["municipio_foco"]
        self.assertEqual(foco["municipio"], "Joinville")
        self.assertEqual(foco["uf"], "SC")
        self.assertAlmostEqual(foco["ips_score"], 69.93, places=2)
        self.assertEqual(foco["rankings"]["brasil"]["posicao"], 35)
        self.assertEqual(foco["rankings"]["brasil"]["total"], 5570)
        self.assertEqual(foco["rankings"]["uf"]["posicao"], 2)
        self.assertEqual(foco["rankings"]["uf"]["total"], 295)
        self.assertEqual(foco["rankings"]["porte_500k_1m"]["posicao"], 2)
        self.assertEqual(foco["rankings"]["porte_500k_1m"]["total"], 33)

        # Série histórica exata 2024 -> 2025 -> 2026
        por_ano = {ev["ano"]: ev["ips_score"] for ev in resumo["evolucao_edicoes"]}
        self.assertAlmostEqual(por_ano[2024], 64.89, places=2)
        self.assertAlmostEqual(por_ano[2025], 67.70, places=2)
        self.assertAlmostEqual(por_ano[2026], 69.93, places=2)

        # Cidade de comparação (Florianópolis/SC)
        comp = resumo["comparacao_cidade"]
        self.assertIsNotNone(comp)
        self.assertEqual(comp["municipio"], "Florianópolis")
        self.assertAlmostEqual(comp["ips_score"], 68.72, places=2)

        # Sobreposição de indicadores ativos
        self.assertEqual(resumo["resumo_catalogo"]["total_ativos_2026"], 57)
        self.assertEqual(resumo["resumo_catalogo"]["total_sobrepostos_outros_indices"], 40)
        self.assertEqual(resumo["resumo_catalogo"]["total_exclusivos_ips"], 17)

    def test_cidade_comparacao_inexistente_dispara_lookup_error(self) -> None:
        with self.assertRaises(LookupError):
            montar_resumo_ips(ano=2026, comparar_com="Cidade Inexistente XYZ/SC")

    def test_ranking_ips_recortes(self) -> None:
        ranking_sc = montar_ranking_ips(ano=2026, uf="SC", limit=10)
        self.assertEqual(ranking_sc["total_recorte"], 295)
        self.assertEqual(len(ranking_sc["itens"]), 10)
        self.assertEqual(ranking_sc["itens"][1]["municipio"], "Joinville")
        self.assertTrue(ranking_sc["itens"][1]["eh_joinville"])

        ranking_porte = montar_ranking_ips(ano=2026, pop_min=500_000, pop_max=1_000_000, limit=50)
        self.assertEqual(ranking_porte["total_recorte"], 33)
        self.assertEqual(ranking_porte["itens"][1]["municipio"], "Joinville")

    def test_iegm_granularidade_uf_tribunal_e_transparencia_sc(self) -> None:
        iegm = montar_resumo_iegm(exercicio=2024)

        self.assertEqual(iegm["granularidade"], "UF_TRIBUNAL")
        self.assertFalse(iegm["possui_dado_municipal_joinville"])
        self.assertEqual(iegm["exercicios_disponiveis"], [2022, 2023, 2024, 2025])

        por_ex = {item["exercicio"]: item for item in iegm["sc_evolucao"]}
        self.assertFalse(por_ex[2022]["presente"])
        self.assertTrue(por_ex[2023]["presente"])
        self.assertTrue(por_ex[2024]["presente"])
        self.assertFalse(por_ex[2025]["presente"])

        # Valores oficiais SC / TCESC em 2023 e 2024
        self.assertEqual(por_ex[2023]["qtd_municipios"], 282)
        self.assertAlmostEqual(por_ex[2023]["iegm_nota"], 0.44, places=2)
        self.assertEqual(por_ex[2023]["iegm_faixa"], "C")

        self.assertEqual(por_ex[2024]["qtd_municipios"], 295)
        self.assertAlmostEqual(por_ex[2024]["iegm_nota"], 0.47, places=2)
        self.assertEqual(por_ex[2024]["iegm_faixa"], "C")

        # 7 dimensões mapeadas corretamente
        self.assertEqual(len(iegm["sc_dimensoes_2023_2024"]), 7)

        # Exercício 2025 com espaços extras no CSV foi normalizado corretamente
        ex_2025 = iegm["exercicios"]["2025"]
        self.assertEqual(ex_2025["total_tribunais"], 22)
        self.assertFalse(ex_2025["possui_sc"])

    def test_snapshot_frontend_sincronizado_com_planilhas_oficiais(self) -> None:
        self.assertTrue(SNAPSHOT_PATH.exists(), "Snapshot real planilhasIndicesSnapshot.json não encontrado.")
        snapshot = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))
        self.assertAlmostEqual(
            snapshot["ips"]["resumos_por_ano"]["2026"]["municipio_foco"]["ips_score"],
            69.93,
            places=2,
        )
        # As edições anteriores ficam em outro arquivo, para a primeira tela abrir mais leve.
        self.assertEqual(list(snapshot["ips"]["resumos_por_ano"]), ["2026"])
        historico_path = SNAPSHOT_PATH.with_name("planilhasIndicesHistorico.json")
        historico = json.loads(historico_path.read_text(encoding="utf-8"))
        for bloco in ("resumos_por_ano", "rankings_por_ano", "indicadores_pares_por_ano"):
            self.assertEqual(sorted(historico["ips"][bloco]), ["2024", "2025"])
        self.assertFalse(snapshot["iegm"]["possui_dado_municipal_joinville"])
        self.assertEqual(snapshot["iegm"]["exercicios_disponiveis"], [2022, 2023, 2024, 2025])


@unittest.skipUnless(HAS_FASTAPI_STACK, "FastAPI TestClient indisponível no ambiente.")
class TestPlanilhasIndicesApi(unittest.TestCase):
    """Valida endpoints GET somente leitura /api/v1/planilhas-indices/* sem alterar /api/v1/indices."""

    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_get_ips_resumo_e_404_para_cidade_invalida(self) -> None:
        resp = self.client.get(
            "/api/v1/planilhas-indices/ips/resumo",
            params={"ano": 2026, "comparar_com": "Florianópolis/SC"},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["municipio_foco"]["municipio"], "Joinville")
        self.assertAlmostEqual(body["municipio_foco"]["ips_score"], 69.93, places=2)
        self.assertEqual(body["comparacao_cidade"]["municipio"], "Florianópolis")

        resp_404 = self.client.get(
            "/api/v1/planilhas-indices/ips/resumo",
            params={"ano": 2026, "comparar_com": "NaoExiste999/SC"},
        )
        self.assertEqual(resp_404.status_code, 404)

    def test_get_ips_ranking(self) -> None:
        resp = self.client.get(
            "/api/v1/planilhas-indices/ips/ranking",
            params={"ano": 2026, "uf": "SC", "limit": 5},
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["total_recorte"], 295)
        self.assertEqual(len(body["itens"]), 5)

    def test_get_iegm_resumo(self) -> None:
        resp = self.client.get("/api/v1/planilhas-indices/iegm/resumo", params={"exercicio": 2024})
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertFalse(body["possui_dado_municipal_joinville"])
        self.assertEqual(body["granularidade"], "UF_TRIBUNAL")
        self.assertEqual(body["exercicio_selecionado"], 2024)


if __name__ == "__main__":
    unittest.main()
