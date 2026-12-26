"""Testes unitários da Visão da Prefeita (Semáforo das 25 Pastas e Top 5 Cobranças)."""

from __future__ import annotations

import json
import sqlite3
import unittest
from datetime import date
from typing import Any

from backend.services.benchmark import (
    MUNICIPIOS_PUBLICOS_SEED,
    calcular_benchmark_faixa,
)
from backend.services.governanca import montar_prefeita_overview
from backend.services.governanca_seed import seed_secretarias_sqlite
from backend.services.matriz_impacto import (
    CATALOGO_VINCULOS_OPERACIONAIS_SEED,
    montar_matriz_impacto,
)
from backend.services.visao_prefeita import (
    SEMAFORO_STATUS_VALIDOS,
    _classificar_semaforo_pasta,
    montar_painel_visao_prefeita,
)


def _carregar_seed_governanca_joinville() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    conn = sqlite3.connect(":memory:")
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(
        """
        CREATE TABLE secretarias (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sigla VARCHAR(20) NOT NULL UNIQUE,
            nome VARCHAR(160) NOT NULL,
            tipo VARCHAR(16) NOT NULL CHECK (tipo IN ('DIRETA', 'INDIRETA')),
            ativa BOOLEAN NOT NULL DEFAULT 1,
            created_at TIMESTAMP NOT NULL
        );

        CREATE TABLE indicador_governanca (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            indicador_codigo VARCHAR(80) NOT NULL,
            municipio_ibge VARCHAR(7) NOT NULL DEFAULT '4209102',
            safra_referencia VARCHAR(20) NOT NULL DEFAULT '2024',
            secretaria_responsavel_id INTEGER NOT NULL REFERENCES secretarias(id),
            secretarias_corresponsaveis JSON NOT NULL DEFAULT '[]',
            observacao_metodologica TEXT,
            updated_at TIMESTAMP NOT NULL,
            UNIQUE (indicador_codigo, municipio_ibge, safra_referencia)
        );
        """
    )
    seed_secretarias_sqlite(conn)
    cur = conn.cursor()
    cur.execute("SELECT id, sigla, nome, tipo, ativa, created_at FROM secretarias")
    secretarias = [
        {
            "id": r[0],
            "sigla": r[1],
            "nome": r[2],
            "tipo": r[3],
            "ativa": bool(r[4]),
            "created_at": r[5],
        }
        for r in cur.fetchall()
    ]
    cur.execute(
        """
        SELECT id, indicador_codigo, municipio_ibge, safra_referencia,
               secretaria_responsavel_id, secretarias_corresponsaveis,
               observacao_metodologica, updated_at
        FROM indicador_governanca
        """
    )
    governancas = [
        {
            "id": r[0],
            "indicador_codigo": r[1],
            "municipio_ibge": r[2],
            "safra_referencia": r[3],
            "secretaria_responsavel_id": r[4],
            "secretarias_corresponsaveis": json.loads(r[5]) if isinstance(r[5], str) else r[5],
            "observacao_metodologica": r[6],
            "updated_at": r[7],
        }
        for r in cur.fetchall()
    ]
    conn.close()
    return secretarias, governancas


