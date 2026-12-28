"""Alíquotas de ISS que cada cidade informou ao cadastro nacional da NFS-e.

O cadastro diz o que a cidade informou para emitir notas; não prova o que está na lei municipal.
"""

from __future__ import annotations

import csv
from collections import defaultdict
from collections.abc import Collection, Iterable
from pathlib import Path

from .arrecadacao_complementos import CAMINHO_MENSAL

PASTA = CAMINHO_MENSAL.parent
CAMINHO_ALIQUOTAS = PASTA / "aliquotas_iss.json"
# Nome curto de cada serviço da lista federal (LC 116/2003), a partir da lista da LC 484/2017.
CAMINHO_SERVICOS = PASTA / "servicos_iss.json"
CAMINHO_MUDANCAS = PASTA / "mudancas_aliquota_iss.json"


def extrair_vigentes(
    linhas: Iterable[str], codigos: Collection[str], data: str
) -> dict[str, dict[str, list[float]]]:
    """`{cidade: {serviço: [alíquotas]}}` em vigor na data, por serviço da lista federal.

    O cadastro detalha cada serviço em códigos nacionais. Quando os códigos de um serviço têm
    alíquotas diferentes, todas ficam na lista. Linha sem alíquota não vira zero: fica de fora.
    """
    achadas: dict[str, dict[str, set[float]]] = defaultdict(lambda: defaultdict(set))
    for linha in csv.DictReader(linhas, delimiter=";"):
        if linha["codigo_ibge"] not in codigos or not linha["aliquota"]:
            continue
        inicio, fim = linha["dt_ini"][:10], linha["dt_fim"][:10]
        if inicio <= data and (not fim or fim >= data):
            aliquota = float(linha["aliquota"].replace(",", "."))
            achadas[linha["codigo_ibge"]][linha["codigo_servico"][:5]].add(aliquota)
    return {
        cidade: {servico: sorted(v) for servico, v in sorted(servicos.items())}
        for cidade, servicos in achadas.items()
    }
