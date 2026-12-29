"""Testes do Colegiado: resposta sobre todas as Pastas, com fonte e número conferidos pelo servidor."""

from __future__ import annotations

import json
import os
import re
import unittest
from unittest import mock

from fastapi.testclient import TestClient

from backend.main import app
from backend.services import colegiado
from backend.services.colegiado import _conferir_texto, _fonte, responder_colegiado

PRIORIDADES = {
    "titulo": "Prioridades sugeridas para 2027",
    "situacao": "São sugestões do sistema.",
    "itens": ["Prevenção do suicídio (Pasta SES): 26º de 33 cidades do mesmo porte."],
}


class IaDeTeste:
    """No lugar do Gemini: a primeira chamada escolhe as fichas, e as outras respondem."""

    def __init__(self, *respostas: object, escolha: object = None) -> None:
        self.escolha = {"pastas": [], "fichas": []} if escolha is None else escolha
        self.respostas = list(respostas)
        self.pedidos: list[str] = []
        self.instrucoes: list[str] = []

    def __call__(self, instrucoes: str, pedido: str, *_: object, **__: object) -> str | None:
        self.instrucoes.append(instrucoes)
        self.pedidos.append(pedido)
        if len(self.pedidos) == 1:
            return json.dumps(self.escolha) if self.escolha is not False else None
        resposta = self.respostas.pop(0)
        if callable(resposta):
            resposta = resposta(pedido)
        return None if resposta is None else json.dumps(resposta)


def numero_da_fonte(pedido: str, titulo: str) -> int:
    achado = re.search(rf'^\[(\d+)\] .*"titulo": "{re.escape(titulo)}"', pedido, re.MULTILINE)
    assert achado, f"fonte não encontrada: {titulo}"
    return int(achado.group(1))


def resposta(texto: str, pastas: list[dict] | None = None, falta: list[dict] | None = None) -> dict:
    return {"resposta": texto, "pastas": pastas or [], "falta": falta or []}


def perguntar(ia: IaDeTeste, pergunta: str = "O que levar à reunião?", **contexto: object) -> dict:
    with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "ficticia"}), mock.patch.object(
        colegiado, "chamar_gemini_json", ia
    ):
        return responder_colegiado(pergunta, **contexto)


class TestResposta(unittest.TestCase):
    def test_fontes_sao_renumeradas_pela_ordem_de_aparicao(self) -> None:
        def responder(pedido: str) -> dict:
            n = numero_da_fonte(pedido, "Prioridades")
            return resposta(
                f"A prevenção do suicídio vem primeiro [{n}].",
                [{"sigla": "SES", "texto": f"Está em 26º de 33 cidades [{n}]."}, {"sigla": "SAS", "texto": "Pode ajudar."}],
                [{"texto": "Plano de prevenção", "pasta": "SES"}, {"texto": "Custo", "pasta": "XYZ"}],
            )

        r = perguntar(IaDeTeste(responder), prioridades=PRIORIDADES)
        self.assertEqual(r["modo"], "LLM")
        self.assertEqual(r["resposta"], "A prevenção do suicídio vem primeiro [1].")
        self.assertEqual([(p["sigla"], p["sugestao"]) for p in r["pastas"]], [("SES", False), ("SAS", True)])
        self.assertEqual([f["titulo"] for f in r["fontes"]], ["Prioridades"])
        self.assertEqual([f["pasta"] for f in r["falta"]], ["SES", None])

    def test_numero_sem_fonte_gera_nova_tentativa_e_depois_sai(self) -> None:
        errada = resposta("Há assunto urgente. Faltam 98.765 vagas em creches [1].")
        ia = IaDeTeste(errada, errada)
        r = perguntar(ia)
        self.assertEqual(len(ia.pedidos), 3)
        self.assertIn("98765", ia.pedidos[2])
        self.assertEqual(r["resposta"], "Há assunto urgente.")

    def test_se_nada_passa_na_conferencia_a_tela_recebe_o_aviso(self) -> None:
        errada = resposta("Faltam 98.765 vagas.")
        r = perguntar(IaDeTeste(errada, errada))
        self.assertEqual(r["modo"], "SEM_IA")
        self.assertNotIn("98.765", r["resposta"])

    def test_escolha_que_falha_usa_a_busca_por_palavras(self) -> None:
        ia = IaDeTeste(resposta("Não há dado."), escolha=False)
        perguntar(ia, "Quantas crianças estão na fila de espera por creche?")
        self.assertRegex(ia.pedidos[1], r'"titulo": "[^"]*creche')

    def test_ficha_inventada_na_escolha_e_ignorada(self) -> None:
        r = perguntar(IaDeTeste(resposta("Não há dado."), escolha={"pastas": ["XYZ"], "fichas": ["NAO-EXISTE"]}))
        self.assertEqual(r["modo"], "LLM")

    def test_conversa_anterior_vai_sem_os_numeros_das_fontes(self) -> None:
        ia = IaDeTeste(resposta("Não há dado."))
        perguntar(ia, "E na saúde?", historico=[{"pergunta": "Como estão as creches?", "resposta": "Há fila [2]."}])
        self.assertIn("Resposta: Há fila.", ia.pedidos[1])

    def test_diretriz_da_arrecadacao_so_quando_o_assunto_e_esse(self) -> None:
        com = perguntar(IaDeTeste(resposta("Não há dado.")), "Como aumentar a arrecadação do IPTU?")
        sem = perguntar(IaDeTeste(resposta("Não há dado.")), "Como está a fila das creches?")
        self.assertIn("CP-01", com["diretriz"])
        self.assertIsNone(sem["diretriz"])

    def test_sem_ia_ou_sem_limite_nao_chama_o_gemini(self) -> None:
        ia = IaDeTeste()
        self.assertEqual(perguntar(ia, permitir_llm=lambda: False)["modo"], "SEM_IA")
        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "", "LLM_API_KEY": ""}), mock.patch.object(
            colegiado, "chamar_gemini_json", ia
        ):
            self.assertEqual(responder_colegiado("O que levar?")["modo"], "SEM_IA")
        self.assertEqual(ia.pedidos, [])

    def test_ia_sem_resposta_vira_aviso(self) -> None:
        self.assertEqual(perguntar(IaDeTeste(None))["modo"], "SEM_IA")

    def test_dado_congelado_nao_entra_na_lista_de_posicoes(self) -> None:
        from backend.services.dados_desatualizados import dado_congelado
        from backend.services.indicadores_pasta import listar_indicadores

        posicoes = json.dumps(colegiado._fonte_de_posicoes().conteudo, ensure_ascii=False)
        congelados = [
            i["nome"] for s in colegiado.NOMES_PASTAS for i in listar_indicadores(s) if dado_congelado(i["id"])
        ]
        self.assertTrue(congelados)
        for nome in congelados:
            self.assertNotIn(f"{nome} (Pasta", posicoes)


