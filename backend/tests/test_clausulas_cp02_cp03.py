"""Testes da CP-02 (servir a qualquer cidade) e da CP-03 (competitividade e posicionamento)."""

from __future__ import annotations

import hashlib
import json
import unittest
from datetime import date
from unittest.mock import patch

from backend.arrecadacao import JOINVILLE
from backend.arrecadacao_investigacoes import casos_para_ia
from backend.services.arrecadacao_complementos import CAMINHO_ECONOMIA, ler
from backend.services.clausula_cp01 import DIRETRIZ_IA
from backend.services.clausulas_produto import (
    CLAUSULAS,
    DIRETRIZ_CIDADE,
    DIRETRIZ_CP03,
    DIRETRIZES_ARRECADACAO,
)
from backend.services.condicoes_iguais import (
    aliquota_em,
    conferir_agregado,
    igualar,
    somar_igualadas,
)
from backend.services.medidas_arrecadacao import (
    MEDIDAS,
    mediana_das_outras,
    posicao,
    posicionar,
    quadrante,
)
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi

RAIZ = next(iter(CLAUSULAS.values()))[0].parents[2]
SOROCABA = "3552205"
BLUMENAU = "4202404"


class TestMedidas(unittest.TestCase):
    def test_empate_e_posicao_refeita_em_cada_ordem(self) -> None:
        valores = [10.0, 20.0, 20.0, 30.0]
        self.assertEqual([posicao(valores, v, "menor") for v in valores], [1, 2, 2, 4])
        self.assertEqual([posicao(valores, v, "maior") for v in valores], [4, 2, 2, 1])

    def test_a_cidade_avaliada_nao_entra_na_propria_mediana(self) -> None:
        self.assertEqual(mediana_das_outras({"a": 1.0, "b": 2.0, "c": 9.0}, "c"), 1.5)
        self.assertIsNone(mediana_das_outras({"a": 1.0}, "a"))

    def test_sentido_e_ordem_sao_campos_separados(self) -> None:
        self.assertEqual(MEDIDAS["receita_habitante"].ordem, "maior")
        for nome in ("iss_estabelecimento", "iss_ocupado", "iss_empresa_servicos"):
            self.assertEqual(
                (MEDIDAS[nome].ordem, MEDIDAS[nome].polaridade), ("menor", "DIAGNOSTICO"), nome
            )
        self.assertEqual(MEDIDAS["receita_pagador_comparavel"].polaridade, "MENOR_MELHOR")

    def test_quatro_lados_limiar_e_sem_referencia(self) -> None:
        self.assertEqual(quadrante(5, 20, 10, 10), "MAIS_HABITANTE_MENOS_UNIDADE")
        self.assertEqual(quadrante(20, 20, 10, 10), "MAIS_HABITANTE_MAIS_UNIDADE")
        self.assertEqual(quadrante(5, 5, 10, 10), "MENOS_HABITANTE_MENOS_UNIDADE")
        self.assertEqual(quadrante(20, 5, 10, 10), "MENOS_HABITANTE_MAIS_UNIDADE")
        self.assertEqual(quadrante(10, 20, 10, 10), "LIMIAR")
        self.assertIsNone(quadrante(5, 20, 0, 10))
        self.assertIsNone(quadrante(5, 20, None, 10))

    def test_zero_entra_e_ausente_fica_fora(self) -> None:
        resultado = posicionar(
            {"a": 0.0, "b": 4.0, "c": None, "d": 8.0}, {"a": 1.0, "b": 2.0, "c": 3.0, "d": 4.0}, "d"
        )
        self.assertEqual(set(resultado["pontos"]), {"a", "b", "d"})
        self.assertEqual((resultado["mediana_unidade"], resultado["mediana_habitante"]), (2, 1.5))


