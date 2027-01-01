"""Rodada ISS05E: linhas de investigação, práticas declaradas, leituras do ISS e conector da NFS-e.

Os casos fictícios da pesquisa (`piloto_sintetico.py` e `teste_gate.py`) entram aqui contra o código do
sistema. As cidades A, B e C não existem.
"""

from __future__ import annotations

import os
import re
import unittest
from types import SimpleNamespace
from unittest import mock

import requests

from backend.arrecadacao_investigacoes import casos_para_ia
from backend.arrecadacao_praticas import governanca_ti_para_ia
from backend.services import parametros_nfse
from backend.services.arrecadacao_complementos import ler
from backend.services.arrecadacao_investigacoes import CAMINHO_CASOS
from backend.services.clausula_cp01 import mudar_situacao, validar_caso
from backend.services.condicoes_iguais import igualar, somar_igualadas
from backend.services.praticas_municipais import (
    CAMINHO_DECLARADAS,
    CAMINHO_DOCUMENTADAS,
    CAMINHO_EVENTOS,
    CAMINHO_FICHAS_TI,
    TIPOS_DE_DOCUMENTO,
    comparar_resposta,
    validar_ficha_ti,
)
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi

JOINVILLE, SOROCABA, SERRA, BLUMENAU = "4209102", "3552205", "3205002", "4202404"


def pergunta(codigo: str) -> dict:
    return next(p for p in ler(CAMINHO_DECLARADAS)["perguntas"] if p["codigo"] == codigo)


class TestPraticas(unittest.TestCase):
    def test_uma_resposta_por_cidade_e_so_da_lista(self) -> None:
        documento = ler(CAMINHO_DECLARADAS)
        self.assertEqual(len({p["codigo"] for p in documento["perguntas"]}), 42)
        for p in documento["perguntas"]:
            for bloco in (p, p["pergunta_parecida"] or {"respostas": {}}):
                for codigo, resposta in bloco["respostas"].items():
                    self.assertRegex(codigo, r"^\d{7}$")
                    # Lista fechada: nada de texto livre, e-mail, CPF ou telefone.
                    self.assertLessEqual(len(resposta), 125)
                    self.assertIsNone(re.search(r"@|\d{3}\.\d{3}|\d{8,}", resposta))

    def test_rotina_de_queda_confere_com_a_pesquisa(self) -> None:
        p = pergunta("M04Q01000")
        r = comparar_resposta(p, JOINVILLE, list(p["respostas"]) + [SERRA])
        self.assertEqual(r["resposta"], "Não")
        self.assertEqual([len(o["cidades"]) for o in r["outras"]], [17, 4, 1])
        self.assertTrue(r["diferente"])
        self.assertEqual(p["respostas"][SOROCABA], "Sim, manualmente")
        self.assertEqual(
            (r["estado"]["n"], sorted(r["estado"]["contagem"].values())), (294, [74, 80, 140])
        )

    def test_sem_resposta_nunca_vira_nao(self) -> None:
        p = pergunta("M04Q01000")
        r = comparar_resposta(p, SERRA, list(p["respostas"]) + [SERRA])
        self.assertIsNone(r["resposta"])
        self.assertIsNone(r["diferente"])
        # A contagem de Santa Catarina foi feita sem Joinville: não serve para outra cidade.
        self.assertIsNone(r["estado"])

    def test_opcoes_diferentes_nao_se_somam(self) -> None:
        separadas = {
            p["codigo"] for p in ler(CAMINHO_DECLARADAS)["perguntas"] if p["pergunta_parecida"]
        }
        # Cinco têm outro texto em São Paulo; três têm o mesmo texto e outras opções de resposta.
        self.assertEqual(
            separadas,
            {"M07Q00630", "M07Q02320", "M07Q03500", "M07Q03600", "M07Q04100"}
            | {"M07Q00100", "M07Q01000", "M04Q02800"},
        )
        plano = comparar_resposta(pergunta("M07Q00100"), JOINVILLE, list(pergunta("M07Q00100")["respostas"]))
        self.assertEqual((plano["resposta"], plano["n"], plano["diferente"]), ("Não possui", 15, False))

    def test_documento_tem_tipo_limite_e_fonte(self) -> None:
        casos = {c["id"] for c in ler(CAMINHO_CASOS)["casos"]}
        for p in ler(CAMINHO_DOCUMENTADAS)["praticas"]:
            with self.subTest(p["id"]):
                self.assertIn(p["tipo"], TIPOS_DE_DOCUMENTO)
                self.assertTrue(p["limite"] and p["texto"])
                self.assertTrue(p["url"].startswith("https://"))
                self.assertTrue(set(p["casos"]) <= casos)

    def test_ficha_de_tecnologia_exige_fonte_e_descarte(self) -> None:
        codigos = [p["codigo"] for p in ler(CAMINHO_DECLARADAS)["perguntas"]]
        fichas = ler(CAMINHO_FICHAS_TI)["fichas"]
        self.assertEqual(len(fichas), 7)
        for f in fichas:
            self.assertEqual(validar_ficha_ti(f, codigos), [], f["id"])
        self.assertIn("sem refuta", validar_ficha_ti({**fichas[0], "refuta": ""}, codigos))
        self.assertIn(
            "informação posterior sem fonte", validar_ficha_ti({**fichas[0], "fontes": []}, codigos)
        )


