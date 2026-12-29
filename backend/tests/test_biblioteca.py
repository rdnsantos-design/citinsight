"""Testes da biblioteca de fichas por Pasta."""

from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from backend.services import assistant

from backend.services.biblioteca import (
    BIBLIOTECA_DIR,
    FichaInvalida,
    buscar_fichas,
    carregar_fichas,
    conferir_citacoes,
    ler_ficha,
)


PASTAS_COM_BIBLIOTECA = ("SED", "SES", "SEINFRA", "SAMA", "SITEC", "CAJ", "SEPROT", "SAS", "SEFAZ")


class TestFichas(unittest.TestCase):
    def test_todas_as_fichas_seguem_o_modelo(self) -> None:
        for pasta in (p for p in BIBLIOTECA_DIR.iterdir() if p.is_dir()):
            sigla = pasta.name.upper()
            fichas = carregar_fichas(sigla)
            self.assertTrue(fichas, sigla)
            ids = [ficha.id for ficha in fichas]
            self.assertEqual(len(ids), len(set(ids)))
            for ficha in fichas:
                self.assertTrue(ficha.id.startswith(f"{sigla}-"), ficha.id)

    def test_boa_pratica_declara_resultado_medido(self) -> None:
        for ficha in (f for pasta in PASTAS_COM_BIBLIOTECA for f in carregar_fichas(pasta)):
            if ficha.prateleira == "boa_pratica":
                acao = dict(ficha.secoes)["Ação executada + Resultado medido"]
                self.assertIn("**Resultado medido:**", acao, ficha.id)

    def test_fichas_nao_usam_secretarias(self) -> None:
        for ficha in (f for pasta in PASTAS_COM_BIBLIOTECA for f in carregar_fichas(pasta)):
            texto = " ".join([ficha.titulo, *(corpo for _, corpo in ficha.secoes)])
            self.assertNotIn("Secretarias", texto, ficha.id)

    def test_pasta_sem_biblioteca_ou_sigla_invalida(self) -> None:
        self.assertEqual(carregar_fichas("PGM"), ())
        self.assertEqual(carregar_fichas("../SED"), ())

    def test_recusa_ficha_sem_fonte(self) -> None:
        original = next((BIBLIOTECA_DIR / "sed").glob("*.md")).read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory() as pasta:
            caminho = Path(pasta) / "x.md"
            for campo in ("fonte", "url"):
                linhas = [l for l in original.splitlines() if not l.startswith(f"{campo}:")]
                caminho.write_text("\n".join(linhas), encoding="utf-8")
                with self.assertRaises(FichaInvalida):
                    ler_ficha(caminho)


class TestBusca(unittest.TestCase):
    def test_encontra_a_ficha_certa_com_palavras_do_dia_a_dia(self) -> None:
        for pergunta, esperada in (
            ("Quantas crianças estão na fila de creche hoje?", "SED-02"),
            ("O que Sobral fez para melhorar o Ideb?", "SED-07"),
            ("As famílias podem entrar na justiça por vaga?", "SED-10"),
            ("Vagas para bebês", "SED-02"),
            ("Quantas crianças sabem ler no 2º ano?", "SED-03"),
        ):
            with self.subTest(pergunta=pergunta):
                self.assertIn(esperada, [f.id for f in buscar_fichas(pergunta, "SED")])

    def test_encontra_a_ficha_certa_da_saude(self) -> None:
        for pergunta, esperada in (
            ("Quantas pessoas esperam por reumatologista?", "SES-02"),
            ("Quantos pacientes faltam às consultas?", "SES-04"),
            ("Quantos bebês morreram em 2024?", "SES-05"),
            ("As crianças estão com a vacina em dia?", "SES-06"),
            ("Como outras cidades aumentaram a vacinação?", "SES-18"),
            ("Como trazer mais gestantes ao pré-natal?", "SES-19"),
            ("Como outra cidade reduziu a fila de especialistas?", "SES-09"),
            ("O que muda no dinheiro do Ministério da Saúde em 2027?", "SES-15"),
        ):
            with self.subTest(pergunta=pergunta):
                self.assertIn(esperada, [f.id for f in buscar_fichas(pergunta, "SES")])

    def test_encontra_a_ficha_certa_de_infraestrutura_ambiente_e_tecnologia(self) -> None:
        for pergunta, esperada in (
            ("Quanto tempo leva para trocar uma lâmpada?", "SEINFRA-01"),
            ("Quantos quilômetros de rua sem asfalto temos?", "SEINFRA-02"),
            ("Por que a cidade alaga?", "SEINFRA-03"),
            ("Como tapar buraco mais rápido?", "SEINFRA-04"),
            ("Quanto do lixo é reciclado?", "SAMA-01"),
            ("O que fazer com maus-tratos a animais?", "SAMA-07"),
            ("Qual o prazo da licença ambiental?", "SAMA-08"),
            ("Quantas pessoas usam o app?", "SITEC-01"),
            ("Vale a pena digitalizar serviços?", "SITEC-05"),
            ("Como melhorar o sinal de celular?", "SITEC-07"),
            ("Como ampliar a rede de esgoto?", "CAJ-04"),
            ("O que fazer com imóvel não ligado ao esgoto?", "CAJ-05"),
            ("Quanto da água é desperdiçada?", "CAJ-07"),
            ("Quem ainda não tem água encanada?", "CAJ-09"),
            ("Por que faltou água no meu bairro?", "CAJ-11"),
            ("Por que a conta de água aumentou?", "CAJ-12"),
            ("Que cidade reduziu os vazamentos?", "CAJ-13"),
            ("Quem tem direito à tarifa social?", "CAJ-17"),
            ("Como reduzir as famílias em área de alto risco?", "SEPROT-03"),
            ("A Prefeitura pode remover moradores de área de risco?", "SEPROT-05"),
            ("Quantas pessoas em situação de rua há em Joinville?", "SAS-01"),
            ("O que é moradia primeiro?", "SAS-04"),
            ("Pode haver internação involuntária?", "SAS-06"),
            ("Quantas casas têm medidor próprio de energia?", "SEINFRA-10"),
            ("A Celesc pode ligar energia em área irregular?", "SEINFRA-11"),
            ("Como prevenir o suicídio depois do pronto-socorro?", "SES-22"),
            ("A notificação de tentativa de suicídio é obrigatória?", "SES-25"),
            ("Quanto temos a receber de quem está devendo?", "SEFAZ-01"),
            ("Posso contratar mais gente sem passar do limite?", "SEFAZ-03"),
            ("Como fazer mais gente pagar o IPTU atrasado?", "SEFAZ-06"),
            ("Preciso protestar antes de ir à justiça?", "SEFAZ-11"),
            ("O ISS vai acabar?", "SEFAZ-13"),
        ):
            with self.subTest(pergunta=pergunta):
                pasta = esperada.split("-")[0]
                self.assertIn(esperada, [f.id for f in buscar_fichas(pergunta, pasta)])

    def test_pergunta_sem_assunto_ou_pasta_sem_biblioteca(self) -> None:
        self.assertEqual(buscar_fichas("bom dia", "SED"), [])
        self.assertEqual(buscar_fichas("fila de creche", "PGM"), [])

    def test_sem_pasta_procura_em_todas(self) -> None:
        self.assertTrue(buscar_fichas("fila de creche", None))


