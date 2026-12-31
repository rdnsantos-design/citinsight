"""Jornadas dos 94: o que está guardado e o que faz a carga parar."""

import re

import pytest

from backend.scripts import importar_jornadas as jornadas
from backend.scripts.importar_servicos_observados import PacoteInvalido

GUARDADO = jornadas.abrir(jornadas.SAIDA)
AUDITORIA = jornadas.abrir(jornadas.AUDITORIA)
TEXTOS = jornadas.abrir(jornadas.TEXTOS)
OBSERVADOS = jornadas.abrir(jornadas.RESUMO)["servicos"]
CATALOGO = {f["id"] for f in jornadas.abrir(jornadas.DADOS / "cartaServicos.json")["fichas"]}


@pytest.fixture
def pacote():
    """O menor pacote que passa na conferência, refeito a partir do que está guardado."""
    grupo = {v: c for c, v in jornadas.GRUPOS.items()}
    codigos = dict(zip((o["id"] for o in OBSERVADOS), TEXTOS["etapas"]))
    familias: dict[str, list] = {}
    for s in GUARDADO["servicos"]:
        familias.setdefault(s["jornada"], []).append(codigos[s["id"]])
    papel = {s["id"]: s["papel"] for s in GUARDADO["servicos"]}
    return {
        "mapa": [
            {
                "service_id": codigos[o["id"]],
                "service_code": o["id"],
                "panel_group": grupo[o["grupo"]],
                "role": papel[o["id"]],
                "operational_linkage_verified": False,
            }
            for o in OBSERVADOS
        ],
        "familias": [{"journey_family_id": j, "service_ids": s, "aggregation_allowed": False} for j, s in familias.items()],
        "relacoes": [
            {"from_id": r.split(">")[0], "to_id": r.split(">")[1], "operational_linkage_verified": False}
            for r in TEXTOS["relacoes"]
        ],
        "pares": [{"duplicate_service_confirmed": False}],
    }


def test_contagens_da_pesquisa():
    servicos = GUARDADO["servicos"]
    assert {s["id"] for s in servicos} == {o["id"] for o in OBSERVADOS} and len(servicos) == 94
    assert len({s["jornada"] for s in servicos}) == 79
    assert len(GUARDADO["jornadas"]) == 10 and sum(len(j["servicos"]) for j in GUARDADO["jornadas"]) == 25
    assert len(GUARDADO["relacoes"]) == 40
    assert sum(len(s["canais"]) for s in servicos) == 22
    assert sum(not s["entrega"] for s in servicos) == 12
    situacoes = list(AUDITORIA["situacao"].values())
    assert situacoes.count("DESCONTINUACAO_FORMAL_DECLARADA") == 6
    assert situacoes.count("CANAL_DECLARA_SERVICO_DESCONTINUADO") == 1
    assert len(AUDITORIA["descricaoVazia"]) == 27 and len(AUDITORIA["nomesParecidos"]) == 22


def test_codigo_da_jornada_nao_e_codigo_de_servico():
    assert not {s["jornada"] for s in GUARDADO["servicos"]} & {s["id"] for s in GUARDADO["servicos"]}


def test_nao_cria_numero():
    """Etapa e jornada são texto. Nenhum total entra por aqui, nem como zero."""
    texto = [v for s in GUARDADO["servicos"] for v in s.values()]
    assert not any(isinstance(v, (int, float)) and not isinstance(v, bool) for v in texto)


def test_descontinuada_fica_fora_do_catalogo_e_cnae_mantem_dois_destinos():
    descontinuadas = {i for i, s in AUDITORIA["situacao"].items() if s.startswith("DESCONTINUACAO")}
    assert not descontinuadas & CATALOGO
    cnae = [p["para"] for p in GUARDADO["paginasAntigas"] if "atividade-economica-cnae" in p["id"]]
    assert len(set(cnae)) == 2
    assert [p["id"] for p in GUARDADO["paginasAntigas"] if p["mesmoServico"]] == [
        "como-inscribirse-en-un-curso-de-portugues-para-extranjeros"
    ]


def test_textos_sem_secretaria_e_sem_sistema_interno():
    from backend.scripts.importar_servicos_observados import PROIBIDO

    assert not PROIBIDO.search(re.sub(r"\s+", " ", str(TEXTOS)))


def test_pacote_certo_passa(pacote):
    jornadas.conferir(pacote, TEXTOS, OBSERVADOS)


@pytest.mark.parametrize(
    "estragar, motivo",
    [
        (lambda p: p["mapa"].pop(), "94"),
        (lambda p: p["mapa"][0].update(panel_group="AMPLIACAO16"), "grupos"),
        (lambda p: p["relacoes"][0].update(operational_linkage_verified=True), "vínculo confirmado"),
        (lambda p: p["familias"][0].update(aggregation_allowed=True), "somar"),
        (lambda p: p["pares"][0].update(duplicate_service_confirmed=True), "repetido"),
        (lambda p: p["familias"][0]["service_ids"].append(p["mapa"][1]["service_id"]), "uma jornada só"),
        (lambda p: p["relacoes"].append(dict(p["relacoes"][0])), "Relação"),
    ],
)
def test_carga_para(pacote, estragar, motivo):
    estragar(pacote)
    with pytest.raises(PacoteInvalido, match=motivo):
        jornadas.conferir(pacote, TEXTOS, OBSERVADOS)
