"""Consultor da SDE: números das fichas de comparação iguais aos arquivos do CLP e do CSC, e cuidados da Pasta."""

from __future__ import annotations

import json
import statistics
import unittest
from pathlib import Path

from backend.implantacao import listar_candidatas
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import listar_indicadores

DADOS = Path(__file__).resolve().parents[2] / "frontend" / "src" / "data"


def _texto(ficha_id: str) -> str:
    ficha = next(f for f in carregar_fichas("SDE") if f.id == ficha_id)
    return " ".join(corpo for _, corpo in ficha.secoes)


def _br(valor: float, casas: int) -> str:
    return f"{valor:,.{casas}f}".replace(",", " ").replace(".", ",").replace(" ", ".")


def _medida(base: str, nome: str) -> tuple[float, float, int]:
    """Valor de Joinville, cidade do meio e lugar entre as do mesmo porte."""
    dados = json.loads((DADOS / f"{base}2026Comparativo.json").read_text(encoding="utf-8"))
    indicador = next(i for i in dados["indicadores"] if i["nome"] == nome)
    grupo = [
        (cidade["nome"], valor)
        for cidade, valor in zip(dados["cidades"], indicador["valores"])
        if cidade["mesmoPorte"] and valor is not None
    ]
    joinville = dict(grupo)["Joinville"]
    menor = indicador["polaridade"] == "menor_melhor"
    na_frente = [v for _, v in grupo if (v < joinville if menor else v > joinville)]
    return joinville, statistics.median(v for _, v in grupo), len(na_frente) + 1


class TestConsultorSde(unittest.TestCase):
    def test_fichas_de_comparacao_conferem_com_a_origem(self) -> None:
        for ficha, base, nome, casas in (
            ("SDE-02", "clp", "Tempo para abertura de empresas", 1),
            ("SDE-02", "csc", "Tempo médio de abertura de empresas", 1),
            ("SDE-03", "csc", "Crescimento do número de empregos formais", 2),
            ("SDE-05", "clp", "Taxa bruta de matrícula - Ensino técnico e profissionalizante", 2),
            ("SDE-05", "clp", "Taxa bruta de matrícula - Ensino superior", 2),
            ("SDE-05", "clp", "Qualificação dos trabalhadores em emprego formal", 2),
            ("SDE-10", "clp", "Renda média do trabalho formal", 2),
            ("SDE-10", "clp", "Crescimento da renda média do trabalho formal", 2),
            ("SDE-10", "clp", "Formalidade no mercado de trabalho", 2),
            ("SDE-27", "csc", "% da força de trabalho empregada no setor de TIC", 2),
            ("SDE-28", "csc", "% da força de trabalho em educação, pesquisa e desenvolvimento", 2),
            ("SDE-28", "clp", "Recursos para pesquisa e desenvolvimento científico", 2),
            ("SDE-29", "csc", "Crescimento do número de empresas formais (exceto MEI)", 2),
            ("SDE-29", "csc", "Crescimento das empresas de economia criativa", 2),
            ("SDE-29", "clp", "Empregos no setor criativo", 2),
        ):
            with self.subTest(nome):
                valor, mediana, lugar = _medida(base, nome)
                texto = _texto(ficha)
                self.assertIn(_br(valor, casas), texto)
                self.assertIn(_br(mediana, casas), texto)
                self.assertRegex(texto, rf"\b{lugar}[ºª]")

    def test_medidas_sem_comparacao_na_tela_conferem_com_a_origem(self) -> None:
        medidos = {i["id"]: i for i in listar_indicadores("SDE")}
        for chave, base, nome in (
            ("sde-emprego-formal", "csc", "Crescimento do número de empregos formais"),
            ("sde-curso-tecnico", "clp", "Taxa bruta de matrícula - Ensino técnico e profissionalizante"),
        ):
            with self.subTest(chave):
                valor, _, lugar = _medida(base, nome)
                self.assertAlmostEqual(medidos[chave]["valor"], valor, places=2)
                self.assertRegex(medidos[chave]["sem_comparacao"], rf"\b{lugar}[ºª]")

    def test_tempo_de_abertura_nao_e_sugerido_antes_de_combinar_a_medida(self) -> None:
        # A Prefeitura e o CLP dão números diferentes. Sem forma de medir combinada, o tema não vem sugerido.
        candidatas = listar_candidatas("2027")
        self.assertFalse(candidatas["sde-tempo-abrir-empresa"]["sugerida"])


if __name__ == "__main__":
    unittest.main()
