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
    CAMINHO_DOCUMENTADAS,
    CAMINHO_FICHAS_TI,
    CAMINHO_FUNCOES,
    comparar_resposta,
    funcoes_por_cidade,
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


def como_fazem(consulta: Consulta) -> dict[str, Any] | None:
    """O estudo foi feito para Joinville e três cidades. Outra cidade não recebe estudo emprestado."""
    documento = ler(CAMINHO_FUNCOES)
    if consulta.codigo_base != documento["cidades"][0]:
        return None
    detalhe = documento["cidade_em_detalhe"]
    return {
        "aviso": documento["aviso"],
        "consultado_em": documento["consultado_em"],
        "cidades": [consulta.cidade(c) for c in documento["cidades"]],
        "funcoes": funcoes_por_cidade(
            documento, ler(CAMINHO_DOCUMENTADAS)["praticas"], ler(CAMINHO_DECLARADAS)
        ),
        "sistemas": [{**s, "cidade": consulta.cidade(s["cidade"])} for s in documento["sistemas"]],
        "cidade_em_detalhe": {**detalhe, "cidade": consulta.cidade(detalhe["cidade"])},
    }


@router.get("/como-fazem")
def como_as_cidades_fazem(consulta: Consulta = Depends(obter_consulta)) -> dict[str, Any] | None:
    """Como quatro cidades trabalham o ISS, função por função, com o documento e o limite de cada um."""
    return como_fazem(consulta)


def como_fazem_para_ia(consulta: Consulta) -> dict[str, Any] | None:
    """Versão curta: os textos dos documentos já chegam à IA dentro de cada caso."""
    estudo = como_fazem(consulta)
    if not estudo:
        return None
    nomes = {c["codigo_ibge"]: c["nome"] for c in estudo["cidades"]}
    return {
        "aviso": estudo["aviso"],
        "funcoes": [
            {
                "nome": f["nome"],
                "documentos": [f"{nomes[r['cidade']]}: {r['tipo']} ({r['data'] or 'sem data'})" for r in f["registros"]],
                # Frase pronta: só com o nome da cidade, a IA respondia "não mede" onde falta documento.
                "nao_sabemos": [
                    f"Não sabemos se {nomes[c]} faz esta tarefa: não achamos documento público."
                    for c in f["sem_documento"]
                ],
            }
            for f in estudo["funcoes"]
        ],
        "sistemas": [
            {"cidade": s["cidade"]["nome"], **{k: s[k] for k in ("fornecedor", "objeto", "inicio", "fim", "cobre")}}
            for s in estudo["sistemas"]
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
