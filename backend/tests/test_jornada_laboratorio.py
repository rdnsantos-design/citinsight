"""Jornada do exame de laboratório: o que está guardado e o que faz a carga parar."""

import pytest

from backend.scripts import importar_jornada_laboratorio as lab
from backend.scripts.importar_servicos_observados import PacoteInvalido

GUARDADO = lab.abrir(lab.SAIDA)
TEXTOS = lab.abrir(lab.TEXTOS)
OBSERVADOS = lab.abrir(lab.RESUMO)["servicos"]
NUMEROS = lab.abrir(lab.DADOS / "servicosObservadosDetalhe.json")["numeros"]
CODIGO = {v: k for k, v in lab.SERVICOS.items()}


@pytest.fixture
def pacote():
    """O menor pacote que passa na conferência, refeito a partir do que está guardado."""
    grupo = {v: c for c, v in lab.GRUPOS.items()}
    do_servico = {o["id"]: grupo[o["grupo"]] for o in OBSERVADOS}
    return {
        "resumo": {
            "version": GUARDADO["versao"],
            "date": GUARDADO["data"],
            "services": [{"service_id": i, "group": do_servico[s]} for i, s in lab.SERVICOS.items()],
        },
        "etapas": [
            {
                "stage_id": e["id"],
                "service_ids": [CODIGO[e["servico"]]] if e["servico"] else [],
                "operational_flow_confirmed": False,
            }
            for e in GUARDADO["etapas"]
        ],
        "medidas": [
            {"measure_id": i, "state": "PROPOSTO_SEM_VALOR", "value": None, "target": None, "stage_ids": [m["etapa"]]}
            for i, m in TEXTOS["medidas"].items()
        ]
        + [
            {"measure_id": n["id"], "state": "PUBLICADO", "value": str(n["valor"]), "observation_ids": [n["id"]]}
            for n in NUMEROS
            if "_LAB_" in n["id"] and n["mede"]
        ],
        "perguntas": [
            {"question_id": p["id"], "target": "+".join(p["quem"]), "sent": False, "response": None}
            for p in sorted(GUARDADO["perguntas"], key=lambda p: list(TEXTOS["perguntas"]).index(p["id"]))
        ],
        "condicoes": [{"gate_id": g, "validated": False} for g in TEXTOS["condicoes"]],
    }


def montar(pacote):
    return lab.montar(pacote, TEXTOS, OBSERVADOS, NUMEROS)


def test_repetir_a_carga_nao_muda_nada(pacote):
    assert len(pacote["medidas"]) == 17
    assert montar(pacote) == GUARDADO


def test_contagens_da_pesquisa():
    assert len(GUARDADO["etapas"]) == 10 and len(GUARDADO["perguntas"]) == 20 and len(GUARDADO["condicoes"]) == 7
    assert sum(len(e["medidas"]) for e in GUARDADO["etapas"]) == 11


@pytest.mark.parametrize(
    ("parte", "campo", "valor"),
    [
        ("medidas", "value", "0"),
        ("medidas", "target", "90"),
        ("etapas", "operational_flow_confirmed", True),
        ("perguntas", "sent", True),
        ("condicoes", "validated", True),
        ("etapas", "stage_id", "E99"),
    ],
)
def test_para_quando_a_pesquisa_muda(pacote, parte, campo, valor):
    pacote[parte][0][campo] = valor
    with pytest.raises(PacoteInvalido):
        montar(pacote)


def test_para_quando_muda_numero_guardado_ou_grupo(pacote):
    pacote["medidas"][-1]["value"] = "1"
    with pytest.raises(PacoteInvalido):
        montar(pacote)
    pacote["medidas"].pop()
    pacote["resumo"]["services"][0]["group"] = pacote["resumo"]["services"][1]["group"]
    with pytest.raises(PacoteInvalido):
        montar(pacote)
