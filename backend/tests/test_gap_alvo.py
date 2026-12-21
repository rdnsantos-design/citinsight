"""Testes unitários do cálculo de Gap para o Alvo (Mediana P50 e Top 20% / P80)."""

from __future__ import annotations

import unittest

from backend.services.benchmark import (
    MUNICIPIOS_PUBLICOS_SEED,
    STATUS_ALVO_VALIDOS,
    calcular_benchmark_faixa,
    calcular_estatisticas_indicador,
    calcular_gap_para_alvo,
    calcular_percentil_alvo,
)


class TestGapParaOAlvo(unittest.TestCase):
    """Valida cálculo de P80, gap_para_mediana, gap_para_p80, status_alvo e nulos."""

    def test_maior_e_melhor_acima_proximo_e_abaixo_do_alvo(self) -> None:
        # 5 municípios válidos: [10, 20, 30, 40, 50] -> Mediana = 30.0, P80 = 42.0
        valores = [10.0, 20.0, 30.0, 40.0, 50.0]
        p80 = calcular_percentil_alvo(valores, percentil=80.0, menor_e_melhor=False)
        self.assertEqual(p80, 42.0)

        # Acima do P80 (valor_base = 50.0)
        acima = calcular_gap_para_alvo(
            valor_base=50.0,
            mediana=30.0,
            p80=p80,
            menor_e_melhor=False,
            n_municipios_calculo=5,
        )
        self.assertEqual(acima["gap_para_mediana"], 20.0)
        self.assertEqual(acima["gap_para_p80"], 8.0)
        self.assertEqual(acima["status_alvo"], "ACIMA_DO_ALVO")

        # Entre Mediana e P80 (valor_base = 35.0 -> acima da mediana, faltam +7.0 para P80)
        proximo = calcular_gap_para_alvo(
            valor_base=35.0,
            mediana=30.0,
            p80=p80,
            menor_e_melhor=False,
            n_municipios_calculo=5,
        )
        self.assertEqual(proximo["gap_para_mediana"], 5.0)
        self.assertEqual(proximo["gap_para_p80"], -7.0)
        self.assertEqual(proximo["status_alvo"], "PROXIMO")

        # Abaixo da Mediana e distante do P80 (valor_base = 20.0)
        abaixo = calcular_gap_para_alvo(
            valor_base=20.0,
            mediana=30.0,
            p80=p80,
            menor_e_melhor=False,
            n_municipios_calculo=5,
        )
        self.assertEqual(abaixo["gap_para_mediana"], -10.0)
        self.assertEqual(abaixo["gap_para_p80"], -22.0)
        self.assertEqual(abaixo["status_alvo"], "ABAIXO_DO_ALVO")

    def test_menor_e_melhor_inverte_direcao_do_alvo_e_sinal_do_gap(self) -> None:
        # Tempo de abertura (horas): [10, 14, 18, 22, 26] -> Mediana = 18.0h, P80 (Top 20% rápido) = 13.2h
        valores = [10.0, 14.0, 18.0, 22.0, 26.0]
        p80 = calcular_percentil_alvo(valores, percentil=80.0, menor_e_melhor=True)
        self.assertEqual(p80, 13.2)

        # Mais rápido que P80 (12.0h) -> ACIMA_DO_ALVO com gaps positivos
        rapido = calcular_gap_para_alvo(
            valor_base=12.0,
            mediana=18.0,
            p80=p80,
            menor_e_melhor=True,
            n_municipios_calculo=5,
        )
        self.assertEqual(rapido["gap_para_mediana"], 6.0)
        self.assertEqual(rapido["gap_para_p80"], 1.2)
        self.assertEqual(rapido["status_alvo"], "ACIMA_DO_ALVO")

        # Melhor que a mediana, porém mais lento que P80 (15.0h) -> PROXIMO
        intermediario = calcular_gap_para_alvo(
            valor_base=15.0,
            mediana=18.0,
            p80=p80,
            menor_e_melhor=True,
            n_municipios_calculo=5,
        )
        self.assertEqual(intermediario["gap_para_mediana"], 3.0)
        self.assertEqual(intermediario["gap_para_p80"], -1.8)
        self.assertEqual(intermediario["status_alvo"], "PROXIMO")

        # Mais lento que a mediana (24.0h) -> ABAIXO_DO_ALVO com gaps negativos
        lento = calcular_gap_para_alvo(
            valor_base=24.0,
            mediana=18.0,
            p80=p80,
            menor_e_melhor=True,
            n_municipios_calculo=5,
        )
        self.assertEqual(lento["gap_para_mediana"], -6.0)
        self.assertEqual(lento["gap_para_p80"], -10.8)
        self.assertEqual(lento["status_alvo"], "ABAIXO_DO_ALVO")

    def test_valores_ausentes_ou_amostra_insuficiente_preservam_none(self) -> None:
        # Valor de Joinville ausente (None) mesmo com faixa preenchida
        stats_sem_base = calcular_estatisticas_indicador(
            valores_por_municipio={
                "4209102": None,
                "3543402": 70.0,
                "3170206": 80.0,
                "4113700": 90.0,
            },
            codigo_base="4209102",
            total_municipios_faixa=4,
            menor_e_melhor=False,
        )
        self.assertIsNone(stats_sem_base["valor_base"])
        self.assertIsNotNone(stats_sem_base["p80"])
        self.assertIsNone(stats_sem_base["gap_para_mediana"])
        self.assertIsNone(stats_sem_base["gap_para_p80"])
        self.assertEqual(stats_sem_base["status_alvo"], "SEM_DADOS")

        # Nenhum dado na faixa
        stats_vazio = calcular_estatisticas_indicador(
            valores_por_municipio={"4209102": None, "3543402": None},
            codigo_base="4209102",
            total_municipios_faixa=2,
            menor_e_melhor=False,
        )
        self.assertIsNone(stats_vazio["p80"])
        self.assertIsNone(stats_vazio["gap_para_mediana"])
        self.assertIsNone(stats_vazio["gap_para_p80"])
        self.assertEqual(stats_vazio["status_alvo"], "SEM_DADOS")

        # Apenas 1 município com dado (sem pares comparativos na faixa)
        stats_unico = calcular_estatisticas_indicador(
            valores_por_municipio={"4209102": 94.2, "3543402": None},
            codigo_base="4209102",
            total_municipios_faixa=2,
            menor_e_melhor=False,
        )
        self.assertIsNone(stats_unico["p80"])
        self.assertIsNone(stats_unico["gap_para_mediana"])
        self.assertIsNone(stats_unico["gap_para_p80"])
        self.assertEqual(stats_unico["status_alvo"], "SEM_DADOS")

    def test_benchmark_faixa_500k_1m_expoe_gaps_consistentes_para_joinville(self) -> None:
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

        res = calcular_benchmark_faixa(
            municipios_faixa=municipios_faixa,
            medicoes_por_indicador=medicoes,
            codigo_base="4209102",
            pop_min=500_000,
            pop_max=1_000_000,
            ano_base=2024,
        )
        por_ind = {item["indicador_codigo"]: item for item in res["indicadores"]}

        for item in res["indicadores"]:
            self.assertIn(item["status_alvo"], STATUS_ALVO_VALIDOS)

        # Esgoto: Joinville abaixo da mediana e do P80 -> ABAIXO_DO_ALVO com gaps negativos
        esgoto = por_ind["COLETA_ESGOTO_PCT"]
        self.assertEqual(esgoto["status_alvo"], "ABAIXO_DO_ALVO")
        self.assertLess(esgoto["gap_para_mediana"], 0)
        self.assertLess(esgoto["gap_para_p80"], 0)
        self.assertGreater(esgoto["p80"], esgoto["mediana"])

        # IDEB Anos Iniciais: Joinville líder na amostra -> ACIMA_DO_ALVO
        ideb = por_ind["IDEB_ANOS_INICIAIS"]
        self.assertEqual(ideb["status_alvo"], "ACIMA_DO_ALVO")
        self.assertGreaterEqual(ideb["gap_para_p80"], 0)
        self.assertGreaterEqual(ideb["gap_para_mediana"], 0)

        # RedeSIM (menor é melhor): P80 deve ser menor ou igual à mediana
        redesim = por_ind["REDESIM_TEMPO_ABERTURA_HORAS"]
        self.assertIsNotNone(redesim["p80"])
        self.assertLessEqual(redesim["p80"], redesim["mediana"])


if __name__ == "__main__":
    unittest.main()