class TestLinhasDeInvestigacao(unittest.TestCase):
    def setUp(self) -> None:
        self.casos = {c["id"]: c for c in ler(CAMINHO_CASOS)["casos"]}
        # As linhas do IPTU têm testes próprios em test_rodada_v39.py.
        self.linhas = {k: c for k, c in self.casos.items() if c.get("parte_de") and k.startswith("iss")}

    def test_hipoteses_sem_duplicar_o_caso_do_iss(self) -> None:
        codigos = sorted(c["codigo"] for k, c in self.casos.items() if c.get("codigo") and k.startswith("iss"))
        self.assertEqual(
            codigos,
            ["ISS-H01", "ISS-H02", "ISS-H02a", "ISS-H03", "ISS-H04", "ISS-H05", "ISS-H06", "ISS-H07", "ISS-H08"],
        )
        self.assertEqual(self.casos["iss"]["codigo"], "ISS-H01")
        self.assertEqual(self.casos["iss_queda_notas"]["parte_de"], "iss_malha")
        for caso in self.linhas.values():
            self.assertIn(caso["parte_de"], self.casos)

    def test_toda_linha_pode_ser_descartada_e_nao_promete_ganho(self) -> None:
        for id_, caso in self.linhas.items():
            with self.subTest(id_):
                self.assertTrue(caso["refuta"] and caso["medida"] and caso["falta"])
                self.assertIn(caso["cp01"]["evidencia"], ("E0", "E1"))
                self.assertEqual(caso["cp01"]["encaminhamento"], "BUSCAR_DADOS")
                texto = " ".join([caso["sinal"], caso["pergunta"], *(c["texto"] for c in caso["caminhos"])])
                self.assertNotRegex(texto, r"R\$|milh")

    def test_sinal_declarado_nao_vira_plano(self) -> None:
        caso = {**self.linhas["iss_queda_notas"], "numeros": [{}]}
        self.assertEqual(validar_caso(caso), [])
        with self.assertRaises(ValueError):
            mudar_situacao(
                caso, "causa_confirmada", "E1", "As outras cidades têm", "2026-12-29",
                encaminhamento="PLANO_ACAO",
            )

    def test_datas_dos_eventos(self) -> None:
        for eventos in ler(CAMINHO_EVENTOS).values():
            for e in eventos:
                self.assertRegex(e["inicio"], r"^\d{4}-\d{2}-\d{2}$")
                self.assertTrue(e["fim"] is None or e["fim"] >= e["inicio"])
                self.assertTrue(e["url"].startswith("https://"))


