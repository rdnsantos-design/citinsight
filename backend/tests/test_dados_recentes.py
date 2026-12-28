"""Os dados oficiais recentes seguem o formato dos comparativos e não preenchem lacunas."""

import json

from backend.scripts.gerar_comparativos import SAIDA_CLP

CLP = json.loads(SAIDA_CLP.read_text("utf-8"))
RECENTES = json.loads((SAIDA_CLP.parent / "dadosOficiaisRecentes.json").read_text("utf-8"))
JOINVILLE = [c["ibge"] for c in RECENTES["cidades"]].index("4209102")


def _indicador(dados, inicio):
    return next(i for i in dados["indicadores"] if i["nome"].startswith(inicio))


def test_mesmas_cidades_do_clp_e_um_valor_por_cidade():
    assert [c["ibge"] for c in RECENTES["cidades"]] == [c["ibge"] for c in CLP["cidades"]]
    assert all(len(i["valores"]) == len(RECENTES["cidades"]) for i in RECENTES["indicadores"])


def test_esgoto_de_2024_e_a_mesma_medida_do_clp():
    recente = _indicador(RECENTES, "Esgoto: população")
    clp = _indicador(CLP, "Cobertura da coleta de esgoto")
    for cidade, sinisa, do_clp in zip(
        CLP["cidades"], recente["anterior"]["valores"], clp["valores"]
    ):
        if cidade["mesmoPorte"]:
            assert abs(sinisa - do_clp) < 0.02
    assert recente["valores"][JOINVILLE] == 46.44


def test_dado_ausente_fica_nulo():
    posicao = [c["nome"] for c in RECENTES["cidades"]].index("Ananindeua")
    assert _indicador(RECENTES, "Água: população")["valores"][posicao] is None