class TestVisaoPrefeitaSemaforo(unittest.TestCase):
    def test_classificacao_semaforo_sem_dados_explicito(self) -> None:
        status, motivos = _classificar_semaforo_pasta([], [], [])
        self.assertEqual(status, "SEM_DADOS")
        self.assertEqual(motivos, ["Sem indicador ou OKR vinculado"])

        # Mesmo com indicador no catálogo cujo status_alvo seja SEM_DADOS, permanece SEM_DADOS
        status_nulo, _ = _classificar_semaforo_pasta(
            indicadores_bench=[{"indicador_codigo": "X", "status_alvo": "SEM_DADOS"}],
            okrs_pasta=[],
            alavancas_pasta=[],
        )
        self.assertEqual(status_nulo, "SEM_DADOS")

    def test_classificacao_semaforo_vermelho_amarelo_verde(self) -> None:
        # VERMELHO por indicador abaixo do alvo
        st_ind, mot_ind = _classificar_semaforo_pasta(
            indicadores_bench=[{"indicador_codigo": "COLETA_ESGOTO_PCT", "status_alvo": "ABAIXO_DO_ALVO"}],
            okrs_pasta=[],
            alavancas_pasta=[],
        )
        self.assertEqual(st_ind, "VERMELHO")
        self.assertEqual(mot_ind, ["Abaixo do alvo: COLETA_ESGOTO_PCT"])

        # VERMELHO por alavanca de alto impacto bloqueada (mesmo com indicador acima do alvo)
        st_bloq, mot_bloq = _classificar_semaforo_pasta(
            indicadores_bench=[{"indicador_codigo": "IDEB_ANOS_INICIAIS", "status_alvo": "ACIMA_DO_ALVO"}],
            okrs_pasta=[],
            alavancas_pasta=[{"nivel_impacto": "ALTO", "status_esteira": "Bloqueado"}],
        )
        self.assertEqual(st_bloq, "VERMELHO")
        self.assertEqual(mot_bloq, ["1 alavanca de alto impacto bloqueada", "No alvo: IDEB_ANOS_INICIAIS"])

        # AMARELO por indicador próximo do alvo (entre P50 e P80)
        st_prox, _ = _classificar_semaforo_pasta(
            indicadores_bench=[{"indicador_codigo": "IDEB_ANOS_FINAIS", "status_alvo": "PROXIMO"}],
            okrs_pasta=[],
            alavancas_pasta=[],
        )
        self.assertEqual(st_prox, "AMARELO")

        # AMARELO por OKR em andamento sem indicador acima do alvo
        st_okr, _ = _classificar_semaforo_pasta(
            indicadores_bench=[],
            okrs_pasta=[{"id": 1, "status": "EM_ANDAMENTO"}],
            alavancas_pasta=[],
        )
        self.assertEqual(st_okr, "AMARELO")

        # VERDE quando indicador está acima do alvo e sem alertas pendentes
        st_verde, _ = _classificar_semaforo_pasta(
            indicadores_bench=[{"indicador_codigo": "RECEITA_PER_CAPITA", "status_alvo": "ACIMA_DO_ALVO"}],
            okrs_pasta=[],
            alavancas_pasta=[{"nivel_impacto": "ALTO", "status_esteira": "Publicado"}],
        )
        self.assertEqual(st_verde, "VERDE")

    def test_pastas_sem_vinculos_ficam_todas_sem_dados(self) -> None:
        secretarias, _ = _carregar_seed_governanca_joinville()
        painel = montar_painel_visao_prefeita(
            secretarias=secretarias,
            governancas=[],
            okrs=[],
            key_results=[],
            benchmark_faixa={"indicadores": []},
            matriz_impacto={"itens": []},
        )
        resumo = painel["resumo_executivo"]
        self.assertEqual(resumo["total_pastas"], 25)
        self.assertEqual(resumo["pastas_com_dados"], 0)
        self.assertEqual(resumo["pastas_sem_dados"], 25)
        self.assertEqual(resumo["semaforo_contagem"]["SEM_DADOS"], 25)
        self.assertEqual(painel["top_5_cobrancas"], [])
        self.assertTrue(
            all(p["semaforo_status"] == "SEM_DADOS" for p in painel["semaforo_pastas"])
        )


