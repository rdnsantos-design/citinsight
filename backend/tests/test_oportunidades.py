"""As cinco oportunidades do Cidadão: o que está guardado e o que faz a carga parar."""

import copy

import pytest

from backend.scripts import importar_oportunidades as op
from backend.scripts.importar_servicos_observados import PacoteInvalido

GUARDADO = op.abrir(op.SAIDA)
TEXTOS = op.abrir(op.TEXTOS)
OBSERVADOS = op.abrir(op.RESUMO)["servicos"]
NUMEROS = op.abrir(op.DADOS / "servicosObservadosDetalhe.json")["numeros"]
CODIGO = {nome: codigo for codigo, nome in op.SERVICOS.items()}


@pytest.fixture
def pacote():
    """O menor pacote que passa na conferência, no formato da rodada 24."""
    return {
        "resumo": {
            "version": GUARDADO["versao"],
            "date": GUARDADO["data"],
            "catalog_size_preserved": 94,
            "core_preserved": 47,
            "implementation_started": False,
            "requests_sent": False,
            "observed_impact": None,
            "savings": None,
        },
        "oportunidades": [
            {
                "opportunity_id": o["id"],
                "impact_order_proposed": i,
                "service_ids": [CODIGO[s] for s in o["servicos"]],
                "related_stage_ids": [CODIGO[s] for s in o["ligados"]],
                "implementation_status": "NAO_INICIADA",
            }
            for i, o in enumerate(GUARDADO["oportunidades"], 1)
        ],
        "entregas": [
            {"delivery_id": e["id"], "opportunity_id": e["oportunidade"], "status": "PROPOSTA; NAO_IMPLEMENTADA"}
            for e in GUARDADO["entregas"]
        ],
        "medidas": [
            {"measure_id": m, "delivery_id": m.split("_")[1], "current_value": None, "target": None}
            for m in TEXTOS["medidas"]
        ],
    }


def refazer(pacote, textos=TEXTOS):
    return op.montar(pacote, textos, OBSERVADOS, NUMEROS)


def test_repetir_a_carga_nao_muda_nada(pacote):
    assert refazer(pacote) == GUARDADO


@pytest.mark.parametrize(
    ("parte", "indice", "campo", "valor"),
    [
        ("medidas", 0, "current_value", 0),
        ("medidas", 0, "target", 10),
        ("oportunidades", 0, "impact_order_proposed", 2),
        ("oportunidades", 0, "implementation_status", "INICIADA"),
        ("oportunidades", 0, "service_ids", ["jlle_1"]),
        ("entregas", 0, "status", "IMPLEMENTADA"),
        ("entregas", 1, "opportunity_id", "OUTRA"),
    ],
)
def test_para_quando_a_pesquisa_muda(pacote, parte, indice, campo, valor):
    pacote[parte][indice][campo] = valor
    with pytest.raises(PacoteInvalido):
        refazer(pacote)


@pytest.mark.parametrize(
    ("campo", "valor"),
    [("savings", 1), ("observed_impact", "alto"), ("requests_sent", True), ("core_preserved", 46)],
)
def test_para_quando_o_resumo_muda(pacote, campo, valor):
    pacote["resumo"][campo] = valor
    with pytest.raises(PacoteInvalido):
        refazer(pacote)


def test_para_com_numero_desconhecido_ou_termo_proibido(pacote):
    for campo, valor in (("numeros", ["NAO_EXISTE"]), ("falta", "Ver a planilha")):
        textos = copy.deepcopy(TEXTOS)
        textos["oportunidades"]["R24_OP01"][campo] = valor
        with pytest.raises(PacoteInvalido):
            refazer(pacote, textos)
