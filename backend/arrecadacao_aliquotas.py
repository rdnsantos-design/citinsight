"""Alíquotas de ISS por serviço: o que cada cidade informou ao cadastro nacional da NFS-e.

Só leitura. A tela mostra a diferença entre cidades; não diz se a alíquota deve subir ou cair.
"""

from __future__ import annotations

from collections import Counter
from statistics import median
from typing import Any

from fastapi import Depends, HTTPException, Query

from .arrecadacao import Consulta, _fonte, obter_consulta
from .arrecadacao_s2 import _fontes, router
from .services.arrecadacao_aliquotas import (
    CAMINHO_ALIQUOTAS,
    CAMINHO_MUDANCAS,
    CAMINHO_REGIOES,
    CAMINHO_SERVICOS,
)
from .services.arrecadacao_complementos import ler
from .services.medidas_arrecadacao import mediana_das_outras

# Cadastro com menos serviços que isso é preenchimento pela metade, e não a lista da cidade.
MINIMO_DE_SERVICOS = 100
# Acima desta parte dos serviços com a mesma alíquota, pode ser preenchimento padrão.
PARTE_REPETIDA = 0.95
SERVICO_INICIAL = "17.01"


def uma_aliquota(aliquotas: list[float] | None) -> float | None:
    """A alíquota do serviço, ou nulo quando falta ou quando há mais de uma."""
    return aliquotas[0] if aliquotas and len(aliquotas) == 1 else None


def repete(servicos: dict[str, list[float]]) -> bool:
    valores = [uma_aliquota(v) for v in servicos.values()]
    return max(valores.count(v) for v in set(valores)) >= PARTE_REPETIDA * len(valores)


def mediana_da_contagem(contagem: dict[str, int], menos: float | None = None) -> float | None:
    """Mediana de `{alíquota: quantas cidades}`, sem a cidade avaliada, que tem a alíquota `menos`."""
    valores = Counter({float(a): n for a, n in contagem.items()})
    if menos is not None and valores[menos] > 0:
        valores[menos] -= 1
    return median(valores.elements()) if valores.total() else None


def regioes(uf: str) -> dict[str, dict[str, Any]]:
    """Brasil e, quando há contagem dele, o estado da cidade."""
    todas = ler(CAMINHO_REGIOES)["regioes"]
    return {sigla: todas[sigla] for sigla in (uf, "BR") if sigla in todas}


def aliquota_na_contagem(
    atuais: dict[str, list[float]], servico: str, sem_repetidas: bool
) -> float | None:
    """A alíquota da própria cidade, se ela estiver nessa contagem do estado e do país."""
    if not atuais or (sem_repetidas and repete(atuais)):
        return None
    return uma_aliquota(atuais.get(servico))


def _comparar_regioes(
    uf: str, nomes: dict[str, str], atuais: dict[str, list[float]], conjunto: str, servico: str
) -> list[dict[str, Any]]:
    """A cidade ao lado do estado e do país: total por situação e o serviço escolhido."""
    saida = []

    def mediana_das_outras_cidades(contagem: dict[str, int], codigo: str) -> float | None:
        propria = aliquota_na_contagem(atuais, codigo, conjunto == "sem_repetidas")
        return mediana_da_contagem(contagem, propria)

    for sigla, regiao in regioes(uf).items():
        dados = regiao[conjunto]
        resumo = {"abaixo": 0, "igual": 0, "acima": 0, "sem_comparacao": 0}
        for codigo in nomes:
            resumo[
                _situacao(
                    uma_aliquota(atuais.get(codigo)),
                    mediana_das_outras_cidades(dados["servicos"][codigo], codigo),
                )
            ] += 1
        contagem = dados["servicos"][servico]
        saida.append(
            {
                "sigla": sigla,
                "nome": regiao["nome"],
                "cidades": dados["cidades"],
                "repetidas": regiao["todas"]["cidades"] - regiao["sem_repetidas"]["cidades"],
                "resumo": resumo,
                "mediana": mediana_das_outras_cidades(contagem, servico),
                "n": sum(contagem.values()),
                "por_aliquota": [
                    {"aliquota": float(a), "cidades": n} for a, n in contagem.items()
                ],
            }
        )
    return saida


def _situacao(propria: float | None, mediana: float | None) -> str:
    if propria is None or mediana is None:
        return "sem_comparacao"
    if propria == mediana:
        return "igual"
    return "abaixo" if propria < mediana else "acima"


