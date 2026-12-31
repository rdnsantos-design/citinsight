"""Pasta sem comparação entre cidades mostra o número que tem, sem ganhar cor por isso."""

import json

from backend.services.indicadores_pasta import INDICADORES_DIR, listar_indicadores
from backend.services.visao_prefeita import numeros_proprios


def test_numero_proprio_sem_comparacao_e_sem_dado_congelado():
    assert numeros_proprios("SAP")[0]["anterior"] == {"valor": 38, "ano": "2024"}
    assert numeros_proprios("SEPROT") == []
    assert numeros_proprios("PGM") == []


def test_ano_anterior_repete_uma_referencia_da_ficha():
    """O número anterior nunca entra sozinho: tem de estar nas referências, com a ficha."""
    for arquivo in INDICADORES_DIR.glob("*.json"):
        for ind in listar_indicadores(arquivo.stem.upper()):
            if anterior := ind.get("anterior"):
                valores = [r["valor"] for r in ind["referencias"]]
                textos = " ".join(r["texto"] for r in ind["referencias"]).lower()
                assert anterior["valor"] in valores, ind["id"]
                assert anterior["ano"] in textos, ind["id"]


def test_cidade_do_meio_combina_com_a_posicao():
    """Joinville atrás da metade das cidades tem de estar pior que a cidade do meio, e o contrário."""
    notas = json.loads((INDICADORES_DIR.parent / "implantacao" / "2027-notas.json").read_text(encoding="utf-8"))
    sentidos: dict[str, set[bool]] = {}
    for a in notas["assuntos"]:
        if a["posicao"] is None:
            assert a["mediana"] is None
            continue
        assert a["mediana"] is not None, a["assunto"]
        meio = (a["totalCidades"] + 1) / 2
        if abs(a["posicao"] - meio) > 3 and a["valor"] != a["mediana"]:
            maior_melhor = (a["valor"] > a["mediana"]) == (a["posicao"] < meio)
            sentidos.setdefault(a["medidaMostrada"], set()).add(maior_melhor)
    assert sentidos["Obesidade"] == {False}
    assert sentidos["% de domicílios cobertos por sinal 5G"] == {True}
