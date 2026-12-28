"""Dados da aba Investigações: taxas separadas por tipo, tamanho dos setores e os casos.

Os arquivos vêm de `backend.scripts.gerar_investigacoes_arrecadacao`. O que a cidade não informou
fica `null`, e nunca zero.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from .arrecadacao_complementos import PASTA_DADOS

CAMINHO_TAXAS = PASTA_DADOS / "taxas_detalhe.json"
CAMINHO_SETORES = PASTA_DADOS / "setores_economia.json"
# Repasse mensal do Simples às cidades, copiado do demonstrativo do Banco do Brasil. Só seis cidades.
CAMINHO_SIMPLES = PASTA_DADOS / "simples_nacional.json"
# Textos dos casos, escritos e conferidos à mão. Os números saem dos outros arquivos.
CAMINHO_CASOS = PASTA_DADOS / "investigacoes_arrecadacao.json"

# Ementário da receita de 2022 em diante. "fiscalizacao" é o poder de polícia inteiro e contém as
# três contas seguintes; "servicos" contém "residuos". Não somar uma conta com a que a contém.
CONTAS_TAXAS = {
    "fiscalizacao": "1.1.2.1.00.0.0",
    "inspecao": "1.1.2.1.01.0.0",
    "ambiental": "1.1.2.1.04.0.0",
    "sanitaria": "1.1.2.1.50.0.0",
    "servicos": "1.1.2.2.00.0.0",
    "residuos": "1.1.2.2.53.0.0",
}


def extrair_taxas_do_ano(itens: list[dict[str, Any]]) -> dict[str, float | None]:
    """Receita líquida de cada tipo de taxa na declaração anual."""
    saida: dict[str, float | None] = {}
    for tipo, conta in CONTAS_TAXAS.items():
        linhas = [i for i in itens if i.get("cod_conta") == f"RO{conta}"]
        brutos = [
            i["valor"]
            for i in linhas
            if i["coluna"] == "Receitas Brutas Realizadas" and i["valor"] is not None
        ]
        deducoes = sum(abs(i["valor"] or 0) for i in linhas if "Dedu" in i["coluna"])
        saida[tipo] = round(brutos[0] - deducoes, 2) if brutos else None
    return saida


def extrair_taxas_do_mes(itens: list[dict[str, Any]]) -> dict[str, float | None]:
    """Receita líquida de cada tipo de taxa na matriz mensal (6212 soma, 6213 deduz)."""
    prefixos = {
        tipo: conta.replace(".", "")[: 4 if conta.endswith("00.0.0") else 6]
        for tipo, conta in CONTAS_TAXAS.items()
    }
    somas: dict[str, float] = defaultdict(float)
    for item in itens:
        natureza = item.get("natureza_receita") or ""
        if item["conta_contabil"][:4] not in ("6212", "6213") or item["valor"] is None:
            continue
        valor = item["valor"] if item["natureza_conta"] == "C" else -item["valor"]
        for tipo, prefixo in prefixos.items():
            if natureza.startswith(prefixo):
                somas[tipo] += valor
    return {t: round(somas[t], 2) if t in somas else None for t in CONTAS_TAXAS}
