"""Cidades com mais de 200 mil habitantes que só o módulo de Arrecadação usa.

Ficam em arquivo, e não na tabela `municipios`: o cadastro do banco alimenta Comparar Cidades e
outras telas, que não têm dados delas.
"""

from __future__ import annotations

from .arrecadacao_complementos import PASTA_DADOS, ler
from .benchmark import MUNICIPIOS_PUBLICOS_SEED

CAMINHO_CIDADES_MAIORES = PASTA_DADOS / "arrecadacao_cidades_maiores.json"
CODIGOS_CADASTRO = tuple(m["codigo_ibge"] for m in MUNICIPIOS_PUBLICOS_SEED)


def codigos_do_modulo() -> list[str]:
    """As cidades do cadastro e, depois, as que só existem neste módulo."""
    return [*CODIGOS_CADASTRO, *ler(CAMINHO_CIDADES_MAIORES)["cidades"]]