class TestCondicoesIguais(unittest.TestCase):
    LINHA = {
        "codigo_ibge": JOINVILLE,
        "competencia": "2025-01",
        "servico": "17.01",
        "regime": "ORDINARIO",
        "base_declarada": 1000.0,
        "imposto_devido": 20.0,
        "imposto_pago": 18.0,
        "pagadores": 3,
    }

    def _igualar(self, **mudancas: object) -> dict:
        return igualar({**self.LINHA, **mudancas}, 5, regra_homologada=True, conferido=True)

    def test_aliquotas_diferentes_dao_o_mesmo_valor_igualado(self) -> None:
        cidade_2 = self._igualar()
        cidade_5 = self._igualar(imposto_devido=50.0, imposto_pago=45.0)
        self.assertAlmostEqual(cidade_2["receita_igualada"], 45)
        self.assertAlmostEqual(cidade_5["receita_igualada"], 45)

    def test_bloqueia_em_vez_de_estimar(self) -> None:
        for mudanca in (
            {"imposto_pago": 21.0},
            {"base_declarada": 0},
            {"imposto_devido": 0},
            {"imposto_pago": None},
            {"base_declarada": None},
            {"regime": "SIMPLES"},
        ):
            with self.subTest(mudanca):
                resultado = self._igualar(**mudanca)
                self.assertEqual(resultado["estado"], "BLOQUEADO_DADOS")
                self.assertIsNone(resultado["receita_igualada"])
                self.assertTrue(resultado["motivos"])
        for homologada, conferido in ((False, True), (True, False)):
            resultado = igualar(self.LINHA, 5, regra_homologada=homologada, conferido=conferido)
            self.assertIsNone(resultado["receita_igualada"])

    def test_nada_pago_e_zero_de_verdade(self) -> None:
        self.assertEqual(self._igualar(imposto_pago=0)["receita_igualada"], 0)

    def test_uma_linha_bloqueada_anula_a_soma(self) -> None:
        boa, ruim = self._igualar(), self._igualar(imposto_pago=None)
        self.assertEqual(somar_igualadas([boa, ruim], 100, 3)["por_habitante"], None)
        self.assertEqual(somar_igualadas([boa], 100, None), {"por_habitante": 0.45, "por_pagador": None})

    def test_arquivo_recusado(self) -> None:
        self.assertTrue(conferir_agregado([self.LINHA], 18.0)["aceito"])
        casos = {
            "coluna fora do contrato: cpf": ([{**self.LINHA, "cpf": "x"}], 18.0),
            "repetida": ([self.LINHA, self.LINHA], 36.0),
            "explica só": ([self.LINHA], 100.0),
            "passa do total": ([self.LINHA], 10.0),
            "mês inválido": ([{**self.LINHA, "competencia": "2025-13"}], 18.0),
            "código do IBGE": ([{**self.LINHA, "codigo_ibge": "42"}], 18.0),
            "sem o total": ([self.LINHA], None),
        }
        for trecho, (linhas, total) in casos.items():
            with self.subTest(trecho):
                conferencia = conferir_agregado(linhas, total)
                self.assertFalse(conferencia["aceito"])
                self.assertIn(trecho, " ".join(conferencia["erros"]))

    def test_regra_da_data_do_servico(self) -> None:
        self.assertEqual(aliquota_em(JOINVILLE, "20.01", date(2025, 12, 31)), 5)
        self.assertEqual(aliquota_em(JOINVILLE, "20.01", date(2026, 1, 1)), 2)
        self.assertIsNone(aliquota_em(JOINVILLE, "20.01", date(2010, 1, 1)))
        # Sem o histórico da lei, a regra de hoje não vale para o passado.
        self.assertIsNone(aliquota_em(SOROCABA, "17.01", date(2025, 6, 1)))


