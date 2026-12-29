"""Os dados oficiais recentes seguem o formato dos comparativos e não preenchem lacunas."""

import json

from backend.scripts.gerar_comparativos import SAIDA_CLP
from backend.scripts.gerar_indicadores_igma_fonte import acidentes, ler_painel_cancer, no_prazo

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


def test_indicadores_do_igma_na_fonte_original():
    esperado = {
        "Crianças alfabetizadas": 66,
        "Câncer": 62.4,
        "Moradores em ruas": 55.32,
        "Saúde bucal": 30.33,
        "Acidentes de trânsito": 3109.5,
    }
    for inicio, valor in esperado.items():
        indicador = _indicador(RECENTES, inicio)
        assert indicador["indices"] == ["igma"] and indicador["ano"]
        assert indicador["valores"][JOINVILLE] == valor


def test_acidentes_sem_registro_ficam_nulos_e_sem_comparacao():
    indicador = _indicador(RECENTES, "Acidentes de trânsito")
    nomes = [c["nome"] for c in RECENTES["cidades"]]
    assert indicador["naoComparavel"] is True
    assert indicador["valores"][nomes.index("Natal")] is None
    assert indicador["valores"][nomes.index("Ananindeua")] is None


def test_leitura_do_renaest_soma_por_ano_e_cidade():
    linhas = [
        b"num_acidente;ano_acidente;codigo_ibge;qtde_acidente;qtde_obitos\n",
        b"1;2025;4209102;1;0\n",
        b"2;2025;4209102;1;1\n",
        b"3;2024;4209102;1;0\n",
        b"4;2025;9999999;1;0\n",
    ]
    total = acidentes(linhas, ["4209102"])
    assert total == {"2025": {"4209102": 2}, "2024": {"4209102": 1}}


def test_prazo_do_cancer_conta_so_casos_com_data():
    cabecalho = "".join(
        f"data.addColumn('number', '{c}');"
        for c in ["Cidade", "Até 30 dias", "31 - 60 dias", "Mais de 60", "Sem informação de tratamento"]
    )
    linha = '["420910 JOINVILLE" ,{v: 3.0 ,f: \'3\'} ,{v: 1.0 ,f: \'1\'} ,{v: 4.0 ,f: \'4\'} ,{v: 9.0 ,f: \'9\'} ]'
    assert ler_painel_cancer(cabecalho + linha) == {"420910": (3, 1, 4, 9)}
    assert no_prazo((3, 1, 4, 9)) == 50.0
    assert no_prazo((0, 0, 0, 9)) is None
    assert no_prazo(None) is None
