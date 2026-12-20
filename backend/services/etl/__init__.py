"""Coletores ETL de dados abertos para o CitInsight (Torre 1 e Torre 2)."""

from .anatel_redesim import executar_coleta_anatel_redesim
from .datasus_tcesc import executar_coleta_datasus_tcesc
from .ibge_siconfi import MUNICIPIOS_BENCHMARK, executar_coleta_ibge_siconfi
from .run_all import executar_todos_coletores
from .snis_inep import executar_coleta_snis_inep

__all__ = [
    "MUNICIPIOS_BENCHMARK",
    "executar_coleta_ibge_siconfi",
    "executar_coleta_snis_inep",
    "executar_coleta_datasus_tcesc",
    "executar_coleta_anatel_redesim",
    "executar_todos_coletores",
]
