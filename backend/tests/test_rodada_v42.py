"""Rodada v4.2: como quatro cidades trabalham o ISS, sem nota e sem confundir silêncio com falta."""

from __future__ import annotations

import json
import unittest

from backend.arrecadacao_investigacoes import casos_para_ia
from backend.services.arrecadacao_complementos import ler
from backend.services.assistant import PROMPT_NAO_SABEMOS
from backend.services.praticas_municipais import (
    CAMINHO_DECLARADAS,
    CAMINHO_DOCUMENTADAS,
    CAMINHO_FUNCOES,
    funcoes_por_cidade,
)
from backend.tests.test_arrecadacao_api import TestArrecadacaoApi

JOINVILLE, SAO_BERNARDO, SOROCABA, SAO_JOSE = "4209102", "3548708", "3552205", "3549904"


def funcoes() -> dict[str, dict]:
    lista = funcoes_por_cidade(
        ler(CAMINHO_FUNCOES), ler(CAMINHO_DOCUMENTADAS)["praticas"], ler(CAMINHO_DECLARADAS)
    )
    return {f["id"]: f for f in lista}


class TestFuncoes(unittest.TestCase):
    def test_catalogo_e_documentos_sem_repeticao(self) -> None:
        praticas = ler(CAMINHO_DOCUMENTADAS)["praticas"]
        ids = [p["id"] for p in praticas]
        self.assertEqual(len(ids), len(set(ids)))
        # O mesmo documento, na mesma cidade e página, não entra duas vezes com o mesmo texto.
        chaves = [(p["cidade"], p["url"], p["texto"]) for p in praticas]
        self.assertEqual(len(chaves), len(set(chaves)))
        catalogo = {f["id"] for f in ler(CAMINHO_FUNCOES)["funcoes"]}
        self.assertEqual(len(catalogo), 18)
        for p in praticas:
            self.assertLessEqual(set(p.get("funcoes", [])), catalogo, p["id"])

    def test_toda_cidade_tem_documento_ou_nao_sabemos(self) -> None:
        for f in funcoes().values():
            com = {r["cidade"] for r in f["registros"]}
            self.assertEqual(com | set(f["sem_documento"]), {JOINVILLE, SAO_BERNARDO, SOROCABA, SAO_JOSE})
            self.assertFalse(com & set(f["sem_documento"]))
            self.assertTrue(all(r["limite"] and r["tipo"] for r in f["registros"]))

    def test_resposta_literal_de_2024(self) -> None:
        queda = [r for r in funcoes()["F16"]["registros"] if r["url"] is None]
        self.assertEqual({r["data"] for r in queda}, {"2024"})
        textos = {r["cidade"]: r["texto"] for r in queda}
        self.assertIn('"Não"', textos[JOINVILLE])
        self.assertIn('"Sim, manualmente"', textos[SOROCABA])

    def test_cidade_sem_resposta_nunca_vira_nao(self) -> None:
        declaradas = json.loads(json.dumps(ler(CAMINHO_DECLARADAS)))
        pergunta = next(p for p in declaradas["perguntas"] if p["codigo"] == "M04Q01000")
        del pergunta["respostas"][JOINVILLE]
        lista = funcoes_por_cidade(ler(CAMINHO_FUNCOES), [], declaradas)
        queda = next(f for f in lista if f["id"] == "F16")
        self.assertIn(JOINVILLE, queda["sem_documento"])

    def test_edital_e_contrato_dizem_que_nao_provam_uso(self) -> None:
        for p in ler(CAMINHO_DOCUMENTADAS)["praticas"]:
            if p["id"].startswith("SBC-ED-"):
                self.assertIn("não mostra o que a cidade usa hoje", p["limite"])
            if p["tipo"] in ("CONTRATADO", "DEMONSTRACAO"):
                self.assertRegex(p["limite"], "usad|em uso")

    def test_a_declaracao_dos_bancos_ja_existia_em_sao_bernardo(self) -> None:
        # A pesquisa lia só a exigência do edital; o mesmo documento conta declarações desde 2019.
        tipos = {r["tipo"] for r in funcoes()["F07"]["registros"] if r["cidade"] == SAO_BERNARDO}
        self.assertEqual(tipos, {"Exigência de edital", "Número informado pela cidade"})


class TestComoFazemApi(TestArrecadacaoApi):
    def test_estudo_sem_nota_e_so_para_joinville(self) -> None:
        dados = self._get("como-fazem")
        self.assertEqual((len(dados["funcoes"]), len(dados["cidades"]), len(dados["sistemas"])), (18, 4, 5))
        texto = json.dumps(dados, ensure_ascii=False).lower()
        for palavra in ("nota final", "ranking", "pagador", "potencial"):
            self.assertFalse(palavra in texto, palavra)
        # Outra cidade não herda o estudo nem os casos.
        self.assertIsNone(self._get("como-fazem", codigo_base=SOROCABA))

    def test_numero_do_edital_nao_troca_a_receita_oficial(self) -> None:
        detalhe = self._get("como-fazem")["cidade_em_detalhe"]
        self.assertEqual(detalhe["receita_declarada"], 900_599_471.89)
        estudo = {c["codigo_ibge"]: c for c in self._get("investigacoes")["cidades_em_estudo"]["cidades"]}
        self.assertEqual(estudo[SAO_BERNARDO]["iss_por_habitante"], 1117.64)

    def test_ia_recebe_nao_sabemos_por_extenso(self) -> None:
        # Só com o nome da cidade, a IA respondia "não mede" onde falta documento.
        with self.Sessao() as db:
            funcoes_da_ia = casos_para_ia(db)["como_as_cidades_fazem"]["funcoes"]
        frases = [f for x in funcoes_da_ia for f in x["nao_sabemos"]]
        self.assertTrue(frases)
        self.assertTrue(all(f.startswith("Não sabemos se ") for f in frases))
        self.assertIn("'Não sabemos se'", PROMPT_NAO_SABEMOS)


if __name__ == "__main__":
    unittest.main()
