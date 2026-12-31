"""IPTU do mesmo imóvel: a regra de cada cidade aplicada a imóveis de exemplo com igual valor de cadastro.

É simulação da pesquisa IPTU04D. Não é carnê, imposto pago nem peso do imposto: o cadastro de cada
cidade acompanha o mercado de um jeito. Por isso não há posição entre cidades.
"""

from __future__ import annotations

from typing import Any

from fastapi import Depends, HTTPException, Query

from .arrecadacao import Consulta, _fonte, _r, obter_consulta
from .arrecadacao_s2 import _fontes, router
from .services.alertas_juridicos import alertas_da_cidade
from .services.arrecadacao_complementos import PASTA_DADOS, ler
from .services.condicoes_iguais_iptu import EXIGENCIAS, FORMAS, o_que_falta
from .services.medidas_arrecadacao import mediana_das_outras

CAMINHO_IPTU = PASTA_DADOS / "iptu_mesmo_imovel.json"
PERFIL_INICIAL = "C03"
AVISOS = [
    "É simulação: a regra de 2025 de cada cidade aplicada ao mesmo valor no cadastro. Não é o carnê de "
    "ninguém.",
    "O mesmo valor no cadastro não é a mesma casa: em uma cidade o cadastro pode estar perto do preço de "
    "venda, e em outra, longe.",
    "Ficam fora isenções, descontos para pagar à vista e limites de aumento de um ano para o outro.",
]
# O que já existe em alguma cidade. O resto só a Prefeitura de cada uma tem.
_TEM = {"regra_da_cidade": True}


def _imposto(codigo: str, perfil: str) -> float | None:
    return ler(CAMINHO_IPTU)["cidades"].get(codigo, {}).get("valores", {}).get(perfil, {}).get("imposto")


def comparar_perfil(consulta: Consulta, perfil: dict[str, Any]) -> dict[str, Any]:
    """Imposto da cidade e o da cidade do meio entre as outras, sem posição."""
    valores = {c: v for c in consulta.grupo if (v := _imposto(c, perfil["id"])) is not None}
    proprio = _imposto(consulta.codigo_base, perfil["id"])
    mediana = mediana_das_outras(valores, consulta.codigo_base)
    return {
        **{k: v for k, v in perfil.items() if k != "comparavel"},
        "imposto": proprio,
        "mediana": _r(mediana),
        "n": len(valores),
        "N": len(consulta.grupo),
    }


def _para_estudar(consulta: Consulta, linhas: list[dict[str, Any]]) -> list[str]:
    """Cidades que recebem mais IPTU por habitante sem cobrar mais neste imóvel. Só para estudar."""
    propria = next((x for x in linhas if x["codigo_ibge"] == consulta.codigo_base), None)
    if propria is None or propria["iptu_por_habitante"] is None:
        return []
    return [
        f"{x['nome']} ({x['uf']})"
        for x in linhas
        if x["iptu_por_habitante"] is not None
        and x["iptu_por_habitante"] > propria["iptu_por_habitante"]
        and x["imposto"] <= propria["imposto"]
    ]


@router.get("/iptu-mesmo-imovel")
def iptu_mesmo_imovel(
    perfil: str = Query(PERFIL_INICIAL, max_length=3),
    consulta: Consulta = Depends(obter_consulta),
) -> dict[str, Any]:
    """O IPTU de cada imóvel de exemplo na cidade e nas outras do grupo, com o motivo de cada falta."""
    documento = ler(CAMINHO_IPTU)
    perfis = [p for p in documento["perfis"] if p["comparavel"]]
    escolhido = next((p for p in perfis if p["id"] == perfil), None)
    if escolhido is None:
        raise HTTPException(status_code=404, detail="Imóvel de exemplo não encontrado.")
    dados, ano = consulta.dados, documento["ano"]
    linhas, ausentes = [], []
    for codigo in dict.fromkeys((consulta.codigo_base, *consulta.grupo)):
        cidade = consulta.cidade(codigo)
        registro = documento["cidades"].get(codigo)
        imposto = _imposto(codigo, perfil)
        if imposto is None:
            motivo = registro["valores"][perfil]["motivo"] if registro else "Fora da pesquisa de leis."
            ausentes.append({"cidade": f"{cidade['nome']} ({cidade['uf']})", "motivo": motivo})
            continue
        linhas.append(
            {
                **cidade,
                "imposto": imposto,
                "aliquota_media": _r(imposto / escolhido["valor_cadastro"] * 100, 3),
                "iptu_por_habitante": _r(dados.por_habitante(codigo, ano, "IPTU", "liquida")),
                "url": registro["url"],
            }
        )
    linhas.sort(key=lambda x: (x["codigo_ibge"] != consulta.codigo_base, x["nome"]))
    alertas = [
        a
        for a in alertas_da_cidade(consulta.codigo_base, "IPTU")
        if perfil in a["na_cidade"]["perfis"]
    ]
    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "ano": ano,
        "avisos": AVISOS,
        "perfis": [comparar_perfil(consulta, p) for p in perfis],
        "escolhido": {"id": perfil, "linhas": linhas, "ausentes": ausentes},
        "para_estudar": _para_estudar(consulta, linhas),
        "alertas": alertas,
        "formas": [
            {
                "id": id_,
                "nome": f["nome"],
                "pergunta": f["pergunta"],
                "falta": [EXIGENCIAS[e] for e in o_que_falta(id_, _TEM)],
            }
            for id_, f in FORMAS.items()
        ],
        "fontes": [*_fontes(CAMINHO_IPTU), _fonte(dados)],
    }


def _ao_lado_da_mediana(linha: dict[str, Any]) -> str:
    """Por extenso: a IA já leu imóveis iguais à mediana como se todos ficassem acima dela."""
    if linha["mediana"] is None:
        return "sem mediana"
    if linha["imposto"] == linha["mediana"]:
        return "igual à mediana das outras"
    return "acima da mediana das outras" if linha["imposto"] > linha["mediana"] else "abaixo da mediana das outras"


def iptu_para_ia(consulta: Consulta) -> dict[str, Any] | None:
    """Os imóveis em que a cidade tem valor, com o aviso junto."""
    documento = ler(CAMINHO_IPTU)
    linhas = [comparar_perfil(consulta, p) for p in documento["perfis"] if p["comparavel"]]
    linhas = [x for x in linhas if x["imposto"] is not None]
    if not linhas:
        return None
    campos = ("nome", "valor_cadastro", "imposto", "mediana", "n", "N")
    return {
        "ano": documento["ano"],
        "avisos": AVISOS,
        "imoveis": [{**{c: x[c] for c in campos}, "leitura": _ao_lado_da_mediana(x)} for x in linhas],
    }