class TestPosicionamentoApi(TestArrecadacaoApi):
    def _ponto(self, dados: dict) -> dict:
        codigo = dados["cidade"]["codigo_ibge"]
        return next(p for p in dados["matriz"]["pontos"] if p["codigo_ibge"] == codigo)

    def test_joinville_nas_tres_formas_de_contar(self) -> None:
        for unidade, valor, lugar in (
            ("estabelecimento", 9681.27, 13),
            ("empresa_servicos", 19615.6, 12),
            ("ocupado", 1635.22, 15),
        ):
            dados = self._get("posicionamento", unidade=unidade)
            matriz, ponto = dados["matriz"], self._ponto(dados)
            self.assertEqual((matriz["n"], matriz["N"], matriz["ano"]), (33, 33, 2024))
            self.assertEqual((ponto["por_unidade"], ponto["posicao_unidade"]), (valor, lugar))
            self.assertEqual((ponto["por_habitante"], ponto["posicao_habitante"]), (776.91, 12))
            self.assertEqual(ponto["quadrante"], "MAIS_HABITANTE_MENOS_UNIDADE")

    def test_trocar_a_cidade_muda_a_referencia_e_nao_os_valores(self) -> None:
        joinville = self._get("posicionamento", unidade="empresa_servicos")["matriz"]
        outra = self._get("posicionamento", unidade="empresa_servicos", codigo_base=SOROCABA)
        self.assertEqual(outra["cidade"]["nome"], "Sorocaba")
        self.assertNotEqual(outra["matriz"]["mediana_unidade"], joinville["mediana_unidade"])
        medir = lambda m: {p["codigo_ibge"]: p["por_unidade"] for p in m["pontos"]}  # noqa: E731
        self.assertEqual(medir(outra["matriz"]), medir(joinville))
        # Conferido com o piloto da CP-03: 30º de 33 em Sorocaba.
        self.assertEqual(self._ponto(outra)["posicao_unidade"], 30)

    def test_cidade_de_fora_da_faixa_aparece_sem_posicao(self) -> None:
        dados = self._get("posicionamento", codigo_base=BLUMENAU)
        self.assertEqual(len(dados["matriz"]["pontos"]), 34)
        self.assertTrue(all(p["posicao_unidade"] is None for p in dados["matriz"]["pontos"]))
        self.assertIsNotNone(self._ponto(dados)["quadrante"])

    def test_poucas_cidades_nao_tem_posicao(self) -> None:
        dados = self._get("posicionamento", codigos_pares=f"{SOROCABA},{BLUMENAU}")
        self.assertIsNone(self._ponto(dados)["posicao_unidade"])

    def test_cidade_sem_dado_aparece_na_lista_e_nao_vira_zero(self) -> None:
        economia = json.loads(json.dumps(ler(CAMINHO_ECONOMIA)))
        economia["cidades"][SOROCABA]["2024"]["estabelecimentos"] = None
        with patch(
            "backend.arrecadacao_posicao.ler",
            side_effect=lambda c: economia if c == CAMINHO_ECONOMIA else ler(c),
        ):
            matriz = self._get("posicionamento")["matriz"]
        self.assertEqual((matriz["n"], matriz["N"], matriz["sem_dado"]), (32, 33, ["Sorocaba (SP)"]))

    def test_tributo_sem_pagador_nao_tem_matriz(self) -> None:
        for tributo in ("IPTU", "ITBI", "TAXAS"):
            dados = self._get("posicionamento", tributo=tributo)
            self.assertIsNone(dados["matriz"], tributo)
            self.assertTrue(dados["motivo_sem_matriz"], tributo)

    def test_codigo_invalido_e_cidade_fora_da_lista(self) -> None:
        for rota in ("posicionamento", "principal", "condicoes-iguais"):
            self._get(rota, status=422, codigo_base="abc")
            self._get(rota, status=404, codigo_base="9999999")

    def test_nao_chama_de_melhor_nem_recomenda(self) -> None:
        for rota in ("posicionamento", "principal", "condicoes-iguais"):
            texto = json.dumps(
                {k: v for k, v in self._get(rota).items() if k != "leitura"}, ensure_ascii=False
            ).lower()
            for termo in ("melhor", "recomend", "secretaria", "p80", "recuperável", "ganho"):
                self.assertNotIn(termo, texto, rota)

    def test_principal_e_total_nas_mesmas_cidades(self) -> None:
        dados = self._get("principal")
        total, so_imposto = dados["medidas"]["total"], dados["medidas"]["principal"]
        self.assertEqual((total["n"], so_imposto["n"], total["N"]), (32, 32, 33))
        self.assertEqual((total["valor"], total["posicao"]), (866.23, 12))
        self.assertEqual((so_imposto["valor"], so_imposto["mediana"]), (821.61, 747.85))
        for linha in dados["linhas"]:
            partes = linha["principal"] + linha["multas_e_juros"] + linha["divida_ativa"]
            self.assertAlmostEqual(partes, linha["total"], delta=0.02)
        self.assertEqual([s["cidade"] for s in dados["sem_dado"]], ["Belford Roxo (RJ)"])

    def test_condicoes_iguais_nao_mostra_valor(self) -> None:
        dados = self._get("condicoes-iguais")
        self.assertEqual(
            (dados["estado"], dados["encaminhamento"], dados["cidades_prontas"]),
            ("BLOQUEADO_DADOS", "BUSCAR_DADOS", 0),
        )
        self.assertNotIn("receita_igualada", json.dumps(dados))
        prontos = {r["id"]: r["n"] for r in dados["requisitos"]}
        self.assertEqual((prontos["total"], prontos["regra"], prontos["base"]), (32, 33, 0))
        mudanca = dados["regras_que_mudaram_depois"][0]
        self.assertEqual(mudanca["ato"], "Lei Complementar 733/2025")
        self.assertEqual({s["em_2025"] for s in mudanca["servicos"]}, {5})

    def test_todas_as_consultas_servem_para_outra_cidade(self) -> None:
        for rota in (
            "resumo", "serie", "comparacao", "economia", "mensal", "aliquotas", "investigacoes",
            "taxas", "base", "posicionamento", "principal", "condicoes-iguais", "prefeita",
        ):  # fmt: skip
            with self.subTest(rota):
                dados = self._get(rota, codigo_base=SOROCABA)
                self.assertEqual(dados["cidade"]["nome"], "Sorocaba")
                texto = json.dumps(dados.get("casos", []), ensure_ascii=False)
                self.assertNotIn("Joinville", texto)

    def test_ia_recebe_a_cidade_certa_sem_caso_emprestado(self) -> None:
        with self.Sessao() as db:
            joinville, sorocaba = casos_para_ia(db), casos_para_ia(db, SOROCABA)
            self.assertIsNone(casos_para_ia(db, "9999999"))
        self.assertEqual((sorocaba["cidade"], sorocaba["casos"]), ("Sorocaba", []))
        self.assertEqual([x["posicao"] for x in sorocaba["posicionamento"]["leituras"]], [29, 30, 32])
        self.assertEqual([x["posicao"] for x in joinville["posicionamento"]["leituras"]], [13, 12, 15])

    def test_ia_recebe_as_tres_clausulas(self) -> None:
        with (
            patch("backend.services.assistant._obter_chave_llm", return_value="chave"),
            patch("urllib.request.urlopen", side_effect=TimeoutError) as envio,
        ):
            for pasta, pergunta, recebe in (
                ("SEFAZ", "Como está o ISS?", True),
                ("SED", "Como está a creche?", False),
            ):
                self.client.post(
                    "/api/v1/assistant/chat", json={"pergunta": pergunta, "pasta_sigla": pasta}
                )
                corpo = json.loads(envio.call_args.args[0].data)
                instrucao = corpo["system_instruction"]["parts"][0]["text"]
                self.assertEqual(DIRETRIZ_IA in instrucao, recebe)
                self.assertEqual(DIRETRIZ_CP03 in instrucao, recebe)
                self.assertIn(DIRETRIZ_CIDADE, instrucao)


class TestTextosGuardados(unittest.TestCase):
    def test_textos_aprovados_nao_mudaram_e_estao_nas_instrucoes(self) -> None:
        self.assertEqual(DIRETRIZES_ARRECADACAO, "CP-01 v1.0, CP-02 v1.0, CP-03 v1.0")
        for nome, (caminho, resumo) in CLAUSULAS.items():
            self.assertEqual(hashlib.sha256(caminho.read_bytes()).hexdigest(), resumo, nome)
            for arquivo in ("CLAUDE.md", "AGENTS.md"):
                instrucoes = (RAIZ / arquivo).read_text("utf-8")
                self.assertTrue(caminho.relative_to(RAIZ).as_posix() in instrucoes, (arquivo, nome))
                self.assertTrue(nome in instrucoes, (arquivo, nome))


del TestArrecadacaoApi

if __name__ == "__main__":
    unittest.main()
