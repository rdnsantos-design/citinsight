"""As comparações do CLP e do CSC repetem as fontes oficiais, sem preencher lacunas."""

import json

from backend.scripts.gerar_comparativos import SAIDA_CLP, SAIDA_CSC, gerar_clp, gerar_csc

JOINVILLE = "4209102"
BELFORD_ROXO = "3300456"


def _valor(dados, nome, ibge):
    indicador = next(i for i in dados["indicadores"] if i["nome"] == nome)
    posicao = [c["ibge"] for c in dados["cidades"]].index(ibge)
    return indicador["valores"][posicao]


def test_arquivos_publicados_estao_em_dia_com_as_fontes():
    clp = gerar_clp()
    assert json.loads(SAIDA_CLP.read_text("utf-8")) == clp
    assert json.loads(SAIDA_CSC.read_text("utf-8")) == gerar_csc(clp["cidades"])


def test_cobertura_de_cidades_e_indicadores():
    dados = gerar_clp()
    assert len(dados["indicadores"]) == 65
    assert sum(c["mesmoPorte"] for c in dados["cidades"]) == 33
    assert all(len(i["valores"]) == len(dados["cidades"]) for i in dados["indicadores"])


def test_valores_conferidos_na_planilha():
    dados = gerar_clp()
    assert _valor(dados, "Cobertura da coleta de esgoto", JOINVILLE) == 34.03
    assert _valor(dados, "Tempo para abertura de empresas", JOINVILLE) == 41.7
    joinville = next(c for c in dados["cidades"] if c["ibge"] == JOINVILLE)
    assert joinville["colocacaoGeral"] == 44
    assert round(joinville["notaGeral"], 2) == 55.04


def test_dado_ausente_fica_nulo():
    dados = gerar_clp()
    assert _valor(dados, "Dependência fiscal", BELFORD_ROXO) is None
    ausentes = sum(v is None for i in dados["indicadores"] for v in i["valores"])
    assert ausentes == 4


def test_tratamento_de_esgoto_usa_a_correcao_do_sinisa_e_mostra_o_original():
    dados = gerar_clp()
    nome = "Cobertura do tratamento de esgoto"
    assert _valor(dados, nome, JOINVILLE) == 34.41
    indicador = next(i for i in dados["indicadores"] if i["nome"] == nome)
    assert indicador["correcoes"][JOINVILLE]["valorNoIndice"] == 0


def test_evolucao_so_aparece_quando_as_edicoes_se_comparam():
    indicadores = {i["nome"]: i for i in gerar_clp()["indicadores"]}
    posicao = [c["ibge"] for c in gerar_clp()["cidades"]].index(JOINVILLE)
    tempo = indicadores["Tempo para abertura de empresas"]["anterior"]
    assert (tempo["ano"], tempo["valores"][posicao]) == ("2023", 30.4)
    for nome in ("Cobertura da coleta de esgoto", "ENEM"):
        assert indicadores[nome]["anterior"] is None
        assert indicadores[nome]["semEvolucao"]


def test_csc_repete_a_plataforma_e_deixa_ausentes_nulos():
    dados = gerar_csc(gerar_clp()["cidades"])
    assert len(dados["indicadores"]) == 72
    joinville = next(c for c in dados["cidades"] if c["ibge"] == JOINVILLE)
    assert joinville["colocacaoGeral"] == 28
    assert round(joinville["notaGeral"], 2) == 55.87
    assert _valor(dados, "Ideb (Anos Finais) — Rede Pública", JOINVILLE) == 5.8
    assert _valor(dados, "Estações remotas de qualidade do ar em tempo real por km²", JOINVILLE) is None
    capag = next(i for i in dados["indicadores"] if i["nome"].startswith("CAPAG"))
    assert 0 not in capag["valores"]