class TestConferencia(unittest.TestCase):
    fontes = [
        _fonte("ficha", "Creches", "Relatório", {"fila": "4.713 crianças em 2026"}, pasta="SED"),
        _fonte("ficha", "Fila única", "Prefeitura", {"texto": "atendeu 1.250 famílias"}, outra_cidade="Curitiba"),
        _fonte("indicador", "Área de risco", "IBGE", {"valor": 12.5}, desatualizada=True),
    ]

    def conferir(self, texto: str) -> tuple[str, list[str]]:
        return _conferir_texto(texto, self.fontes, set())

    def test_troca_a_fonte_errada_quando_so_uma_tem_o_numero(self) -> None:
        texto, problemas = self.conferir("Havia 4.713 crianças na fila em 2026 [2].")
        self.assertEqual((texto, problemas), ("Havia 4.713 crianças na fila em 2026 [1].", []))

    def test_exemplo_de_fora_leva_o_nome_da_cidade(self) -> None:
        self.assertIn("(exemplo de Curitiba) [2]", self.conferir("A fila única atendeu 1.250 famílias [2].")[0])
        self.assertIn("(como em Curitiba) [2]", self.conferir("A educação cuida da fila [2].")[0])
        self.assertNotIn("como em", self.conferir("Curitiba usa a fila única [2].")[0])

    def test_dado_desatualizado_precisa_dizer_que_e(self) -> None:
        self.assertEqual(self.conferir("A área de risco é de 12,5 [3].")[0], "")
        self.assertTrue(self.conferir("A área de risco é de 12,5, dado desatualizado [3].")[0])

    def test_fonte_que_nao_existe_sai_do_texto(self) -> None:
        self.assertEqual(self.conferir("Há fila nas creches [99].")[0], "Há fila nas creches.")

    def test_mediana_vira_cidade_do_meio(self) -> None:
        self.assertIn("cidade do meio", self.conferir("Fica abaixo da mediana [1].")[0])


class TestEndereco(unittest.TestCase):
    def setUp(self) -> None:
        self.cliente = TestClient(app)
        # Os casos vêm do banco, que num ambiente novo ainda não tem tabelas.
        casos = mock.patch("backend.main.casos_para_ia", return_value=None)
        self.casos = casos.start()
        self.addCleanup(casos.stop)

    def pedir(self, **corpo: object):
        return self.cliente.post("/api/v1/assistant/colegiado", json={"pergunta": "O que levar?", **corpo})

    def test_devolve_a_resposta_no_formato_da_tela(self) -> None:
        with mock.patch.dict(os.environ, {"GEMINI_API_KEY": "ficticia"}), mock.patch.object(
            colegiado, "chamar_gemini_json", IaDeTeste(resposta("Não há dado."))
        ):
            r = self.pedir(prioridades_da_tela=PRIORIDADES)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["resposta"], "Não há dado.")
        self.casos.assert_called_once()

    def test_outra_cidade_e_recusada(self) -> None:
        self.assertEqual(self.pedir(cidade_ibge="4106902").status_code, 422)

    def test_com_os_codigos_ligados_exige_o_codigo(self) -> None:
        with mock.patch.dict(os.environ, {"EXIGIR_CODIGOS": "sim", "ASSISTENTE_CODIGO": "codigo-de-teste-123"}):
            self.assertEqual(self.pedir().status_code, 401)


if __name__ == "__main__":
    unittest.main()
