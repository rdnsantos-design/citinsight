"""A comparação dos serviços do núcleo: leitura das fontes, lacunas e os valores conferidos."""

import json

from backend.scripts.gerar_comparacao_servicos import CIDADES, SAIDA, opcoes, quantidades, somar, taxa

DADOS = json.loads(SAIDA.read_text("utf-8"))
IBGES = [c["ibge"] for c in json.loads(CIDADES.read_text("utf-8"))["cidades"]]
JOINVILLE = IBGES.index("4209102")


def test_le_o_formulario_e_a_resposta_do_tabnet():
    pagina = '<SELECT NAME="SSexo"><OPTION VALUE="1">Masculino\n<OPTION VALUE="2">Feminino\n</SELECT>'
    assert opcoes(pagina) == {"SSexo": {"Masculino": "1", "Feminino": "2"}}
    resposta = '"420910 JOINVILLE";1.024\n"420240 BLUMENAU";-\n"Total";9'
    assert quantidades(resposta) == {"420910": 1024}


def test_sem_registro_fica_nulo_e_nunca_zero():
    total = somar([{"420910": 2}, {"420910": 3}])
    assert taxa(total, {"420910": 100, "420240": 50}, 100, ["4209102", "4202404"]) == {
        "4209102": 5.0, "4202404": None,
    }


def test_um_valor_por_cidade_com_fonte_ano_e_cuidado():
    for item in DADOS["medidas"] + DADOS["ofertas"]:
        assert len(item["valores"]) == len(IBGES)
        assert item["fonte"] and item["ano"] and item["aviso"]
        assert 0 not in [v for v in item["valores"] if not isinstance(v, bool)]


def test_valores_de_joinville():
    medidas = {m["id"]: m["valores"][JOINVILLE] for m in DADOS["medidas"]}
    esperado = {
        "asfalto": 73.75, "bueiro": 90.77, "luz": 98.87, "onibus": 14.84, "eja": 11.68,
        "preventivo": 0.4549, "caps": 0.6019, "dengue": 154.0913, "transporte": 3.58,
    }
    assert {k: medidas[k] for k in esperado} == esperado


def test_mamografia_fica_sem_posicao_enquanto_os_numeros_nao_batem():
    mamografia = next(m for m in DADOS["medidas"] if m["id"] == "mamografia")
    assert mamografia["naoComparavel"] and "0,52" in mamografia["aviso"]
