"""Coletores ETL de dados abertos para o CitInsight (Torre 1 e Torre 2)."""

from .anatel_redesim import executar_coleta_anatel_redesim
from .ibge_siconfi import MUNICIPIOS_BENCHMARK, executar_coleta_ibge_siconfi
from .run_all import executar_todos_coletores

__all__ = [
    "MUNICIPIOS_BENCHMARK",
    "executar_coleta_ibge_siconfi",
    "executar_coleta_anatel_redesim",
    "executar_todos_coletores",
]