class TestCitacoes(unittest.TestCase):
    def test_retira_citacao_inexistente_e_lista_so_as_usadas(self) -> None:
        fichas = buscar_fichas("fila de creche", "SED")[:2]
        texto, citacoes = conferir_citacoes("A fila caiu [2]. Outra frase [1, 9]. Fim [7].", fichas)
        self.assertEqual(texto, "A fila caiu [2]. Outra frase [1]. Fim.")
        self.assertEqual([c["numero"] for c in citacoes], [1, 2])
        self.assertEqual(citacoes[0]["url"], fichas[0].url)

    def test_retira_a_diretriz_citada_como_fonte(self) -> None:
        texto, citacoes = conferir_citacoes("Melhorar o trabalho vem antes [CP-01 v1.0].", [])
        self.assertEqual((texto, citacoes), ("Melhorar o trabalho vem antes.", []))

    def _perguntar(self, sigla: str, resposta_ia: str) -> tuple[dict, dict]:
        enviado: dict = {}

        class _Resp:
            def __enter__(self):
                return self

            def __exit__(self, *_):
                return None

            def read(self):
                corpo = {"candidates": [{"content": {"parts": [{"text": resposta_ia}]}}]}
                return json.dumps(corpo).encode()

        def _abrir(req, timeout=0):
            enviado.update(json.loads(req.data))
            return _Resp()

        with (
            mock.patch.dict(os.environ, {"GEMINI_API_KEY": "teste"}),
            mock.patch.object(assistant.urllib.request, "urlopen", _abrir),
        ):
            saida = assistant.responder_pergunta_assistente(
                assistant.MUNICIPIO_IBGE_JOINVILLE, "Como reduzir a fila de creche?", pasta_sigla=sigla
            )
        return saida, enviado

    def test_assistente_envia_fichas_e_devolve_citacoes(self) -> None:
        saida, enviado = self._perguntar("SED", "Criar fila única [1] e outra coisa [40].")
        self.assertEqual(saida["resposta"], "Criar fila única [1] e outra coisa.")
        self.assertEqual(len(saida["citacoes"]), 1)
        self.assertIn('"biblioteca"', enviado["contents"][0]["parts"][0]["text"])
        self.assertIn("cite o número dela", enviado["system_instruction"]["parts"][0]["text"])

    def test_material_leva_a_fonte_e_nao_e_chamado_de_oficial(self) -> None:
        with mock.patch.object(assistant, "buscar_fichas", return_value=[carregar_fichas("SES")[1]]):
            _, enviado = self._perguntar("SES", "Resposta.")
        material = enviado["contents"][0]["parts"][0]["text"]
        self.assertIn('"fonte": "Notícia do site', material)
        self.assertNotIn("Contexto oficial", material)
        self.assertIn("segundo a imprensa", enviado["system_instruction"]["parts"][0]["text"])
        # Decisão sobre a folha não é da IA, em nenhuma Pasta.
        self.assertIn("decisões sobre a folha são da prefeita", enviado["system_instruction"]["parts"][0]["text"])

    def test_pasta_sem_biblioteca_continua_igual(self) -> None:
        saida, enviado = self._perguntar("PGM", "Resposta [1].")
        self.assertEqual(saida["resposta"], "Resposta [1].")
        self.assertEqual(saida["citacoes"], [])
        self.assertNotIn('"biblioteca"', enviado["contents"][0]["parts"][0]["text"])


if __name__ == "__main__":
    unittest.main()
