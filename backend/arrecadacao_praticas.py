"""Práticas declaradas pelas cidades e fichas de tecnologia. Só leitura, sem nota nem posição."""

from __future__ import annotations

import logging
from typing import Any, Literal

from fastapi import Depends

from .arrecadacao import Consulta, obter_consulta
from .arrecadacao_investigacoes import nomes_do_grupo, router
from .services.arrecadacao_complementos import ler
from .services.praticas_municipais import (
    CAMINHO_DECLARADAS,
    CAMINHO_FICHAS_TI,
    comparar_resposta,
    validar_ficha_ti,
)

logger = logging.getLogger(__name__)
Dimensao = Literal["fiscal", "ti"]


def fichas_ti(cidade: str) -> list[dict[str, Any]]:
    """As fichas foram escritas para uma cidade. Para outra, não há ficha emprestada."""
    documento = ler(CAMINHO_FICHAS_TI)
    if cidade != documento["cidade"]:
        return []
    codigos = {p["codigo"] for p in ler(CAMINHO_DECLARADAS)["perguntas"]}
    aceitas = []
    for ficha in documento["fichas"]:
        if erros := validar_ficha_ti(ficha, codigos):
            logger.error("Ficha %s fora do contrato: %s", ficha.get("id"), "; ".join(erros))
            continue
        aceitas.append(ficha)
    return aceitas


@router.get("/praticas")
def praticas(
    consulta: Consulta = Depends(obter_consulta), dimensao: Dimensao = "fiscal"
) -> dict[str, Any]:
    """O que a cidade declarou aos Tribunais de Contas, ao lado das outras do grupo."""
    documento, cidade = ler(CAMINHO_DECLARADAS), consulta.codigo_base
    perguntas = [
        comparar_resposta(p, cidade, consulta.grupo)
        for p in documento["perguntas"]
        if p["dimensao"] == dimensao
    ]
    com_resposta = {
        c for p in documento["perguntas"] if p["dimensao"] == dimensao for c in p["respostas"]
    }
    # Primeiro o que difere da resposta mais comum; no fim, o que a cidade não respondeu.
    ordem = {True: 0, False: 1, None: 2}
    nomes = nomes_do_grupo(consulta)
    return {
        "cidade": consulta.cidade(cidade),
        "grupo": consulta.resumo_grupo(),
        "ano": documento["ano"],
        "aviso": documento["aviso"],
        "cidades_com_resposta": len(com_resposta & set(consulta.grupo)),
        "N": len(consulta.grupo),
        "sem_resposta": sorted(nomes[c] for c in set(consulta.grupo) - com_resposta),
        "nomes": nomes,
        "perguntas": sorted(perguntas, key=lambda p: ordem[p["diferente"]]),
        "fichas": fichas_ti(cidade) if dimensao == "ti" else [],
        "fontes": [
            {**f, "coletado_em": documento["coletado_em"]} for f in documento["fontes"].values()
        ],
    }


def governanca_ti_para_ia(cidade: str) -> dict[str, Any] | None:
    """As fichas de tecnologia, com a resposta de 2024, para o consultor da Pasta de tecnologia."""
    fichas = fichas_ti(cidade)
    if not fichas:
        return None
    documento = ler(CAMINHO_DECLARADAS)
    respostas = {p["codigo"]: p["respostas"].get(cidade) for p in documento["perguntas"]}
    return {
        "aviso": documento["aviso"],
        "ano_das_respostas": documento["ano"],
        "fichas": [
            {
                **{k: v for k, v in f.items() if k not in ("meta", "perguntas")},
                "declarado_em_2024": respostas[f["perguntas"][0]],
            }
            for f in fichas
        ],
    }