def _comparar(
    nomes: dict[str, str],
    grupo: dict[str, dict[str, list[float]]],
    atuais: dict[str, list[float]],
    cidade: str,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    """Alíquota da cidade e mediana em cada serviço, e quantos ficam abaixo, na mediana e acima."""
    lista = []
    resumo = {"abaixo": 0, "igual": 0, "acima": 0, "sem_comparacao": 0}
    for codigo, nome in nomes.items():
        valores = {c: a for c, v in grupo.items() if (a := uma_aliquota(v.get(codigo))) is not None}
        propria = uma_aliquota(atuais.get(codigo))
        mediana = mediana_das_outras(valores, cidade)
        situacao = _situacao(propria, mediana)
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
                        "depois": uma_aliquota(atuais.get(s)),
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
    repetidas = [c for c, v in com_cadastro.items() if repete(v)]
    variadas = {c: v for c, v in com_cadastro.items() if c not in repetidas}
    do_grupo = com_cadastro if incluir_repetidas else variadas
    atuais = completas.get(consulta.codigo_base, {})

    lista_todas, resumo_todas = _comparar(nomes, com_cadastro, atuais, consulta.codigo_base)
    lista_variadas, resumo_variadas = _comparar(nomes, variadas, atuais, consulta.codigo_base)

    por_aliquota: dict[float, list[str]] = {}
    sem_uma = []
    for codigo, servicos in do_grupo.items():
        aliquota = uma_aliquota(servicos.get(servico))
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
        "regioes": _comparar_regioes(
            cidades[consulta.codigo_base].uf,
            nomes,
            atuais,
            "todas" if incluir_repetidas else "sem_repetidas",
            servico,
        ),
        "historico": _mudancas(consulta.codigo_base, nomes, atuais),
        "fontes": _fontes(CAMINHO_ALIQUOTAS),
    }


@router.get("/aliquotas/duas-cidades")
def duas_cidades(
    consulta: Consulta = Depends(obter_consulta),
    outra: str | None = Query(default=None, pattern=r"^\d{7}$"),
) -> dict[str, Any]:
    """A alíquota da cidade ao lado da de uma cidade escolhida, serviço por serviço.

    Só entram serviços com uma alíquota única nas duas. Traz também o ISS por habitante das duas, porque
    a alíquota sozinha não diz quanto a cidade recebe. Não aponta quem é melhor.
    """
    dados, codigo = consulta.dados, consulta.codigo_base
    doc = ler(CAMINHO_ALIQUOTAS)
    completas = {c: v for c, v in doc["cidades"].items() if len(v) >= MINIMO_DE_SERVICOS}

    def nome(c: str) -> str:
        return f"{dados.cidades[c].nome} ({dados.cidades[c].uf})"

    opcoes = [c for c in consulta.grupo if c != codigo and c in completas]
    saida: dict[str, Any] = {
        "cidade": consulta.cidade(codigo),
        "data_do_cadastro": doc["data_do_cadastro"],
        "opcoes": sorted(({"codigo": c, "nome": nome(c)} for c in opcoes), key=lambda x: x["nome"]),
        "comparacao": None,
    }
    if outra is None or codigo not in completas:
        return saida
    if outra not in opcoes:
        raise HTTPException(404, "Cidade fora do grupo ou sem lista de serviços no cadastro.")

    nomes: dict[str, str] = ler(CAMINHO_SERVICOS)
    servicos = []
    for servico, titulo in nomes.items():
        propria, dela = (uma_aliquota(completas[c].get(servico)) for c in (codigo, outra))
        if propria is not None and dela is not None:
            servicos.append(
                {
                    "codigo": servico,
                    "nome": titulo,
                    "aliquota": propria,
                    "outra": dela,
                    # A leitura é da cidade escolhida em relação à avaliada.
                    "situacao": "igual" if dela == propria else "menor" if dela < propria else "maior",
                }
            )
    contagem = Counter(s["situacao"] for s in servicos)
    ano = dados.anos[-1]
    saida["comparacao"] = {
        "codigo": outra,
        "nome": dados.cidades[outra].nome,
        "n": len(servicos),
        "N": len(nomes),
        "resumo": {s: contagem[s] for s in ("menor", "igual", "maior")},
        "repete": repete(completas[outra]),
        "servicos": servicos,
        "iss_por_habitante": {
            "ano": ano,
            "cidade": _por_habitante(consulta, codigo, ano),
            "outra": _por_habitante(consulta, outra, ano),
        },
    }
    saida["fontes"] = [*_fontes(CAMINHO_ALIQUOTAS), _fonte(dados)]
    return saida


def _por_habitante(consulta: Consulta, codigo: str, ano: int) -> float | None:
    valor = consulta.dados.por_habitante(codigo, ano, "ISS", "liquida")
    return None if valor is None else round(valor, 2)
