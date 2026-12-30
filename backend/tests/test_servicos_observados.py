"""Carga dos 94 serviços em observação, com um pacote de mentira do mesmo formato do verdadeiro."""

import copy
import json
import re

import pytest

from backend.scripts import importar_servicos_observados as carga

CHAVE = "R12_jlle_100801_PUB_ANCHOR"
TEXTOS = carga.abrir(carga.TEXTOS)
CARTA = carga.abrir(carga.DADOS / "cartaServicos.json")
LIGACOES = carga.ler_ligacoes()
GUARDADO = carga.abrir(carga.DETALHE)
RESUMO = carga.abrir(carga.RESUMO)


def observacao(chave, indicador, servico, valor, fonte="F", revisao=1, motivo=None):
    return {
        "observation_id": chave,
        "indicator_id": indicador,
        "service_ids": [servico],
        "value": valor,
        "unit": "U",
        "period": {"year": 2025},
        "source_id": fonte,
        "source_locator": "PDF49",
        "original_record": {"revision": revisao, "null_reason": motivo},
    }


@pytest.fixture
def pacote():
    slugs = [s["id"] for s in RESUMO["servicos"]]
    com_texto, escolhidos = list(TEXTOS["servicos"]), list(TEXTOS["selecionados"])
    matriz = [
        {
            "service_id": sid,
            "service_code": slug,
            "group": grupo,
            "readiness_code": "COMPLEMENTO",
            "service_name": slug,
            "pasta_proposed": "SES",
            "fepese_reuse_category": None,
        }
        for sid, slug, grupo in zip(
            com_texto + escolhidos,
            slugs,
            ["NUCLEO47"] * 47 + ["AMPLIACAO16"] * 16 + ["AMPLIACAO31_PARETO"] * 31,
        )
    ]
    observacoes = [observacao(CHAVE, "C2_jlle_100801_PUB", "jlle_100801", "14191")]
    observacoes.append(observacao("VAZIA", "C2_jlle_100801_PUB", "jlle_100801", None, motivo="sem dado"))
    for indicador, serie in TEXTOS["series"].items():
        servico = re.search(r"jlle_\d+", indicador)[0]
        observacoes += [observacao(f"{serie['prefixo']}{m:02}", indicador, servico, str(m)) for m in range(1, 13)]
    return {
        "matriz": matriz,
        "selecao": [{"service_id": s} for s in escolhidos],
        "indicadores": [{"indicator_id": i} for i in TEXTOS["series"]],
        "observacoes": observacoes,
        "fontes": [{"source_id": "F", "url": "https://exemplo.gov.br/f.pdf"}],
        "perguntas": [],
    }


@pytest.fixture
def montar():
    textos = copy.deepcopy(TEXTOS)
    textos["fontes"]["F"] = "Fonte"
    return lambda pacote, antes=None: carga.montar(pacote, textos, CARTA, LIGACOES, antes)


def achar(detalhe, chave=CHAVE):
    return next(n for n in detalhe["numeros"] if n["id"] == chave)


def test_repetir_a_carga_nao_muda_nada(pacote, montar):
    _, primeira, _ = montar(pacote)
    _, segunda, conflitos = montar(pacote, primeira)
    assert carga.texto(segunda) == carga.texto(primeira)
    assert conflitos == []


def test_mesma_revisao_com_outro_valor_e_conflito_e_fica_o_que_estava(pacote, montar):
    _, antes, _ = montar(pacote)
    pacote["observacoes"][0]["value"] = "14163"
    _, depois, conflitos = montar(pacote, antes)
    assert achar(depois)["valor"] == 14191
    assert conflitos == [{"id": CHAVE, "revisao": 1, "guardado": 14191, "recebido": 14163}]


def test_revisao_nova_entra_e_a_antiga_vai_para_o_historico(pacote, montar):
    _, antes, _ = montar(pacote)
    pacote["observacoes"][0]["value"] = "14163"
    pacote["observacoes"][0]["original_record"]["revision"] = 2
    _, depois, conflitos = montar(pacote, antes)
    assert conflitos == []
    assert achar(depois)["valor"] == 14163
    assert [a["valor"] for a in achar(depois)["anteriores"]] == [14191]
    _, repetida, _ = montar(pacote, depois)
    assert repetida == depois


def test_vazio_nao_vira_zero(pacote, montar):
    _, detalhe, _ = montar(pacote)
    assert "VAZIA" not in {n["id"] for n in detalhe["numeros"]}
    pacote["observacoes"][1]["original_record"]["null_reason"] = None
    with pytest.raises(carga.PacoteInvalido, match="vazio sem motivo"):
        montar(pacote)


def test_pergunta_conhecida_usa_o_codigo_e_a_situacao_do_sistema(pacote, montar):
    conhecida, texto = "SES 8", "As UPAs estão atendendo no tempo adequado?"
    for frase in (texto, texto, "Pergunta que o sistema não tem?"):
        pacote["perguntas"].append({"service_id": "jlle_84225", "text": frase, "status_declared": "b"})
    _, detalhe, _ = montar(pacote)
    slug = next(m["service_code"] for m in pacote["matriz"] if m["service_id"] == "jlle_84225")
    assert detalhe["servicos"][slug]["perguntas"] == [
        {"codigo": conhecida, "texto": texto, "situacao": LIGACOES["fepese"][conhecida]["situacao"]},
        {"texto": "Pergunta que o sistema não tem?", "situacao": None},
    ]


@pytest.mark.parametrize(
    ("mudar", "motivo"),
    [
        (lambda p: p["matriz"].pop(), "94 serviços"),
        (lambda p: p["observacoes"].append(p["observacoes"][0]), "repetido"),
        (lambda p: p["observacoes"][0].update(value="cerca de 3"), "não é número"),
        (lambda p: p["observacoes"][0].update(service_ids=["outro"]), "serviço desconhecido"),
        (lambda p: p["fontes"].clear(), "sem fonte"),
        (
            lambda p: p["perguntas"].append(
                {"service_id": "jlle_84225", "text": "O que há no Olostech?", "status_declared": "b"}
            ),
            "repositório público",
        ),
    ],
)
def test_pacote_errado_e_recusado(pacote, montar, mudar, motivo):
    mudar(pacote)
    with pytest.raises(carga.PacoteInvalido, match=motivo):
        montar(pacote)


def test_numeros_escritos_nos_textos_existem_nos_dados():
    """O texto é nosso. Número que não vem da carga precisa estar nesta lista, com a origem."""
    calculados = {
        "19,87": "divisão das faltas pelos agendamentos",
        "7.072": "soma das regiões na fila da creche",
        "5.963": "soma dos três postos do Cadastro Único",
        "15.577": "notícia da iluminação",
        "16.263": "notícia da iluminação",
        "1.961": "meta do mesmo indicador no relatório",
    }
    por_servico = {}
    for n in GUARDADO["numeros"]:
        for s in n["servicos"]:
            por_servico.setdefault(s, set()).add(f"{n['valor']:,}".replace(",", "x").replace(".", ",").replace("x", "."))
    for slug, dados in GUARDADO["servicos"].items():
        for achado in re.findall(r"\d{1,3}(?:\.\d{3})+|\d+,\d+", dados.get("mostra", "")):
            valores = por_servico.get(slug, set())
            assert achado in calculados or achado in valores or achado.rstrip("0") in valores, (slug, achado)


def test_arquivos_publicados_sem_nome_interno_nem_dado_de_pessoa():
    texto = re.sub(r"https?://[^\"]+", "", json.dumps([RESUMO, GUARDADO, TEXTOS], ensure_ascii=False))
    assert carga.PROIBIDO.search(texto) is None
