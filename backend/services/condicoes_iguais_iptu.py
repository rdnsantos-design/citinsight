"""As três formas de comparar o IPTU entre cidades, e o que cada uma exige antes de mostrar um número.

A: a regra de cada cidade aplicada ao mesmo valor de cadastro. É simulação e já aparece no módulo.
B: a mesma casa no mercado. Exige saber quanto o cadastro de cada cidade acompanha o preço de venda.
C: quanto cada cidade receberia com a mesma regra. Exige base, imposto lançado e pago do mesmo ano.

Hoje nenhuma cidade tem o dado de B nem de C. As contas existem para os testes e para o dia em que ele
chegar: nenhuma rota devolve o resultado delas.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

METODO = "IPTU-04A v0.2"

FORMAS: dict[str, dict[str, Any]] = {
    "A": {
        "nome": "Mesmo valor no cadastro",
        "pergunta": "Quanto a regra de cada cidade cobraria de um imóvel com o mesmo valor no cadastro?",
        "exige": ("regra_da_cidade",),
    },
    "B": {
        "nome": "Mesmo imóvel no mercado",
        "pergunta": "Quanto pagaria a mesma casa, com o mesmo preço de venda, em cada cidade?",
        "exige": ("regra_da_cidade", "regra_conferida", "cadastro_sobre_mercado"),
    },
    "C": {
        "nome": "Receita com a mesma regra",
        "pergunta": "Quanto cada cidade receberia se todas usassem a mesma regra?",
        "exige": (
            "regra_da_cidade",
            "regra_conferida",
            "cadastro_sobre_mercado",
            "base_por_tipo",
            "lancado",
            "pago_do_mesmo_ano",
            "pagadores",
        ),
    },
}
EXIGENCIAS = {
    "regra_da_cidade": "Alíquotas e faixas que valiam em 2025",
    "regra_conferida": "Lei conferida por quem responde por ela, com isenções e limites de aumento",
    "cadastro_sobre_mercado": "Valor do cadastro comparado com o preço de venda, por tipo de imóvel",
    "base_por_tipo": "Soma do valor dos imóveis, por tipo e faixa",
    "lancado": "Imposto lançado no ano, já sem isenções e correções",
    "pago_do_mesmo_ano": "Quanto desse mesmo lançamento foi pago, sem dívida antiga",
    "pagadores": "Quantos imóveis pagaram",
}


def o_que_falta(forma: str, tem: Mapping[str, bool]) -> list[str]:
    """Exigências sem dado. O que não foi informado conta como falta, e nunca como pronto."""
    return [e for e in FORMAS[forma]["exige"] if tem.get(e) is not True]


def imposto_no_mercado(
    preco_de_venda: float | None, cadastro_sobre_mercado: float | None, aliquota_pct: float | None
) -> dict[str, Any]:
    """Forma B, para uma alíquota só. Bloqueia em vez de supor a relação entre cadastro e mercado."""
    if None in (preco_de_venda, cadastro_sobre_mercado, aliquota_pct):
        return _bloqueado("Falta o preço de venda, a relação com o cadastro ou a alíquota.")
    if preco_de_venda <= 0 or cadastro_sobre_mercado <= 0 or not 0 <= aliquota_pct <= 100:
        return _bloqueado("Valor fora do possível.")
    return {
        "estado": "CALCULADO",
        "motivo": None,
        "imposto": preco_de_venda * cadastro_sobre_mercado * aliquota_pct / 100,
    }


def receita_com_a_mesma_regra(
    imposto_de_referencia: float | None,
    lancado: float | None,
    pago: float | None,
    *,
    regra_conferida: bool,
    mesmo_lancamento: bool,
) -> dict[str, Any]:
    """Forma C: o imposto que a regra comum daria, vezes a parte do lançado que foi paga.

    É conta parada: não prevê o que aconteceria se a cidade mudasse a regra.
    """
    if not regra_conferida:
        return _bloqueado("A lei em vigor não foi conferida.")
    if not mesmo_lancamento:
        return _bloqueado("O pago inclui dívida antiga ou outro ano: não se divide pelo lançado.")
    if None in (imposto_de_referencia, lancado, pago):
        return _bloqueado("Falta o imposto de referência, o lançado ou o pago.")
    if imposto_de_referencia < 0 or lancado <= 0 or pago < 0:
        return _bloqueado("Sem imposto lançado, não há o que comparar.")
    if pago > lancado:
        return _bloqueado("O pago passa do lançado: conferir antes de usar.")
    return {"estado": "CALCULADO", "motivo": None, "imposto": imposto_de_referencia * pago / lancado}


def _bloqueado(motivo: str) -> dict[str, Any]:
    return {"estado": "BLOQUEADO_DADOS", "motivo": motivo, "imposto": None}
