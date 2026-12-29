"""Testes unitários do Ranking CSC (2024 e 2026) e da Matriz Unificada (IPS · IEGM · CSC)."""

from __future__ import annotations

import json
import unittest
from pathlib import Path

from backend.services.csc_matriz import montar_matriz_unificada, montar_resumo_csc
from backend.services.governanca_seed import SECRETARIAS_JOINVILLE_SEED

NOTAS = Path(__file__).resolve().parents[2] / "docs/knowledge/implantacao/2027-notas.json"
SIGLAS_OFICIAIS = {item["sigla"] for item in SECRETARIAS_JOINVILLE_SEED}


class CscMatrizServiceTest(unittest.TestCase):
    def test_top100_csc_2026_e_joinville_sem_nota_fabricada(self) -> None:
        resumo = montar_resumo_csc()
        top100 = resumo["top100_2026"]
        self.assertEqual(len(top100), 100)
        self.assertEqual(resumo["total_top100_filtrado"], 100)

        posicoes = [item["posicao_2026"] for item in top100]
        self.assertEqual(posicoes, list(range(1, 101)))

        joinville = resumo["joinville_resumo"]
        self.assertEqual(joinville["municipio"], "Joinville")
        self.assertEqual(joinville["uf"], "SC")
        self.assertEqual(joinville["ibge"], "4209102")
        self.assertEqual(joinville["posicao_2026"], 28)
        self.assertEqual(joinville["nota_2026"], 55.87)
        self.assertEqual(joinville["posicao_2024"], 36)
        self.assertAlmostEqual(joinville["nota_2024"], 32.342, places=3)
        self.assertEqual(joinville["posicao_sc_2026"], 5)
        self.assertEqual(joinville["total_sc_top100_2026"], 11)
        self.assertEqual(joinville["posicao_sul_2026"], 11)

        joinville_row = next(item for item in top100 if item["eh_joinville"])
        self.assertEqual(joinville_row["posicao_2026"], 28)
        self.assertEqual(joinville_row["cidade"], "Joinville")
        self.assertEqual(joinville_row["uf"], "SC")

    def test_csc_2026_eixos_indicadores_e_aderencia_25_pastas(self) -> None:
        resumo = montar_resumo_csc()
        eixos_2026 = resumo["eixos_2026"]
        indicadores = resumo["indicadores_2026"]
        metodologia = resumo["metodologia"]["edicao_2026"]

        self.assertEqual(len(eixos_2026), 13)
        self.assertEqual(sum(1 for e in eixos_2026 if e["ranqueado"]), 7)
        self.assertEqual(sum(1 for e in eixos_2026 if not e["ranqueado"]), 6)
        self.assertEqual(len(indicadores), 75)
        self.assertEqual(sum(e["qtd_indicadores"] for e in eixos_2026), 75)
        self.assertEqual(metodologia["indicadores_iso"], 59)
        self.assertAlmostEqual(metodologia["percentual_iso"], 78.7, places=1)
        self.assertEqual(len(resumo["joinville_eixos_2024"]), 11)

        iso_bases = {
            "ABNT NBR ISO 37120:2021",
            "ABNT NBR ISO 37122:2020",
            "ABNT NBR ISO 37123:2021",
            "ISO 37125:2024",
        }
        qtd_iso = sum(1 for ind in indicadores if ind["base_normativa"] in iso_bases)
        self.assertEqual(qtd_iso, 59)

        for ind in indicadores:
            self.assertIn(
                ind["pasta_principal"],
                SIGLAS_OFICIAIS,
                f"Pasta principal inválida no CSC #{ind['numero']}: {ind['pasta_principal']}",
            )
            for corr in ind["pastas_corresponsaveis"]:
                self.assertIn(
                    corr,
                    SIGLAS_OFICIAIS,
                    f"Corresponsável inválido no CSC #{ind['numero']}: {corr}",
                )

    def test_moradia_no_ips_vem_do_cadastro_unico(self) -> None:
        """Relatório metodológico do IPS 2026, Anexo I: seis medidas são só do Cadastro Único."""
        codigos = {
            "abastecimento_agua_rede",
            "esgotamento_sanitario_adequado",
            "coleta_residuos_adequada",
            "iluminacao_eletrica_adequada",
            "paredes_adequadas",
            "piso_adequado",
        }
        vistos = set()
        for tema in montar_matriz_unificada()["temas"]:
            achados = codigos & {i["codigo"] for i in tema["ips"]}
            if achados:
                fontes = {tema["fonte_normalizada"], *tema["fontes_secundarias"]}
                self.assertIn("CadÚnico / MDS", fontes, tema["tema_id"])
                self.assertNotIn("IBGE", fontes, tema["tema_id"])
                vistos |= achados
        self.assertEqual(vistos, codigos)

        notas = json.loads(NOTAS.read_text("utf-8"))["assuntos"]
        nomes = {
            "Abastecimento de Água via Rede de Distribuição",
            "Esgotamento Sanitário Adequado",
            "Domicílios com Coleta de Resíduos Adequada",
            "Domicílios com Iluminação Elétrica Adequada",
            "Domicílios com Paredes Adequadas",
            "Domicílios com Pisos Adequados",
        }
        conferidos = set()
        for assunto in notas:
            for medida in [assunto, *assunto.get("medidas", [])]:
                nome = medida.get("medidaMostrada") or medida.get("nome")
                if nome in nomes:
                    self.assertIn("Cadastro Único", medida["fonte"], nome)
                    conferidos.add(nome)
        self.assertEqual(conferidos, nomes)

    def test_fontes_do_ips_nas_notas_seguem_o_relatorio(self) -> None:
        """Relatório metodológico do IPS 2026, Anexo I: estas vinham com fonte trocada ou vaga."""
        esperado = {
            "Expectativa de Vida": "Ipea",
            "Paridade de Negros na Câmara Municipal": "TSE",
            "Acesso a Programas de Direitos Humanos": "Munic",
            "Existência de Ações para Direitos de Minorias": "Munic",
            "Homicídios": "DataSUS",
            "Assassinatos de Jovens": "DataSUS",
            "Violência contra Mulheres": "DataSUS",
            "Obesidade": "Sisvan",
            "Consumo de Ultraprocessados": "Sisvan",
            "Focos de Calor": "Inpe",
            "Índice de Vulnerabilidade Climática dos Municípios (IVCM)": "Instituto Votorantim",
            "Índice de Atendimento à Demanda de Justiça": "CNJ",
            "Resposta a Processos Familiares": "CNJ",
            "Resposta a Processos Previdenciários": "CNJ",
            "Taxa de Congestionamento Líquida de Processos": "CNJ",
        }
        conferidos = set()
        for assunto in json.loads(NOTAS.read_text("utf-8"))["assuntos"]:
            for medida in [assunto, *assunto.get("medidas", [])]:
                nome = medida.get("medidaMostrada") or medida.get("nome")
                if nome in esperado and "IPS" in medida["fonte"]:
                    self.assertIn(esperado[nome], medida["fonte"], nome)
                    conferidos.add(nome)
                self.assertNotIn("· Outros", medida["fonte"], nome)
        self.assertEqual(conferidos, set(esperado))

    def test_filtros_csc_por_uf_e_eixo(self) -> None:
        sc = montar_resumo_csc(uf="sc")
        self.assertEqual(sc["total_top100_filtrado"], 11)
        self.assertTrue(all(item["uf"] == "SC" for item in sc["top100_2026"]))

        edu = montar_resumo_csc(eixo="Educação")
        self.assertEqual(edu["total_indicadores_filtrado"], 8)
        self.assertTrue(all("educa" in item["eixo"].lower() for item in edu["indicadores_2026"]))

    def test_matriz_unificada_contagens_deduplicacao_e_pastas(self) -> None:
        matriz = montar_matriz_unificada()
        self.assertEqual(matriz["total_ips_ativos_2026"], 57)
        self.assertEqual(matriz["total_iegm_dimensoes"], 7)
        self.assertEqual(matriz["total_csc_2026"], 75)
        self.assertEqual(matriz["total_bruto"], 139)

        verif = matriz["verificacao_catalogo"]
        self.assertEqual(verif["ips_ativos_2026_backend"], 57)
        self.assertEqual(verif["iegm_dimensoes_backend"], 7)
        self.assertEqual(verif["csc_indicadores_2026_backend"], 75)

        self.assertLess(matriz["total_temas_unicos"], 139)
        self.assertGreater(matriz["temas_em_3_indices"], 0)
        self.assertGreater(matriz["reducao_coleta_pct"], 0)
        self.assertEqual(
            matriz["temas_em_3_indices"]
            + matriz["temas_em_2_indices"]
            + matriz["temas_exclusivos_1_indice"],
            matriz["total_temas_unicos"],
        )

        for tema in matriz["temas"]:
            self.assertIn(tema["pasta_principal"], SIGLAS_OFICIAIS)
            for corr in tema["pastas_corresponsaveis"]:
                self.assertIn(corr, SIGLAS_OFICIAIS)

    def test_filtros_matriz_unificada(self) -> None:
        somente_3 = montar_matriz_unificada(min_indices=3)
        self.assertEqual(somente_3["total_temas_filtrados"], somente_3["temas_em_3_indices"])
        self.assertTrue(all(t["qtd_indices"] == 3 for t in somente_3["temas"]))

        sitec = montar_matriz_unificada(pasta="SITEC")
        self.assertGreater(sitec["total_temas_filtrados"], 0)
        for t in sitec["temas"]:
            self.assertTrue(
                t["pasta_principal"] == "SITEC" or "SITEC" in t["pastas_corresponsaveis"]
            )

        with self.assertRaises(ValueError):
            montar_matriz_unificada(min_indices=4)


if __name__ == "__main__":
    unittest.main()
