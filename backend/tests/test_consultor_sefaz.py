"""Consultor da SEFAZ: números das fichas iguais aos dados do repositório e proposta dentro da CP-01."""

from __future__ import annotations

import csv
import json
import statistics
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.services import proposta_okr
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores

RAIZ = Path(__file__).resolve().parents[2]
JOINVILLE = "4209102"
PLANILHA_CLP = RAIZ / "public/assets/aistudio/CLP_2026_-_Indicadores_-_Detalhamento.csv"


def _dados(nome: str) -> dict:
    return json.loads((RAIZ / f"backend/data/{nome}.json").read_text("utf-8"))


def _br(valor: float, casas: int) -> str:
    return f"{valor:.{casas}f}".replace(".", ",")


def _texto(ficha_id: str) -> str:
    ficha = next(f for f in carregar_fichas("SEFAZ") if f.id == ficha_id)
    return " ".join(corpo for _, corpo in ficha.secoes)


class TestNumerosDaSefaz(unittest.TestCase):
    def setUp(self) -> None:
        meses = _dados("receitas_mensais")["cidades"][JOINVILLE]
        self.recebido = {
            ano: sum(v["TOTAL_IMPOSTOS_TAXAS"][2] for mes, v in meses.items() if mes.startswith(ano))
            for ano in ("2022", "2023", "2024", "2025")
        }
        self.saldo = {
            ano: sum(v.values()) for ano, v in _dados("divida_ativa")["cidades"][JOINVILLE].items()
        }

    def test_divida_ativa_confere_com_os_dados_do_modulo(self) -> None:
        texto = _texto("SEFAZ-01")
        for ano, valor in self.recebido.items():
            self.assertIn(f"R$ {_br(valor / 1e6, 1)} milhões", texto, ano)
        for ano in ("2020", "2021", "2024", "2025"):
            self.assertIn(f"R$ {_br(self.saldo[ano] / 1e6, 1)} milhões", texto, ano)
        self.assertIn(f"{_br((self.saldo['2025'] / self.saldo['2024'] - 1) * 100, 1)}%", texto)
        for ano in ("2023", "2024", "2025"):
            parte = self.recebido[ano] / self.saldo[str(int(ano) - 1)] * 100
            self.assertIn(f"{_br(parte, 1)}%", texto, ano)

    def test_ponto_de_partida_da_meta_confere(self) -> None:
        indicador = listar_indicadores("SEFAZ")[0]
        populacao = _dados("receitas_tributarias")["populacao"][JOINVILLE]["2025"]
        self.assertAlmostEqual(indicador["valor"], self.recebido["2025"] / populacao, places=2)
        # Receber mais dívida atrasada não é, por si, desempenho melhor: fica fora do semáforo.
        self.assertIsNone(indicador["comparacao"])

    def test_comparacao_das_contas_confere_com_a_planilha_do_clp(self) -> None:
        with PLANILHA_CLP.open(encoding="utf-8-sig", newline="") as arquivo:
            _, titulos, campos, *linhas = csv.reader(arquivo)
        faixa = campos.index("Faixa populacional")
        joinville = next(linha for linha in linhas if linha[2] == JOINVILLE)
        grupo = [linha for linha in linhas if linha[faixa] == joinville[faixa]]
        texto = _texto("SEFAZ-04")
        for nome, cresce in (
            ("Taxa de investimento", True),
            ("Endividamento", False),
            ("Dependência fiscal", False),
            ("Despesa com pessoal", False),
            ("Qualidade da informação contábil e fiscal", True),
        ):
            with self.subTest(nome):
                coluna = titulos.index(nome)
                valor = float(joinville[coluna])
                outras = [float(l[coluna]) for l in grupo if l is not joinville and l[coluna]]
                posicao = 1 + sum(v > valor if cresce else v < valor for v in outras)
                self.assertEqual(len(outras), 32)
                self.assertIn(f"{posicao}ª", texto)
                self.assertIn(f"{_br(valor * 100, 2)}%", texto)
                self.assertIn(f"{_br(statistics.median(outras) * 100, 2)}%", texto)


class TestPropostaDaSefaz(unittest.TestCase):
    def test_so_a_sefaz_recebe_as_regras_de_arrecadacao(self) -> None:
        with patch.object(proposta_okr, "chamar_gemini_json", return_value=None) as ia:
            for sigla, indicador, recebe in (
                ("SEFAZ", "sefaz-divida-ativa-recebida", True),
                ("SED", "sed-fila-creche", False),
            ):
                with self.assertRaises(proposta_okr.PropostaIndisponivel):
                    proposta_okr.propor_okr(sigla, indicador, "2027")
                instrucoes = ia.call_args.args[0]
                self.assertEqual("Não proponha mudar imposto" in instrucoes, recebe)
                self.assertEqual("CP-01" in instrucoes, recebe)


if __name__ == "__main__":
    unittest.main()
