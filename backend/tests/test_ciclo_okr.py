"""Testes do ciclo indicador -> proposta da IA -> meta -> evolução."""

from __future__ import annotations

import csv
import json
import os
import statistics
from pathlib import Path
from unittest.mock import patch

from backend.services import proposta_okr
from backend.services.benchmark import calcular_percentil_alvo
from backend.services.biblioteca import carregar_fichas
from backend.services.indicadores_pasta import INDICADORES_DIR, listar_indicadores
from backend.tests.test_metas_api import CABECALHO, BaseMetasTeste

INDICADOR = "sed-educacao-infantil"
RAIZ = Path(__file__).resolve().parents[2]
PLANILHA_CLP = RAIZ / "public/assets/aistudio/CLP_2026_-_Indicadores_-_Detalhamento.csv"
PLANILHA_IPS = RAIZ / "public/assets/aistudio/IPS_Brasil_2026_-_Tabela_de_Dados_Brasil_c77d938f.csv"
COMPARATIVO_CSC = RAIZ / "frontend/src/data/csc2026Comparativo.json"
DADOS_RECENTES = RAIZ / "frontend/src/data/dadosOficiaisRecentes.json"
# Coluna de origem de cada indicador com comparação.
COLUNAS_CLP = {
    "sed-educacao-infantil": "Taxa de atendimento - Educação infantil",
    "ses-cobertura-vacinal": "Cobertura vacinal",
    "ses-pre-natal": "Atendimento pré-natal",
    "ses-mortalidade-ate-5-anos": "Mortalidade na infância",
    "ses-atencao-primaria": "Cobertura da atenção primária",
}
COLUNAS_CSC = {
    "seprot-populacao-alto-risco": "% da população exposta a alto risco de ameaças naturais",
}
COLUNAS_RECENTES = {
    "caj-coleta-esgoto": "Esgoto: população atendida pela rede de coleta",
    "caj-perdas-agua": "Água perdida na distribuição",
    "caj-atendimento-agua": "Água: população atendida pela rede",
    "sed-alfabetizacao": "Crianças alfabetizadas ao fim do 2º ano",
}
COLUNAS_IPS = {
    "sas-situacao-de-rua": "Famílias em Situação de Rua",
    "seinfra-energia-com-medidor": "Domicílios com Iluminação Elétrica Adequada",
    "ses-mortalidade-suicidio": "Suicídios",
}


def _resposta(**extra):
    return json.dumps(
        {
            "objetivo": "Garantir vaga para mais crianças",
            "resultados": [
                {"descricao": "Crianças atendidas", "unidade": "x", "valor_alvo": 66, "base_do_alvo": "Hoje são 58,8%."},
                {"descricao": "Vagas ociosas", "unidade": "vagas", "valor_alvo": 800, "base_do_alvo": "A validar."},
            ],
            "acoes": [
                {"acao": "Criar fila única", "fichas": [1, 1, 99]},
                {"acao": "Ação sem apoio", "fichas": []},
            ],
            **extra,
        }
    )


