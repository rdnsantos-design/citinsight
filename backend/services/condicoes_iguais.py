"""Comparação de ISS em condições iguais: a regra de cada data, a conferência do dado e a conta.

A conta responde a uma pergunta só: com a mesma alíquota, a mesma base declarada e a mesma parte do
devido paga, quanto cada cidade receberia? Não prevê o que aconteceria se a alíquota mudasse, não mede
serviço não declarado e não é dinheiro a recuperar.

Hoje nenhuma cidade tem o dado. Enquanto for assim, o módulo só mostra o que falta.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from datetime import date
from typing import Any

from .arrecadacao_aliquotas import CAMINHO_ALIQUOTAS, CAMINHO_MUDANCAS
from .arrecadacao_complementos import ler

METODO = "ISS-04D v0.1"
# Parte da receita do ano que as linhas precisam explicar. Proposta do ISS-04D, a homologar.
COBERTURA_MINIMA_PCT = 95
TOLERANCIA_REAIS = 1.0
# Simples, valor fixo e MEI têm regra própria: trocar uma alíquota pela outra daria um número falso.
REGIME_COM_CONTA = "ORDINARIO"
REGIMES = (REGIME_COM_CONTA, "SIMPLES", "MEI", "FIXO")

CHAVE = ("codigo_ibge", "competencia", "servico", "regime")
VALORES = ("base_declarada", "imposto_devido", "imposto_pago")
CAMPOS = (*CHAVE, *VALORES, "pagadores")

REQUISITOS = {
    "regra": "Alíquota e descontos da lei em vigor na data do serviço",
    "total": "Receita do ano que bate com a declaração ao Tesouro",
    "base": "Valor dos serviços declarados, por serviço e por regime",
    "devido": "Imposto devido, por serviço e por mês",
    "pago": "Imposto pago desse mesmo devido, sem multa e juros",
    "pagadores": "Quantas empresas pagaram, sem contar a mesma duas vezes",
}


def aliquota_em(codigo_ibge: str, servico: str, dia: date) -> float | None:
    """Alíquota do serviço na data, pelo cadastro da NFS-e e pelas mudanças com lei já localizada.

    Sem o histórico da cidade, só responde a partir da data do cadastro: a regra de hoje não vale para
    trás.
    """
    cadastro = ler(CAMINHO_ALIQUOTAS)
    atual = cadastro["cidades"].get(codigo_ibge, {}).get(servico) or []
    historico = ler(CAMINHO_MUDANCAS).get(codigo_ibge)
    if historico is None:
        if dia < date.fromisoformat(cadastro["data_do_cadastro"]):
            return None
    else:
        if dia < date.fromisoformat(historico["base"]["desde"]):
            return None
        for mudanca in historico["mudancas"]:
            if servico in mudanca["servicos"] and dia < date.fromisoformat(mudanca["desde"]):
                return float(historico["aliquotas_anteriores"][servico])
    return atual[0] if len(atual) == 1 else None


def conferir_agregado(
    linhas: Sequence[Mapping[str, Any]], total_do_ano: float | None
) -> dict[str, Any]:
    """Confere um arquivo com totais por cidade, mês, serviço e regime antes de qualquer conta.

    Recusa coluna que não esteja no contrato, o que barra CPF, CNPJ, nome e número de nota.
    """
    erros: list[str] = []
    vistas: set[tuple[Any, ...]] = set()
    pago = 0.0
    for i, linha in enumerate(linhas, start=1):
        if fora := sorted(set(linha) - set(CAMPOS)):
            erros.append(f"linha {i}: coluna fora do contrato: {', '.join(fora)}")
        if faltam := [c for c in CHAVE if not linha.get(c)]:
            erros.append(f"linha {i}: sem {', '.join(faltam)}")
            continue
        if not re.fullmatch(r"\d{7}", str(linha["codigo_ibge"])):
            erros.append(f"linha {i}: código do IBGE inválido")
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", str(linha["competencia"])):
            erros.append(f"linha {i}: mês inválido")
        if linha["regime"] not in REGIMES:
            erros.append(f"linha {i}: regime desconhecido")
        if any((linha.get(c) or 0) < 0 for c in (*VALORES, "pagadores")):
            erros.append(f"linha {i}: valor negativo")
        chave = tuple(linha[c] for c in CHAVE)
        if chave in vistas:
            erros.append(f"linha {i}: repetida")
        vistas.add(chave)
        pago += linha.get("imposto_pago") or 0
    cobertura = pago / total_do_ano * 100 if total_do_ano else None
    if cobertura is None:
        erros.append("sem o total declarado do ano para conferir")
    elif pago > total_do_ano + TOLERANCIA_REAIS:
        erros.append("a soma do arquivo passa do total declarado")
    elif cobertura < COBERTURA_MINIMA_PCT:
        erros.append(f"o arquivo explica só {cobertura:.1f}% do total declarado")
    return {"aceito": bool(linhas) and not erros, "erros": erros, "cobertura_pct": cobertura}


def igualar(
    linha: Mapping[str, Any],
    aliquota_referencia: float | None,
    *,
    regra_homologada: bool,
    conferido: bool,
) -> dict[str, Any]:
    """Uma cidade, um serviço e um mês com a alíquota de referência. Bloqueia em vez de estimar.

    `aliquota_referencia` em %, igual para todas as cidades da mesma linha.
    """
    base, devido, pago = (linha.get(c) for c in VALORES)
    motivos = []
    if not regra_homologada:
        motivos.append("A lei em vigor na data não foi conferida.")
    if not conferido:
        motivos.append("O arquivo da cidade não passou na conferência.")
    if linha.get("regime") != REGIME_COM_CONTA:
        motivos.append("O regime tem regra própria e não aceita troca de alíquota.")
    if aliquota_referencia is None or not 0 < aliquota_referencia <= 100:
        motivos.append("Falta a alíquota de referência.")
    if None in (base, devido, pago):
        motivos.append("Falta base, imposto devido ou imposto pago.")
    elif base <= 0 or devido <= 0:
        motivos.append("Sem base ou sem imposto devido, não há o que comparar.")
    elif pago > devido:
        motivos.append("O pago passa do devido: conferir antes de usar.")
    if motivos:
        return {"estado": "BLOQUEADO_DADOS", "motivos": motivos, "receita_igualada": None}
    parte_paga = pago / devido
    return {
        "estado": "CALCULADO",
        "motivos": [],
        "parte_paga_pct": parte_paga * 100,
        "receita_igualada": base * aliquota_referencia / 100 * parte_paga,
    }


def somar_igualadas(
    resultados: Iterable[Mapping[str, Any]], populacao: int, pagadores: int | None
) -> dict[str, float | None]:
    """Soma da cidade por habitante e por pagador. Uma célula bloqueada anula a soma.

    `pagadores` é a contagem da cidade sem repetição: somar a de cada serviço contaria a mesma empresa
    mais de uma vez.
    """
    valores = [r["receita_igualada"] for r in resultados]
    if not valores or None in valores:
        return {"por_habitante": None, "por_pagador": None}
    total = sum(valores)
    return {
        "por_habitante": total / populacao if populacao > 0 else None,
        "por_pagador": total / pagadores if pagadores else None,
    }