class TestVisaoPrefeitaTop5EIntegracao(unittest.TestCase):
    def test_top_5_cobrancas_ordenacao_e_limite_cinco(self) -> None:
        secretarias = [
            {"id": 1, "sigla": "CAJ", "nome": "Companhia Águas de Joinville", "tipo": "INDIRETA", "ativa": True},
            {"id": 2, "sigla": "SES", "nome": "Secretaria da Saúde", "tipo": "DIRETA", "ativa": True},
            {"id": 3, "sigla": "SED", "nome": "Secretaria de Educação", "tipo": "DIRETA", "ativa": True},
            {"id": 4, "sigla": "SEFAZ", "nome": "Secretaria da Fazenda", "tipo": "DIRETA", "ativa": True},
            {"id": 5, "sigla": "SAMA", "nome": "Secretaria de Meio Ambiente", "tipo": "DIRETA", "ativa": True},
        ]
        governancas = [
            {"id": 1, "indicador_codigo": "IND_A", "secretaria_responsavel_id": 1, "secretarias_corresponsaveis": []},
            {"id": 2, "indicador_codigo": "IND_B", "secretaria_responsavel_id": 2, "secretarias_corresponsaveis": []},
        ]
        benchmark_faixa = {
            "indicadores": [
                {
                    "indicador_codigo": "IND_A",
                    "nome": "Indicador A",
                    "unidade": "%",
                    "menor_e_melhor": False,
                    "ano_competencia": 2023,
                    "valor_base": 40.0,
                    "mediana": 70.0,
                    "p80": 85.0,
                    "gap_para_mediana": -30.0,
                    "gap_para_p80": -45.0,
                    "status_alvo": "ABAIXO_DO_ALVO",
                    "posicao": 9,
                    "n_municipios_calculo": 10,
                    "total_municipios_faixa": 32,
                },
                {
                    "indicador_codigo": "IND_B",
                    "nome": "Indicador B",
                    "unidade": "%",
                    "menor_e_melhor": False,
                    "ano_competencia": 2023,
                    "valor_base": 55.0,
                    "mediana": 65.0,
                    "p80": 80.0,
                    "gap_para_mediana": -10.0,
                    "gap_para_p80": -25.0,
                    "status_alvo": "ABAIXO_DO_ALVO",
                    "posicao": 7,
                    "n_municipios_calculo": 10,
                    "total_municipios_faixa": 32,
                },
                {
                    "indicador_codigo": "IND_C",
                    "nome": "Indicador C",
                    "unidade": "%",
                    "menor_e_melhor": False,
                    "ano_competencia": 2023,
                    "valor_base": 92.0,
                    "mediana": 70.0,
                    "p80": 85.0,
                    "gap_para_mediana": 22.0,
                    "gap_para_p80": 7.0,
                    "status_alvo": "ACIMA_DO_ALVO",
                    "posicao": 1,
                    "n_municipios_calculo": 10,
                    "total_municipios_faixa": 32,
                },
            ]
        }
        # 5 alavancas críticas (Bloqueado/Backlog + ALTO) + 2 gaps = 7 candidatos -> Top 5 deve truncar em 5
        matriz_impacto = {
            "itens": [
                {
                    "id": 10,
                    "pasta_sigla": "CAJ",
                    "indicador_operacional": "Alavanca Bloqueada Crítica",
                    "origem": "FEPESE",
                    "status_esteira": "Bloqueado",
                    "nivel_impacto": "ALTO",
                    "peso_impacto": 3,
                    "score_prioridade": 240.0,
                    "indicador_estrategico_codigo": "IND_A",
                    "indicador_estrategico_nome": "Indicador A",
                },
                {
                    "id": 11,
                    "pasta_sigla": "CAJ",
                    "indicador_operacional": "Alavanca Backlog Mesmo Score",
                    "origem": "FEPESE",
                    "status_esteira": "Backlog",
                    "nivel_impacto": "ALTO",
                    "peso_impacto": 3,
                    "score_prioridade": 240.0,
                    "indicador_estrategico_codigo": "IND_A",
                    "indicador_estrategico_nome": "Indicador A",
                },
                {
                    "id": 12,
                    "pasta_sigla": "SES",
                    "indicador_operacional": "Alavanca Bloqueada Saúde",
                    "origem": "FEPESE",
                    "status_esteira": "Bloqueado",
                    "nivel_impacto": "ALTO",
                    "peso_impacto": 3,
                    "score_prioridade": 180.0,
                    "indicador_estrategico_codigo": "IND_B",
                    "indicador_estrategico_nome": "Indicador B",
                },
                {
                    "id": 13,
                    "pasta_sigla": "SED",
                    "indicador_operacional": "Alavanca Backlog Educação",
                    "origem": "FEPESE",
                    "status_esteira": "Backlog",
                    "nivel_impacto": "ALTO",
                    "peso_impacto": 3,
                    "score_prioridade": 100.0,
                    "indicador_estrategico_codigo": "IND_B",
                    "indicador_estrategico_nome": "Indicador B",
                },
                {
                    "id": 14,
                    "pasta_sigla": "SEFAZ",
                    "indicador_operacional": "Alavanca Backlog Fazenda",
                    "origem": "FEPESE",
                    "status_esteira": "Backlog",
                    "nivel_impacto": "ALTO",
                    "peso_impacto": 3,
                    "score_prioridade": 60.0,
                    "indicador_estrategico_codigo": "IND_B",
                    "indicador_estrategico_nome": "Indicador B",
                },
                {
                    "id": 15,
                    "pasta_sigla": "SAMA",
                    "indicador_operacional": "Alavanca Médio Impacto Ignorada",
                    "origem": "FEPESE",
                    "status_esteira": "Bloqueado",
                    "nivel_impacto": "MEDIO",
                    "peso_impacto": 2,
                    "score_prioridade": 999.0,
                    "indicador_estrategico_codigo": "IND_C",
                    "indicador_estrategico_nome": "Indicador C",
                },
            ]
        }

        painel = montar_painel_visao_prefeita(
            secretarias=secretarias,
            governancas=governancas,
            benchmark_faixa=benchmark_faixa,
            matriz_impacto=matriz_impacto,
        )

        top5 = painel["top_5_cobrancas"]
        self.assertEqual(len(top5), 5)
        self.assertEqual(painel["resumo_executivo"]["total_alertas_cobranca"], 7)

        # Ordem decrescente de prioridade_score e ranks 1..5
        scores = [item["prioridade_score"] for item in top5]
        self.assertEqual(scores, sorted(scores, reverse=True))
        self.assertEqual([item["rank"] for item in top5], [1, 2, 3, 4, 5])

        # Bloqueado (+50) vem antes de Backlog (+20) para o mesmo score base (240)
        self.assertEqual(top5[0]["titulo"], "Alavanca Bloqueada Crítica")
        self.assertEqual(top5[0]["tipo_motivo"], "ALAVANCA_BLOQUEADA")
        self.assertEqual(top5[1]["titulo"], "Alavanca Backlog Mesmo Score")
        self.assertEqual(top5[1]["tipo_motivo"], "ALAVANCA_BACKLOG")

        # Alavanca de impacto MEDIO não entra nas cobranças de alto impacto
        self.assertNotIn(
            "Alavanca Médio Impacto Ignorada",
            [item["titulo"] for item in top5],
        )
        # SAMA com alavanca bloqueada MEDIO fica AMARELO (não VERMELHO)
        semaforo_por_sigla = {p["sigla"]: p for p in painel["semaforo_pastas"]}
        self.assertEqual(semaforo_por_sigla["SAMA"]["semaforo_status"], "AMARELO")

    def test_meta_vencida_impede_o_verde_e_aparece_no_motivo(self) -> None:
        def pasta_sed(status_alvo: str, prazo: str | None, status: str = "EM_ANDAMENTO") -> dict:
            return montar_painel_visao_prefeita(
                secretarias=[{"id": 1, "sigla": "SED", "nome": "Educação", "tipo": "DIRETA"}],
                governancas=[],
                okrs=[
                    {"id": 1, "titulo": "Meta", "secretaria_id": 1, "status": status, "prazo": prazo}
                ],
                benchmark_faixa={
                    "indicadores": [
                        {
                            "indicador_codigo": "IDEB_ANOS_INICIAIS",
                            "nome": "Ideb",
                            "status_alvo": status_alvo,
                            "posicao": 1,
                            "n_municipios_calculo": 32,
                        }
                    ]
                },
                hoje=date(2026, 12, 26),
            )["semaforo_pastas"][0]

        vencida = pasta_sed("ACIMA_DO_ALVO", "2026-12-25")
        self.assertEqual(vencida["semaforo_status"], "AMARELO")
        self.assertEqual(
            vencida["semaforo_motivos"],
            ["1 meta com prazo vencido", "No alvo: Ideb (1º de 32 cidades)"],
        )
        # Um indicador abaixo do alvo continua valendo mais que a meta vencida.
        self.assertEqual(pasta_sed("ABAIXO_DO_ALVO", "2026-12-25")["semaforo_status"], "VERMELHO")
        # No dia do prazo, sem prazo ou concluída, a meta não está vencida.
        for prazo, status in (
            ("2026-12-26", "EM_ANDAMENTO"),
            (None, "EM_ANDAMENTO"),
            ("2026-12-25", "CONCLUIDO"),
        ):
            pasta = pasta_sed("ACIMA_DO_ALVO", prazo, status)
            self.assertEqual((pasta["semaforo_status"], pasta["total_metas_vencidas"]), ("VERDE", 0))

    def test_indicador_com_fonte_entra_no_semaforo_e_tira_o_nao_conferido(self) -> None:
        nao_conferido = {
            "indicador_codigo": "COBERTURA_ATENCAO_BASICA_PCT",
            "nome": "Cobertura da Atenção Básica",
            "status_alvo": "ABAIXO_DO_ALVO",
            "posicao": 7,
            "n_municipios_calculo": 10,
        }

        def painel_ses(**extra) -> dict:
            return montar_painel_visao_prefeita(
                secretarias=[{"id": 1, "sigla": "SES", "nome": "Saúde", "tipo": "DIRETA"}],
                governancas=[],
                benchmark_faixa={"indicadores": [nao_conferido]},
                **extra,
            )

        # Outra cidade ou outra faixa de população: só o banco vale.
        antes = painel_ses()["semaforo_pastas"][0]
        self.assertEqual([i["indicador_codigo"] for i in antes["indicadores"]], ["COBERTURA_ATENCAO_BASICA_PCT"])

        painel = painel_ses(usar_indicadores_com_fonte=True)
        ses = painel["semaforo_pastas"][0]
        self.assertNotIn("COBERTURA_ATENCAO_BASICA_PCT", [i["indicador_codigo"] for i in ses["indicadores"]])
        self.assertEqual(ses["semaforo_status"], "VERMELHO")
        self.assertEqual(
            ses["semaforo_motivos"],
            [
                "Abaixo do alvo: Cobertura vacinal média das crianças (27º de 33 cidades, 2024), "
                "Mortalidade por suicídio (26º de 33 cidades, 2024)",
                "No alvo: Mortalidade de crianças até 5 anos (1º de 33 cidades, 2023), "
                "Cobertura potencial da atenção primária (6º de 33 cidades, 2024)",
            ],
        )
        self.assertEqual(
            [c["titulo"] for c in painel["top_5_cobrancas"]],
            ["Cobertura vacinal média das crianças", "Mortalidade por suicídio"],
        )

    def test_caj_mostra_uma_so_medida_de_esgoto_mesmo_com_alavanca(self) -> None:
        painel = montar_painel_visao_prefeita(
            secretarias=[{"id": 1, "sigla": "CAJ", "nome": "Águas de Joinville", "tipo": "INDIRETA"}],
            governancas=[],
            benchmark_faixa={
                "indicadores": [
                    {
                        "indicador_codigo": "COLETA_ESGOTO_PCT",
                        "nome": "Cobertura de Esgoto Sanitário",
                        "status_alvo": "ABAIXO_DO_ALVO",
                        "posicao": 10,
                        "n_municipios_calculo": 10,
                    }
                ]
            },
            matriz_impacto={
                "itens": [
                    {
                        "pasta_sigla": "CAJ",
                        "indicador_operacional": "Ligações novas de esgoto",
                        "status_esteira": "Entregue",
                        "nivel_impacto": "ALTO",
                        "indicador_estrategico_codigo": "COLETA_ESGOTO_PCT",
                    }
                ]
            },
            usar_indicadores_com_fonte=True,
        )
        caj = painel["semaforo_pastas"][0]
        self.assertEqual([i["indicador_codigo"] for i in caj["indicadores"]], ["CAJ-COLETA-ESGOTO"])
        self.assertEqual(caj["semaforo_status"], "VERMELHO")
        self.assertEqual(
            caj["semaforo_motivos"],
            ["Abaixo do alvo: População atendida por coleta de esgoto (25º de 33 cidades, 2024)"],
        )
        self.assertEqual([c["titulo"] for c in painel["top_5_cobrancas"]], ["População atendida por coleta de esgoto"])

    def test_integracao_prefeita_overview_com_dados_reais_joinville(self) -> None:
        secretarias, governancas = _carregar_seed_governanca_joinville()
        municipios_faixa = [
            {
                "codigo_ibge": m["codigo_ibge"],
                "nome": m["nome"],
                "uf": m["uf"],
                "is_principal": m["is_principal"],
                "populacao_ibge": m["populacao_2024"],
            }
            for m in MUNICIPIOS_PUBLICOS_SEED
            if 500_000 <= int(m["populacao_2024"]) <= 1_000_000
        ]
        medicoes: dict[str, dict[str, float | None]] = {}
        for m in MUNICIPIOS_PUBLICOS_SEED:
            for ind_cod, val in m["medicoes"].items():
                medicoes.setdefault(ind_cod, {})[m["codigo_ibge"]] = val

        benchmark = calcular_benchmark_faixa(
            municipios_faixa=municipios_faixa,
            medicoes_por_indicador=medicoes,
            codigo_base="4209102",
            pop_min=500_000,
            pop_max=1_000_000,
            ano_base=2024,
        )
        vinculos = [
            {"id": idx + 1, **item}
            for idx, item in enumerate(CATALOGO_VINCULOS_OPERACIONAIS_SEED)
        ]
        matriz = montar_matriz_impacto(vinculos, benchmark)

        overview = montar_prefeita_overview(
            secretarias,
            governancas,
            okrs=[],
            key_results=[],
            benchmark_faixa=benchmark,
            matriz_impacto=matriz,
        )

        # Compatibilidade retroativa preservada
        self.assertEqual(overview["municipio_ibge"], "4209102")
        self.assertEqual(overview["totais_secretarias"]["total_ativas"], 25)

        # Novos blocos da Visão da Prefeita
        resumo = overview["resumo_executivo"]
        semaforo = overview["semaforo_pastas"]
        top5 = overview["top_5_cobrancas"]

        self.assertEqual(resumo["total_pastas"], 25)
        self.assertEqual(len(semaforo), 25)
        self.assertEqual(
            resumo["pastas_com_dados"] + resumo["pastas_sem_dados"],
            25,
        )
        self.assertGreater(resumo["pastas_sem_dados"], 0)
        self.assertEqual(
            sum(resumo["semaforo_contagem"].values()),
            25,
        )
        for pasta in semaforo:
            self.assertIn(pasta["semaforo_status"], SEMAFORO_STATUS_VALIDOS)

        por_sigla = {p["sigla"]: p for p in semaforo}
        # CAJ possui coleta de esgoto abaixo do alvo e alavanca bloqueada de alto impacto
        self.assertEqual(por_sigla["CAJ"]["semaforo_status"], "VERMELHO")
        # Pasta sem indicadores nem OKRs nem alavancas (ex.: SECULT) é explicitamente SEM_DADOS
        self.assertEqual(por_sigla["SECULT"]["semaforo_status"], "SEM_DADOS")
        # Top 5 populado e ordenado
        self.assertGreater(len(top5), 0)
        self.assertLessEqual(len(top5), 5)
        self.assertEqual(top5[0]["pasta_sigla"], "CAJ")


if __name__ == "__main__":
    unittest.main()