class TestCicloOkr(BaseMetasTeste):
    def _propor(self, texto, indicador=INDICADOR, headers=CABECALHO):
        with patch.object(proposta_okr, "_chamar_ia", return_value=texto):
            return self.client.post(
                "/api/v1/metas/proposta",
                json={"pastaSigla": "sed", "indicadorId": indicador, "cicloReferencia": "2027"},
                headers=headers,
            )

    def test_indicadores_tem_fonte_e_fichas_existentes(self) -> None:
        for sigla in (arquivo.stem.upper() for arquivo in INDICADORES_DIR.glob("*.json")):
            ids = {f.id for f in carregar_fichas(sigla)}
            indicadores = self.client.get(f"/api/v1/metas/indicadores/{sigla}").json()
            self.assertTrue(indicadores, sigla)
            self.assertEqual(len({i["id"] for i in indicadores}), len(indicadores))
            for item in indicadores:
                self.assertTrue(item["fonte"] and item["ano"] and item["valor"] is not None)
                self.assertIn(item["sentido"], ("maior_melhor", "menor_melhor"))
                for ficha in [item["ficha"], *(r["ficha"] for r in item["referencias"])]:
                    self.assertIn(ficha, ids | {None})
        self.assertEqual(self.client.get("/api/v1/metas/indicadores/SEHAB").json(), [])

    def test_comparacao_com_outras_cidades_confere_com_a_planilha(self) -> None:
        with PLANILHA_CLP.open(encoding="utf-8-sig", newline="") as arquivo:
            _, titulos, campos, *linhas = csv.reader(arquivo)
        faixa = campos.index("Faixa populacional")
        joinville = next(linha for linha in linhas if linha[2] == "4209102")
        grupo = [linha for linha in linhas if linha[faixa] == joinville[faixa]]
        for item in (i for sigla in ("SED", "SES") for i in listar_indicadores(sigla)):
            if item["id"] not in COLUNAS_CLP:
                continue
            with self.subTest(item["id"]):
                coluna = titulos.index(COLUNAS_CLP[item["id"]])
                fator = 100 if item["unidade"] == "%" else 1
                valores = {f"{l[1]} ({l[0]})": float(l[coluna]) * fator for l in grupo if l[coluna]}
                self._conferir_comparacao(item, valores)

    def test_comparacao_dos_temas_prioritarios_confere_com_ips_e_csc(self) -> None:
        csc = json.loads(COMPARATIVO_CSC.read_text(encoding="utf-8"))
        nomes = [f"{c['nome']} ({c['uf']})" for c in csc["cidades"]]
        grupo = {n for n, c in zip(nomes, csc["cidades"]) if c["mesmoPorte"]}
        por_nome = {i["nome"]: dict(zip(nomes, i["valores"])) for i in csc["indicadores"]}
        with PLANILHA_IPS.open(encoding="utf-8-sig", newline="") as arquivo:
            ips = {f"{l['Município']} ({l['UF']})": l for l in csv.DictReader(arquivo)}
        medidos = {
            i["id"]: i
            for sigla in ("CAJ", "SEPROT", "SAS", "SEINFRA", "SES")
            for i in listar_indicadores(sigla)
        }
        for chave, coluna in (COLUNAS_CSC | COLUNAS_IPS).items():
            with self.subTest(chave):
                origem = (
                    por_nome[coluna]
                    if chave in COLUNAS_CSC
                    else {n: float(ips[n][coluna]) if ips[n][coluna] else None for n in grupo}
                )
                valores = {n: origem[n] for n in nomes if n in grupo and origem[n] is not None}
                self._conferir_comparacao(medidos[chave], valores)

    def test_comparacao_dos_dados_recentes_confere_com_a_fonte(self) -> None:
        recentes = json.loads(DADOS_RECENTES.read_text(encoding="utf-8"))
        medidos = {i["id"]: i for sigla in ("CAJ", "SED") for i in listar_indicadores(sigla)}
        for chave, nome in COLUNAS_RECENTES.items():
            indicador = next(i for i in recentes["indicadores"] if i["nome"] == nome)
            valores = {
                f"{c['nome']} ({c['uf']})": valor
                for c, valor in zip(recentes["cidades"], indicador["valores"])
                if c["mesmoPorte"] and valor is not None
            }
            self.assertEqual(medidos[chave]["ano"], indicador["ano"])
            self._conferir_comparacao(medidos[chave], valores)

    def test_toda_comparacao_e_conferida_em_algum_teste(self) -> None:
        com_comparacao = {
            i["id"]
            for arquivo in INDICADORES_DIR.glob("*.json")
            for i in listar_indicadores(arquivo.stem.upper())
            if i["comparacao"]
        }
        self.assertEqual(com_comparacao, {*COLUNAS_CLP, *COLUNAS_CSC, *COLUNAS_IPS, *COLUNAS_RECENTES})

    def _conferir_comparacao(self, item, valores) -> None:
        """Refaz posição, mediana, p80 e melhores cidades a partir da planilha de origem."""
        cresce = item["sentido"] == "maior_melhor"
        ordem = sorted(valores, key=valores.get, reverse=cresce)
        esperado = item["comparacao"]
        self.assertAlmostEqual(item["valor"], valores["Joinville (SC)"], delta=0.051)
        # Empate divide o mesmo lugar: conta só quem está na frente.
        joinville = valores["Joinville (SC)"]
        na_frente = [v for v in valores.values() if (v > joinville if cresce else v < joinville)]
        self.assertEqual(len(na_frente) + 1, esperado["posicao"])
        self.assertEqual(len(valores), esperado["total"])
        self.assertAlmostEqual(statistics.median(valores.values()), esperado["mediana"], delta=0.051)
        p80 = calcular_percentil_alvo(list(valores.values()), 80, not cresce)
        self.assertAlmostEqual(p80, esperado["p80"], delta=0.051)
        self.assertEqual({m["cidade"] for m in esperado["melhores"]}, set(ordem[:3]))
        for melhor in esperado["melhores"]:
            self.assertAlmostEqual(melhor["valor"], valores[melhor["cidade"]], delta=0.051)

    def test_ponto_de_partida_vem_do_arquivo_e_acao_sem_ficha_sai(self) -> None:
        corpo = self._propor(_resposta()).json()
        principal, outro = corpo["resultados"]
        self.assertEqual((principal["valor_inicial"], principal["unidade"]), (58.8, "%"))
        self.assertIsNone(outro["valor_inicial"])
        self.assertEqual([a["acao"] for a in corpo["acoes"]], ["Criar fila única"])
        self.assertEqual(len(corpo["acoes"][0]["fontes"]), 1)
        self.assertEqual(corpo["numeros_a_conferir"], [])
        self.assertEqual(self._listar(), [])

    def test_medida_mensal_entra_so_quando_a_ia_nao_a_trouxe(self) -> None:
        indicador = {"medida_mensal": {"descricao": "Imóveis ligados", "unidade": "imóveis"}}
        self.assertEqual(proposta_okr._medida_mensal({}, []), [])
        extra = proposta_okr._medida_mensal(indicador, [{"unidade": "%"}])
        self.assertEqual((extra[0]["valor_inicial"], extra[0]["valor_alvo"]), (None, None))
        self.assertEqual(proposta_okr._medida_mensal(indicador, [{"unidade": "Imóveis"}]), [])

    def test_numero_sem_origem_e_apontado(self) -> None:
        corpo = self._propor(_resposta(objetivo="Abrir 9.876 vagas e chegar a 66%")).json()
        self.assertEqual(corpo["numeros_a_conferir"], ["9.876"])

    def test_recusa_alvo_que_piora_formato_errado_e_falta_de_ia(self) -> None:
        pior = [{"descricao": "x", "unidade": "%", "valor_alvo": 50, "base_do_alvo": "x"}]
        for texto in (_resposta(resultados=pior), "não é json", None):
            self.assertEqual(self._propor(texto).status_code, 503)
        self.assertEqual(self._propor(_resposta(resultados=pior), "sed-fila-creche").status_code, 200)
        self.assertEqual(self._propor(_resposta(), "nao-existe").status_code, 404)

    def test_proposta_exige_codigo_e_respeita_o_limite(self) -> None:
        self.assertEqual(self._propor(_resposta(), headers={}).status_code, 401)
        with patch.dict(os.environ, {"ASSISTENTE_LIMITE_POR_HORA": "0"}):
            self.assertEqual(self._propor(_resposta()).status_code, 429)

    def _medir(self, versao, valor, **extra):
        kr = {"id": "kr-1", "descricao": "Fila", "progressoPct": 99, "valorInicial": 4713, "valorAlvo": 2713}
        if valor is not None:
            kr.update(valorAtual=valor, medidoEm="2027-03-31")
        return self._salvar(versao=versao, krs=[kr], **extra).json()

    def test_progresso_medido_e_calculado_mesmo_quando_o_indicador_deve_cair(self) -> None:
        # Sem medição, o avanço fica vazio, e não 0%.
        self.assertIsNone(self._medir(None, None)["krs"][0]["progressoPct"])
        self.assertEqual(self._medir(1, 3713)["krs"][0]["progressoPct"], 50)
        self.assertEqual(self._medir(2, 5000)["krs"][0]["progressoPct"], 0)

    def test_historico_guarda_so_o_que_mudou_e_some_com_a_meta(self) -> None:
        self._medir(None, None)
        self._medir(1, 3713)
        self._medir(2, 3713, responsavel="Ana")
        pontos = self.client.get("/api/v1/metas/m1/historico").json()
        self.assertEqual([p["krs"][0]["valorAtual"] for p in pontos], [None, 3713])
        self.assertTrue(pontos[0]["registradoEm"])
        self.assertEqual(self.client.delete("/api/v1/metas/m1?versao=3", headers=CABECALHO).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/metas/m1/historico").status_code, 404)

    def test_plano_de_acao_e_gravado_e_link_inseguro_recusado(self) -> None:
        fonte = {"titulo": "Londrina", "url": "https://exemplo.org/a", "situacao": "aguardando_revisao"}
        plano = [{"acao": "Criar fila única", "fontes": [fonte]}]
        self.assertEqual(self._salvar(planoAcao=plano).json()["planoAcao"], plano)
        plano[0]["fontes"][0]["url"] = "javascript:alert(1)"
        self.assertEqual(self._salvar("m2", planoAcao=plano).status_code, 422)

    def test_historico_e_indicadores_seguem_o_codigo_de_leitura(self) -> None:
        self._salvar()
        rotas = ("/api/v1/metas/m1/historico", "/api/v1/metas/indicadores/SED")
        with patch.dict(os.environ, {"ASSISTENTE_CODIGO": "leitura-de-teste"}):
            for rota in rotas:
                self.assertEqual(self.client.get(rota).status_code, 401, rota)
                self.assertEqual(self.client.get(rota, headers=CABECALHO).status_code, 200, rota)

    def test_outro_indicador_medido_recebe_ponto_de_partida_do_arquivo(self) -> None:
        def pedido(alvo):
            extra = {"descricao": "Fila", "unidade": "x", "valor_alvo": alvo, "base_do_alvo": "A validar."}
            corpo = json.loads(_resposta())
            corpo["resultados"][1] = {**extra, "indicador_id": "sed-fila-creche"}
            return self._propor(json.dumps(corpo)).json()["resultados"]

        fila = pedido(3500)[1]
        self.assertEqual(fila["valor_inicial"], 4713)
        self.assertNotEqual(fila["unidade"], "x")
        # Alvo que piora a fila não chega à pessoa.
        self.assertEqual(len(pedido(5000)), 1)

    def test_indicador_operacional_fica_no_servidor_e_exige_codigo_para_gravar(self) -> None:
        rota = "/api/v1/metas/operacionais/op-1"
        dados = {
            "indicadorEstrategicoId": "idgm-edu-creche-0-3",
            "indicadorEstrategicoNome": "Creche (0–3 anos)",
            "indiceOrigem": "IDGM 2024",
            "pastaSigla": "sed",
            "nome": "Vagas abertas por mês",
            "unidade": "vagas",
            "periodicidade": "Mensal",
        }
        self.assertEqual(self.client.put(rota, json=dados).status_code, 401)
        for nome in ("Vagas abertas por mês", "Vagas novas por mês"):
            resposta = self.client.put(rota, json={**dados, "nome": nome}, headers=CABECALHO)
            self.assertEqual(resposta.status_code, 200)
        lista = self.client.get("/api/v1/metas").json()["operacionais"]
        self.assertEqual([(o["id"], o["nome"], o["pastaSigla"]) for o in lista], [("op-1", "Vagas novas por mês", "SED")])
        self.assertIsNone(lista[0]["baseline"])
        errada = self.client.put(rota, json={**dados, "pastaSigla": "XXX"}, headers=CABECALHO)
        self.assertEqual(errada.status_code, 422)
        self.assertEqual(self.client.delete(rota).status_code, 401)
        self.assertEqual(self.client.delete(rota, headers=CABECALHO).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/metas").json()["operacionais"], [])

    def test_ligacao_com_as_telas_nao_vai_para_a_ia(self) -> None:
        alvo = [{"descricao": "x", "unidade": "%", "valor_alvo": 99, "base_do_alvo": "x"}]
        resposta = _resposta(resultados=alvo)
        with patch.object(proposta_okr, "_chamar_ia", return_value=resposta) as ia:
            proposta_okr.propor_okr("SES", "ses-atencao-primaria", "2027")
        self.assertFalse({"arvore", "substitui"} & set(ia.call_args.args[0]["indicador"]))
        self.assertNotIn("p80", ia.call_args.args[0]["indicador"]["comparacao"])
