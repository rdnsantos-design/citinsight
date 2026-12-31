"""Onde está a lei de IPTU, ISS e taxas de cada cidade, e o que mudou quando.

Texto encontrado não é lei conferida: nenhum estado sobe sozinho, e nada daqui libera conta.
"""

from __future__ import annotations

from collections import Counter
from typing import Any

from fastapi import Depends, HTTPException, Query

from .arrecadacao import Consulta, obter_consulta
from .arrecadacao_posicao import router
from .arrecadacao_s2 import _fontes
from .services.alertas_juridicos import alertas_da_cidade
from .services.arrecadacao_complementos import PASTA_DADOS, ler

CAMINHO_LEGISLACAO = PASTA_DADOS / "legislacao_tributaria.json"
CAMINHO_EVENTOS_LEI = PASTA_DADOS / "eventos_legislacao.json"
TRIBUTOS = {"IPTU": "IPTU", "ISS": "ISS", "TAXAS": "Taxas"}
ESTADOS = {
    "LOCALIZADA": "Endereço localizado",
    "BAIXADA": "Arquivo guardado, sem lei confirmada",
    "TEXTO_CANDIDATO": "Texto da lei encontrado, a conferir",
    "PROJETO": "Projeto ou minuta, não é lei",
    "HOMOLOGADA": "Conferida por quem responde pela lei",
}


@router.get("/legislacao")
def legislacao(
    cidade: str | None = Query(None, pattern=r"^\d{7}$"),
    consulta: Consulta = Depends(obter_consulta),
) -> dict[str, Any]:
    """Resumo do grupo por tributo e, da cidade escolhida, os textos e as mudanças no tempo."""
    documento = ler(CAMINHO_LEGISLACAO)
    codigo = cidade or consulta.codigo_base
    if codigo not in consulta.dados.cidades:
        raise HTTPException(status_code=404, detail="Cidade não encontrada.")
    grupo = [c for c in dict.fromkeys((consulta.codigo_base, *consulta.grupo)) if c in documento["cidades"]]
    resumo = []
    for id_, nome in TRIBUTOS.items():
        do_grupo = [c for c in consulta.grupo if c in documento["cidades"]]
        estados = Counter(documento["cidades"][c]["tributos"][id_]["estado"] for c in do_grupo)
        resumo.append(
            {
                "tributo": nome,
                "com_texto": estados["TEXTO_CANDIDATO"] + estados["HOMOLOGADA"],
                "conferidas": estados["HOMOLOGADA"],
                "n": len(do_grupo),
                "N": len(consulta.grupo),
            }
        )
    registro = documento["cidades"].get(codigo)
    tributos = [
        {
            "id": id_,
            "nome": nome,
            "estado": ESTADOS[t["estado"]],
            "datas_em_parte": t["datas_em_parte"],
            "documentos": [
                {
                    "id": i,
                    **{k: d[k] for k in ("nome", "url", "espelho", "consulta", "sha256")},
                    "estado": ESTADOS[d["estado"]],
                }
                for i in t["fontes"]
                for d in (documento["documentos"][i],)
            ],
        }
        for id_, nome in TRIBUTOS.items()
        if registro
        for t in (registro["tributos"][id_],)
    ]
    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "escolhida": consulta.cidade(codigo),
        "cidades": sorted((consulta.cidade(c) for c in grupo), key=lambda c: c["nome"]),
        "resumo": resumo,
        "tributos": tributos,
        "eventos": sorted(
            (e for e in ler(CAMINHO_EVENTOS_LEI)["eventos"] if e["cidade"] == codigo),
            key=lambda e: e["desde"] or e["data"],
            reverse=True,
        ),
        "alertas": alertas_da_cidade(codigo),
        "fontes": _fontes(CAMINHO_LEGISLACAO),
    }
