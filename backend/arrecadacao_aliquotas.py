"""Alíquotas de ISS por serviço: o que cada cidade informou ao cadastro nacional da NFS-e.

Só leitura. A tela mostra a diferença entre cidades; não diz se a alíquota deve subir ou cair.
"""

from __future__ import annotations

from statistics import median
from typing import Any

from fastapi import Depends, HTTPException, Query

from .arrecadacao import Consulta, obter_consulta
from .arrecadacao_s2 import _fontes, router
from .services.arrecadacao_aliquotas import (
    CAMINHO_ALIQUOTAS,
    CAMINHO_MUDANCAS,
    CAMINHO_SERVICOS,
)
from .services.arrecadacao_complementos import ler

# Cadastro com menos serviços que isso é preenchimento pela metade, e não a lista da cidade.
MINIMO_DE_SERVICOS = 100
# Acima desta parte dos serviços com a mesma alíquota, pode ser preenchimento padrão.
PARTE_REPETIDA = 0.95
SERVICO_INICIAL = "17.01"


def _uma(aliquotas: list[float] | None) -> float | None:
    """A alíquota do serviço, ou nulo quando falta ou quando há mais de uma."""
    return aliquotas[0] if aliquotas and len(aliquotas) == 1 else None


def _repete(servicos: dict[str, list[float]]) -> bool:
    valores = [_uma(v) for v in servicos.values()]
    return max(valores.count(v) for v in set(valores)) >= PARTE_REPETIDA * len(valores)


def _comparar(
    nomes: dict[str, str], grupo: dict[str, dict[str, list[float]]], atuais: dict[str, list[float]]
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Alíquota da cidade e mediana em cada serviço, e quantos ficam abaixo, na mediana e acima."""
    lista = []
    resumo = {"abaixo": 0, "igual": 0, "acima": 0, "sem_comparacao": 0}
    for codigo, nome in nomes.items():
        valores = [a for v in grupo.values() if (a := _uma(v.get(codigo))) is not None]
        propria = _uma(atuais.get(codigo))
        mediana = median(valores) if valores else None
        if propria is None or mediana is None:
            situacao = "sem_comparacao"
        elif propria == mediana:
            situacao = "igual"
        else:
            situacao = "abaixo" if propria < mediana else "acima"
        resumo[situacao] += 1
        lista.append(
            {
                "codigo": codigo,
                "nome": nome,
                "aliquota": propria,
                "mediana": mediana,
                "n": len(valores),
                "situacao": situacao,
            }
        )
    return lista, resumo


def _mudancas(codigo: str, nomes: dict[str, str], atuais: dict[str, list[float]]) -> Any:
    registro = ler(CAMINHO_MUDANCAS).get(codigo)
    if registro is None:
        return None
    anteriores = registro["aliquotas_anteriores"]
    return {
        "base": registro["base"],
        "mudancas": [
            {
                **m,
                "servicos": [
                    {
                        "codigo": s,
                        "nome": nomes[s],
                        "antes": anteriores[s],
                        "depois": _uma(atuais.get(s)),
                    }
                    for s in m["servicos"]
                ],
            }
            for m in registro["mudancas"]
        ],
    }


@router.get("/aliquotas")
def aliquotas(
    consulta: Consulta = Depends(obter_consulta),
    servico: str = Query(default=SERVICO_INICIAL, pattern=r"^\d{2}\.\d{2}$"),
    incluir_repetidas: bool = Query(
        default=True, description="Inclui as cidades com a mesma alíquota em quase todos os serviços"
    ),
) -> dict[str, Any]:
    """Alíquota informada em cada serviço, ao lado da mediana, e as cidades do serviço escolhido."""
    nomes: dict[str, str] = ler(CAMINHO_SERVICOS)
    if servico not in nomes:
        raise HTTPException(404, "Serviço fora da lista federal do ISS.")
    doc = ler(CAMINHO_ALIQUOTAS)
    cidades = consulta.dados.cidades

    def rotulo(codigo: str) -> str:
        return f"{cidades[codigo].nome} ({cidades[codigo].uf})"

    completas = {c: v for c, v in doc["cidades"].items() if len(v) >= MINIMO_DE_SERVICOS}
    com_cadastro = {c: completas[c] for c in consulta.grupo if c in completas}
    repetidas = [c for c, v in com_cadastro.items() if _repete(v)]
    variadas = {c: v for c, v in com_cadastro.items() if c not in repetidas}
    do_grupo = com_cadastro if incluir_repetidas else variadas
    atuais = completas.get(consulta.codigo_base, {})

    lista_todas, resumo_todas = _comparar(nomes, com_cadastro, atuais)
    lista_variadas, resumo_variadas = _comparar(nomes, variadas, atuais)

    por_aliquota: dict[float, list[str]] = {}
    sem_uma = []
    for codigo, servicos in do_grupo.items():
        aliquota = _uma(servicos.get(servico))
        if aliquota is None:
            sem_uma.append(
                {
                    "cidade": rotulo(codigo),
                    "motivo": "Mais de uma alíquota neste serviço"
                    if servicos.get(servico)
                    else "A cidade não informou este serviço",
                }
            )
        else:
            por_aliquota.setdefault(aliquota, []).append(rotulo(codigo))
    for codigo in consulta.grupo:
        if codigo in repetidas and not incluir_repetidas:
            sem_uma.append(
                {"cidade": rotulo(codigo), "motivo": "Mesma alíquota em quase todos os serviços"}
            )
        elif codigo not in completas:
            motivo = (
                "Cadastro com poucos serviços em vigor"
                if codigo in doc["cidades"]
                else "A cidade não aparece no cadastro"
            )
            sem_uma.append({"cidade": rotulo(codigo), "motivo": motivo})

    return {
        "cidade": consulta.cidade(consulta.codigo_base),
        "grupo": consulta.resumo_grupo(),
        "data_do_cadastro": doc["data_do_cadastro"],
        "N": len(consulta.grupo),
        "cidades_repetidas": sorted(rotulo(c) for c in repetidas),
        # As duas leituras vão juntas: a conclusão muda conforme essas cidades entram ou não.
        "resumo": {
            "todas": {"cidades": len(com_cadastro), **resumo_todas},
            "sem_repetidas": {"cidades": len(variadas), **resumo_variadas},
        },
        "servicos": lista_todas if incluir_repetidas else lista_variadas,
        "escolhido": {
            "codigo": servico,
            "por_aliquota": [
                {"aliquota": a, "cidades": sorted(c)} for a, c in sorted(por_aliquota.items())
            ],
            "ausentes": sorted(sem_uma, key=lambda x: x["cidade"]),
        },
        "historico": _mudancas(consulta.codigo_base, nomes, atuais),
        "fontes": _fontes(CAMINHO_ALIQUOTAS),
    }