class TestCondicoesIguaisDaPesquisa(unittest.TestCase):
    """Os nove casos fictícios de equalização da ISS05D, na conta do sistema."""

    def conta(self, base, devido, pago, regra=True):  # noqa: ANN001, ANN201
        linha = {
            "base_declarada": base, "imposto_devido": devido, "imposto_pago": pago, "regime": "ORDINARIO",
        }
        return igualar(linha, 3, regra_homologada=regra, conferido=True)

    def test_casos_validos(self) -> None:
        casos = [
            (1_000_000, 20_000, 18_000, 1000, 100, 27, 270),
            (1_200_000, 60_000, 54_000, 1200, 120, 27, 270),
            (1_000_000, 20_000, 20_000, 1000, 100, 30, 300),
        ]
        for base, devido, pago, populacao, pagadores, por_hab, por_pagador in casos:
            soma = somar_igualadas([self.conta(base, devido, pago)], populacao, pagadores)
            self.assertAlmostEqual(soma["por_habitante"], por_hab)
            self.assertAlmostEqual(soma["por_pagador"], por_pagador)

    def test_casos_bloqueados(self) -> None:
        for nome, resultado in {
            "pago maior que devido": self.conta(1_000_000, 20_000, 21_000),
            "sem base": self.conta(None, 20_000, 18_000),
            "regra não conferida": self.conta(1_000_000, 20_000, 18_000, regra=False),
            "sem imposto devido": self.conta(0, 0, 0),
        }.items():
            with self.subTest(nome):
                self.assertEqual(resultado["estado"], "BLOQUEADO_DADOS")
                self.assertIsNone(resultado["receita_igualada"])
        sem_pagadores = somar_igualadas([self.conta(1_000_000, 20_000, 18_000)], 1000, 0)
        self.assertIsNone(sem_pagadores["por_pagador"])


class TestConectorNfse(unittest.TestCase):
    def simular(self, codigo: int, corpo: bytes = b"{}"):  # noqa: ANN201
        chamadas = []

        def transporte(url, **opcoes):  # noqa: ANN001, ANN003, ANN202
            chamadas.append((url, opcoes))
            return SimpleNamespace(status_code=codigo, content=corpo, text=corpo.decode())

        return transporte, chamadas

    def test_desligado_sem_certificado(self) -> None:
        with mock.patch.dict(os.environ, {"NFSE_CERTIFICADO": "", "NFSE_CHAVE": ""}), mock.patch.object(
            requests, "get", side_effect=AssertionError("não pode sair pedido")
        ):
            r = parametros_nfse.consultar("convenio", municipio=JOINVILLE)
        self.assertEqual((r.estado, r.conteudo), ("DESLIGADO", None))

    def test_resposta_guardada_como_veio_e_marcada_como_simulada(self) -> None:
        transporte, chamadas = self.simular(200, b'{"qualquer": 5}')
        r = parametros_nfse.consultar(
            "aliquota", transporte=transporte, municipio=JOINVILLE, servico="010101", competencia="2025-12"
        )
        self.assertEqual((r.natureza, r.estado), ("simulada", "RECEBIDO_SEM_CONFERIR"))
        self.assertEqual(r.conteudo, '{"qualquer": 5}')
        self.assertEqual(len(r.sha256), 64)
        self.assertTrue(chamadas[0][0].endswith("/parametrizacao/4209102/010101/2025-12/aliquota"))
        self.assertFalse(chamadas[0][1]["allow_redirects"])

    def test_recusa_e_queda_nao_viram_dado(self) -> None:
        for codigo, estado in ((401, "SEM_ACESSO"), (403, "SEM_ACESSO"), (503, "ERRO"), (302, "ERRO")):
            r = parametros_nfse.consultar("convenio", transporte=self.simular(codigo)[0], municipio=JOINVILLE)
            self.assertEqual((r.estado, r.conteudo), (estado, None))

        def sem_certificado(url, **_):  # noqa: ANN001, ANN003, ANN202
            raise requests.exceptions.SSLError

        r = parametros_nfse.consultar("convenio", transporte=sem_certificado, municipio=JOINVILLE)
        self.assertEqual(r.estado, "SEM_ACESSO")

    def test_so_consultas_permitidas(self) -> None:
        for proibida in ("beneficio", "excecoes", "nfse"):
            with self.assertRaises(ValueError):
                parametros_nfse.endereco(proibida, "producao", municipio=JOINVILLE)
        with self.assertRaises(ValueError):
            parametros_nfse.endereco("convenio", "producao", municipio="../4209")
        with self.assertRaises(ValueError):
            parametros_nfse.endereco("aliquota", "producao", municipio=JOINVILLE)

    def test_catorze_cenarios_da_pesquisa(self) -> None:
        completo = {e: True for e in parametros_nfse.EXIGENCIAS}
        liberada = parametros_nfse.comparacao_liberada(completo)
        self.assertEqual((liberada["estado"], liberada["publicar"]), ("CONTA_PARA_REVISAO", False))
        cenarios = [{**completo, e: False} for e in completo]
        cenarios += [
            {"vigencia_legal": True},
            {**completo, "ambiente_real_autorizado": False},
            {**completo, "base_declarada": None},
        ]
        for provas in cenarios:
            r = parametros_nfse.comparacao_liberada(provas)
            self.assertEqual(r["estado"], "BLOQUEADO_DADOS")
            self.assertTrue(r["falta"])


