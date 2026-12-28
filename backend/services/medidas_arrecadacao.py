"""Como ler cada medida de arrecadação (CP-03): família, sentido, ordem da lista e quadrante.

Sentido e ordem são campos separados: uma medida pode ser listada do menor para o maior sem que o menor
seja melhor. Nada aqui muda o valor observado nem a diferença para a mediana.
"""

from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from statistics import median
from typing import Any, Literal

VERSAO = "1.0"
Ordem = Literal["maior", "menor"]


@dataclass(frozen=True)
class Medida:
    familia: Literal["DESEMPENHO", "COMPETITIVIDADE", "EFICIENCIA", "CONTEXTO"]
    polaridade: Literal["MAIOR_MELHOR", "MENOR_MELHOR", "DIAGNOSTICO"]
    ordem: Ordem

    def como_dict(self) -> dict[str, str]:
        return {"familia": self.familia, "polaridade": self.polaridade, "ordem": self.ordem}


_DESEMPENHO = Medida("DESEMPENHO", "MAIOR_MELHOR", "maior")
# Empresa registrada e pessoa ocupada não são pagadores: a ordem vai do menor para o maior, sem dizer
# que o menor é melhor.
_APROXIMACAO = Medida("CONTEXTO", "DIAGNOSTICO", "menor")
_CONTEXTO = Medida("CONTEXTO", "DIAGNOSTICO", "maior")

MEDIDAS: dict[str, Medida] = {
    "receita_habitante": _DESEMPENHO,
    "iss_estabelecimento": _APROXIMACAO,
    "iss_ocupado": _APROXIMACAO,
    "iss_empresa_servicos": _APROXIMACAO,
    # Só valem com pagadores de verdade e perfil igual, que as fontes públicas não têm.
    "receita_pagador_comparavel": Medida("COMPETITIVIDADE", "MENOR_MELHOR", "menor"),
    "carga_efetiva_comparavel": Medida("COMPETITIVIDADE", "MENOR_MELHOR", "menor"),
    "aproveitamento_do_devido": Medida("EFICIENCIA", "MAIOR_MELHOR", "maior"),
    "estabelecimentos_mil": _CONTEXTO,
    "ocupados_mil": _CONTEXTO,
    "receita_pib": _CONTEXTO,
    "iss_pib": _CONTEXTO,
}

QUADRANTES: dict[str, dict[str, str]] = {
    "MAIS_HABITANTE_MENOS_UNIDADE": {
        "titulo": "Recebe mais por habitante e menos por {unidade}",
        "leitura": "É o lado que uma cidade procura. Mas a conta não usa quem paga de verdade: "
        "falta saber quantas empresas pagam e se o imposto devido foi pago.",
    },
    "MAIS_HABITANTE_MAIS_UNIDADE": {
        "titulo": "Recebe mais por habitante e mais por {unidade}",
        "leitura": "Vale ver se poucas empresas grandes concentram o imposto ou se ele pesa mais para cada uma.",
    },
    "MENOS_HABITANTE_MENOS_UNIDADE": {
        "titulo": "Recebe menos por habitante e menos por {unidade}",
        "leitura": "Pode ser imposto menor, atividade que não paga ISS ou imposto devido que não é cobrado.",
    },
    "MENOS_HABITANTE_MAIS_UNIDADE": {
        "titulo": "Recebe menos por habitante e mais por {unidade}",
        "leitura": "Pode haver poucas empresas de serviço ou imposto concentrado em algumas.",
    },
    "LIMIAR": {
        "titulo": "Igual à cidade do meio em um dos dois",
        "leitura": "Não dá para dizer de que lado a cidade está.",
    },
}


def quadrantes_por(unidade: str) -> dict[str, dict[str, str]]:
    """Os textos com o nome da unidade usada na conta."""
    return {q: {k: v.format(unidade=unidade) for k, v in t.items()} for q, t in QUADRANTES.items()}


def posicao(valores: Sequence[float], valor: float, ordem: Ordem) -> int:
    """Posição com empate de competição: 1, 2, 2, 4. Conta de novo em cada ordem, sem inverter a outra."""
    if ordem == "menor":
        return 1 + sum(v < valor for v in valores)
    return 1 + sum(v > valor for v in valores)


def mediana_das_outras(valores: Mapping[str, float], cidade: str) -> float | None:
    """A cidade do meio entre as outras: a cidade avaliada não entra na própria referência (CP-02)."""
    outras = [v for c, v in valores.items() if c != cidade]
    return median(outras) if outras else None


def diferenca_pct(valor: float, mediana: float | None) -> float | None:
    return None if mediana is None or mediana <= 0 else (valor / mediana - 1) * 100


def quadrante(
    unidade: float, habitante: float, mediana_unidade: float | None, mediana_habitante: float | None
) -> str | None:
    """Lado da cidade nos dois eixos. Nulo quando não há mediana positiva para comparar."""
    if not mediana_unidade or not mediana_habitante or min(mediana_unidade, mediana_habitante) <= 0:
        return None
    if math.isclose(unidade, mediana_unidade) or math.isclose(habitante, mediana_habitante):
        return "LIMIAR"
    lado_habitante = "MAIS" if habitante > mediana_habitante else "MENOS"
    lado_unidade = "MAIS" if unidade > mediana_unidade else "MENOS"
    return f"{lado_habitante}_HABITANTE_{lado_unidade}_UNIDADE"


def posicionar(
    unidades: Mapping[str, float | None], habitantes: Mapping[str, float | None], cidade: str
) -> dict[str, Any]:
    """Todas as cidades nos dois eixos, com as mesmas linhas de referência para todos os pontos.

    Só entram cidades com os dois valores: as duas medianas saem do mesmo conjunto.
    """
    comuns = {
        c: (float(u), float(h))
        for c, u in unidades.items()
        if u is not None and (h := habitantes.get(c)) is not None and u >= 0 and h >= 0
    }
    por_unidade = {c: u for c, (u, _) in comuns.items()}
    por_habitante = {c: h for c, (_, h) in comuns.items()}
    mediana_u = mediana_das_outras(por_unidade, cidade)
    mediana_h = mediana_das_outras(por_habitante, cidade)
    return {
        "mediana_unidade": mediana_u,
        "mediana_habitante": mediana_h,
        "pontos": {
            c: {
                "por_unidade": u,
                "por_habitante": h,
                "diferenca_unidade_pct": diferenca_pct(u, mediana_u),
                "diferenca_habitante_pct": diferenca_pct(h, mediana_h),
                "posicao_unidade": posicao(list(por_unidade.values()), u, "menor"),
                "posicao_habitante": posicao(list(por_habitante.values()), h, "maior"),
                "quadrante": quadrante(u, h, mediana_u, mediana_h),
            }
            for c, (u, h) in comuns.items()
        },
    }
