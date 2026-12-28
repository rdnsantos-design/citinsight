"""Dados da S2 de Arrecadação: receita mês a mês, saldo da dívida ativa e economia da cidade.

Os arquivos vêm de `backend.scripts.gerar_complementos_arrecadacao` e são lidos direto do
repositório, sem tabela no banco: são só de leitura, e desfazer é voltar o arquivo. O que falta na
fonte fica `null`, e nunca zero.
"""

from __future__ import annotations

import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from typing import Any

PASTA_DADOS = Path(__file__).resolve().parents[1] / "data"
CAMINHO_MENSAL = PASTA_DADOS / "receitas_mensais.json"
CAMINHO_DIVIDA = PASTA_DADOS / "divida_ativa.json"
CAMINHO_ECONOMIA = PASTA_DADOS / "economia_municipios.json"

# Início da natureza da receita na matriz mensal (ementário de 2022 em diante). São as mesmas
# contas de `receitas_tributarias._CONTAS_2022`, para o mês poder ser somado e conferido com o ano.
PREFIXOS_MSC = {
    "ISS": "1114511",
    "IPTU": "111250",
    "ITBI": "111253",
    "IRRF": "111303",
    "TAXAS": "112",
    "COSIP": "124",
    "TOTAL_IMPOSTOS_TAXAS": "11",
}
# O último dígito diz de onde veio o dinheiro.
_DIVIDA_ATIVA = frozenset("3478")
_MULTAS_JUROS = frozenset("256")

CONTAS_DIVIDA = {"curto_prazo": "P1.1.2.5.0.00.00", "longo_prazo": "P1.2.1.1.1.04.00"}


def extrair_mes(itens: list[dict[str, Any]]) -> dict[str, list[float] | None]:
    """Lê `[imposto do ano, multas e juros, dívida ativa]` líquidos; `None` sem a conta no mês.

    A conta 6212 é a receita realizada e a 6213, a dedução. Nas duas, crédito soma e débito diminui.
    """
    somas: dict[str, list[float]] = defaultdict(lambda: [0.0, 0.0, 0.0])
    for item in itens:
        natureza = item.get("natureza_receita") or ""
        if item["conta_contabil"][:4] not in ("6212", "6213") or item["valor"] is None:
            continue
        origem = 2 if natureza[-1:] in _DIVIDA_ATIVA else 1 if natureza[-1:] in _MULTAS_JUROS else 0
        valor = item["valor"] if item["natureza_conta"] == "C" else -item["valor"]
        for tributo, prefixo in PREFIXOS_MSC.items():
            if natureza.startswith(prefixo):
                somas[tributo][origem] += valor
    return {
        t: [round(v, 2) for v in somas[t]] if t in somas else None for t in PREFIXOS_MSC
    }


def extrair_divida(itens: list[dict[str, Any]]) -> dict[str, float | None]:
    """Saldo da dívida ativa tributária em 31 de dezembro (DCA, Anexo I-AB)."""
    por_conta = {i["cod_conta"]: i["valor"] for i in itens}
    return {prazo: por_conta.get(conta) for prazo, conta in CONTAS_DIVIDA.items()}


@lru_cache(maxsize=None)
def ler(caminho: Path) -> dict[str, Any]:
    return json.loads(caminho.read_text(encoding="utf-8"))