class TestIss05eApi(TestArrecadacaoApi):
    def test_caso_traz_praticas_e_cidades_em_estudo(self) -> None:
        dados = self._get("investigacoes")
        queda = next(c for c in dados["casos"] if c["id"] == "iss_queda_notas")
        self.assertIn('declarou "Não"', queda["sinal"])
        self.assertEqual((queda["praticas_declaradas"][0]["n"], queda["praticas_declaradas"][0]["N"]), (22, 32))
        self.assertTrue(all(p["limite"] for p in queda["praticas_documentadas"]))
        estudo = {c["codigo_ibge"]: c for c in dados["cidades_em_estudo"]["cidades"]}
        # Os mesmos valores da pesquisa ISS-04E, calculados daqui.
        self.assertEqual(
            (estudo[SOROCABA]["iss_por_habitante"], estudo[SOROCABA]["principal_por_habitante"]),
            (1174.73, 1132.03),
        )
        self.assertEqual(estudo[JOINVILLE]["principal_por_habitante"], 821.61)
        self.assertIsNone(estudo[SERRA]["rotina_de_queda"])

    def test_praticas_por_dimensao(self) -> None:
        fiscal = self._get("praticas")
        self.assertEqual((len(fiscal["perguntas"]), fiscal["cidades_com_resposta"]), (20, 23))
        self.assertEqual(fiscal["fichas"], [])
        self.assertEqual(len(fiscal["sem_resposta"]), 10)
        ti = self._get("praticas", dimensao="ti")
        self.assertEqual((len(ti["perguntas"]), len(ti["fichas"])), (22, 7))
        # As seis de segurança que Joinville não respondeu ficam sem comparação.
        self.assertEqual(sum(p["diferente"] is None for p in ti["perguntas"]), 6)
        self.assertFalse({"nota", "pontos", "posicao"} & set(ti["perguntas"][0]))

    def test_outra_cidade_nao_recebe_ficha_de_joinville(self) -> None:
        outra = self._get("praticas", dimensao="ti", codigo_base=SOROCABA)
        self.assertEqual(outra["fichas"], [])
        self.assertTrue(all(p["estado"] is None for p in outra["perguntas"]))
        self.assertIsNone(governanca_ti_para_ia(SOROCABA))
        self.assertEqual(self._get("mensal", codigo_base=SOROCABA)["eventos"], [])

    def test_leituras_do_iss_sem_zero_no_lugar_do_que_falta(self) -> None:
        dados = self._get("condicoes-iguais")
        leituras = {x["id"]: x for x in dados["leituras"]}
        self.assertEqual((leituras["observada"]["valor"], leituras["observada"]["posicao"]), (866.23, 12))
        self.assertEqual(leituras["por_registrada"]["ordem"], "menor")
        for x in leituras.values():
            self.assertEqual(x["valor"] is None, x["situacao"] == "falta")
            self.assertTrue(x["nota"])
        self.assertEqual((dados["piloto"]["prontas"], dados["piloto"]["combinacoes"]), (0, 36))

    def test_eventos_do_mes_a_mes(self) -> None:
        self.assertEqual(len(self._get("mensal", tributo="ISS")["eventos"]), 4)
        self.assertEqual(self._get("mensal", tributo="ITBI")["eventos"], [])

    def test_ia_recebe_nomes_e_nao_codigos(self) -> None:
        self._get("investigacoes")
        with self.Sessao() as db:
            casos = {c["id"]: c for c in casos_para_ia(db)["casos"]}
        outras = casos["iss_queda_notas"]["praticas_declaradas"][0]["outras_cidades"]
        self.assertIn("Sorocaba", outras[1]["cidades"])
        self.assertEqual(governanca_ti_para_ia(JOINVILLE)["fichas"][0]["declarado_em_2024"], "Não")


if __name__ == "__main__":
    unittest.main()
