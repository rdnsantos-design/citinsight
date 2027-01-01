"""Jornada da abordagem social: o que está guardado e o que faz a carga parar."""

import pytest

from backend.scripts import importar_jornada_seas as seas
from backend.scripts.importar_jornada_laboratorio import montar
from backend.scripts.importar_servicos_observados import PacoteInvalido

GUARDADO = seas.abrir(seas.SAIDA)
TEXTOS = seas.abrir(seas.TEXTOS)
OBSERVADOS = seas.abrir(seas.RESUMO)["servicos"]
NUMEROS = seas.abrir(seas.DADOS / "servicosObservadosDetalhe.json")["numeros"]
SERVICO = "jlle_162515"


@pytest.fixture
def pacote():
    """O menor pacote que passa na conferência, no formato da rodada 19."""
    return {
        "resumo": {
            "version": GUARDADO["versao"],
            "date": GUARDADO["data"],
            "service_id": SERVICO,
            "group_preserved": "NUCLEO47",
        },
        "etapas": [
            {"stage_id": e["id"], "service_id": SERVICO, "operational_flow_confirmed": False}
            for e in GUARDADO["etapas"]
        ],
        "medidas": [
            {"measure_id": i, "state": "PROPOSTO_SEM_VALOR", "value": None, "target": None, "stage_ids": [m["etapa"]]}
            for i, m in TEXTOS["medidas"].items()
        ]
        + [
            {"measure_id": n["id"], "state": "PUBLICADO", "value": str(n["valor"]), "observation_ids": [n["id"]]}
            for n in NUMEROS
            if "_SEAS_" in n["id"]
        ],
        "perguntas": [
            {"question_id": p["id"], "target": "+".join(p["quem"]), "sent": False, "response": None}
            for p in sorted(GUARDADO["perguntas"], key=lambda p: list(TEXTOS["perguntas"]).index(p["id"]))
        ],
        "condicoes": [{"gate_id": g, "validated": False} for g in TEXTOS["condicoes"]],
    }


def refazer(pacote):
    return montar(seas.adaptar(pacote), TEXTOS, OBSERVADOS, NUMEROS, seas.SERVICOS)


def test_repetir_a_carga_nao_muda_nada(pacote):
    assert len(pacote["medidas"]) == 14
    assert refazer(pacote) == GUARDADO


def test_contagens_da_pesquisa():
    assert len(GUARDADO["etapas"]) == 11 and len(GUARDADO["perguntas"]) == 20 and len(GUARDADO["condicoes"]) == 8
    assert sum(len(e["medidas"]) for e in GUARDADO["etapas"]) == 12


@pytest.mark.parametrize(
    ("parte", "indice", "campo", "valor"),
    [
        ("medidas", 0, "value", "0"),
        ("medidas", -1, "value", "1"),
        ("etapas", 0, "operational_flow_confirmed", True),
        ("perguntas", 0, "sent", True),
        ("etapas", 0, "service_id", "jlle_1"),
    ],
)
def test_para_quando_a_pesquisa_muda(pacote, parte, indice, campo, valor):
    pacote[parte][indice][campo] = valor
    with pytest.raises((PacoteInvalido, KeyError)):
        refazer(pacote)


def test_para_quando_muda_o_grupo(pacote):
    pacote["resumo"]["group_preserved"] = "AMPLIACAO16"
    with pytest.raises(PacoteInvalido):
        refazer(pacote)
